#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { defaultConfigDir, detectOpenCodeMajorVersion } from "./manage.mjs";

const __filename = fileURLToPath(import.meta.url);
const EXPECTED_AGENTS = ["architect.md", "debugger.md", "explorer.md", "reviewer.md"];
const EXPECTED_COMMANDS = [
  "fix.md",
  "fresh.md",
  "init-project.md",
  "plan.md",
  "remember.md",
  "review.md",
  "ship.md",
];

function hasFrontmatter(filePath) {
  const txt = fs.readFileSync(filePath, "utf8");
  return /^---\r?\n[\s\S]*?description:\s*.+\r?\n[\s\S]*?---/m.test(txt);
}

function isEsmImportFallbackError(err) {
  const msg = String(err?.message || "");
  return (
    err?.code === "ERR_REQUIRE_ESM" ||
    err?.code === "ERR_REQUIRE_CYCLE_MODULE" ||
    /Cannot use import statement outside a module/i.test(msg) ||
    /Cannot use 'import\.meta' outside a module/i.test(msg) ||
    /Unexpected token ['"]?export['"]?/i.test(msg) ||
    /Cannot require\(\) ES Module/i.test(msg)
  );
}

export async function importPluginFromDataUrl(pluginPath) {
  const pluginDir = path.dirname(pluginPath);
  const src = fs.readFileSync(pluginPath, "utf8");
  const rewritten = src.replace(
    /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(['"])(\.\.?\/[^'"]+)\2/g,
    (_match, prefix, quote, relSpec) => {
      const absUrl = pathToFileURL(path.resolve(pluginDir, relSpec)).href;
      return `${prefix}${quote}${absUrl}${quote}`;
    },
  );
  const dataUrl = `data:text/javascript;base64,${Buffer.from(rewritten, "utf8").toString("base64")}`;
  return import(dataUrl);
}

export async function importPluginModule(pluginPath) {
  try {
    return await import(`${pathToFileURL(pluginPath).href}?t=${Date.now()}`);
  } catch (err) {
    if (isEsmImportFallbackError(err)) {
      return importPluginFromDataUrl(pluginPath);
    }
    throw err;
  }
}

export async function runDoctor(targetDir = defaultConfigDir()) {
  const root = path.resolve(targetDir);
  const checks = [];
  const pass = (name, detail) => checks.push({ status: "PASS", name, detail });
  const warn = (name, detail) => checks.push({ status: "WARN", name, detail });
  const fail = (name, detail) => checks.push({ status: "FAIL", name, detail });

  // 1. OpenCode version check
  const major = detectOpenCodeMajorVersion();
  if (major !== null) {
    pass("opencode-cli", `Detected OpenCode v${major}.x`);
  } else {
    warn("opencode-cli", "opencode binary not found in PATH (skipping live CLI check)");
  }

  // 2. Manifest
  const manifestPath = path.join(root, "openforge", "manifest.json");
  let agentsDir = "agents";
  let commandsDir = "commands";
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      agentsDir = manifest.agentsDir || "agents";
      commandsDir = manifest.commandsDir || "commands";
      pass("manifest", `v${manifest.version} (layout: ${manifest.layout})`);
    } catch (err) {
      fail("manifest", `Invalid JSON: ${err.message}`);
    }
  } else {
    fail("manifest", `Missing ${manifestPath}`);
  }

  // 3. AGENTS.md global harness
  const agentsMdPath = path.join(root, "AGENTS.md");
  if (fs.existsSync(agentsMdPath)) {
    const content = fs.readFileSync(agentsMdPath, "utf8");
    const starts = (content.match(/<!-- OPENFORGE:START -->/g) || []).length;
    const ends = (content.match(/<!-- OPENFORGE:END -->/g) || []).length;
    if (starts === 1 && ends === 1) {
      pass("global-agents-md", "Single managed OpenForge block present in AGENTS.md");
    } else if (starts > 1 || ends > 1) {
      fail("global-agents-md", `Duplicate OpenForge blocks detected (start=${starts}, end=${ends}); run --update`);
    } else {
      fail("global-agents-md", "AGENTS.md exists but lacks OpenForge markers");
    }
  } else {
    fail("global-agents-md", "Missing AGENTS.md");
  }

  // 4. Core files
  for (const rel of [
    path.join("openforge", "engine.mjs"),
    path.join("openforge", "stack-matrix.md"),
    path.join("plugins", "openforge.js"),
  ]) {
    const full = path.join(root, rel);
    if (fs.existsSync(full)) pass(`file:${rel}`, "Present");
    else fail(`file:${rel}`, `Missing ${full}`);
  }

  // 5. Agents & duplicate conflict check
  const altAgentsDir = agentsDir === "agents" ? "agent" : "agents";
  let missingAgents = [];
  let badAgents = [];
  let dupAgents = [];
  for (const f of EXPECTED_AGENTS) {
    const full = path.join(root, agentsDir, f);
    if (!fs.existsSync(full)) missingAgents.push(f);
    else if (!hasFrontmatter(full)) badAgents.push(f);
    if (fs.existsSync(path.join(root, altAgentsDir, f))) dupAgents.push(`${altAgentsDir}/${f}`);
  }
  if (missingAgents.length === 0 && badAgents.length === 0) {
    pass("agents", `${EXPECTED_AGENTS.length} agents valid in ${agentsDir}/`);
  } else {
    fail("agents", `missing=[${missingAgents.join(",")}] invalid=[${badAgents.join(",")}]`);
  }
  if (dupAgents.length > 0) {
    warn("agent-duplicates", `Duplicate legacy files found: ${dupAgents.join(", ")}`);
  }

  // 6. Commands
  let missingCmds = [];
  let badCmds = [];
  for (const f of EXPECTED_COMMANDS) {
    const full = path.join(root, commandsDir, f);
    if (!fs.existsSync(full)) missingCmds.push(f);
    else if (!hasFrontmatter(full)) badCmds.push(f);
  }
  if (missingCmds.length === 0 && badCmds.length === 0) {
    pass("commands", `${EXPECTED_COMMANDS.length} commands valid in ${commandsDir}/`);
  } else {
    fail("commands", `missing=[${missingCmds.join(",")}] invalid=[${badCmds.join(",")}]`);
  }

  // 7. Live plugin load + Safety Guard runtime self-test
  const pluginPath = path.join(root, "plugins", "openforge.js");
  if (fs.existsSync(pluginPath)) {
    try {
      const mod = await importPluginModule(pluginPath);
      const plugin = mod?.default?.id ? mod.default : mod?.default?.default;
      if (plugin?.id !== "openforge.harness" || typeof plugin.server !== "function") {
        fail("plugin-load", "Unexpected plugin export shape");
      } else {
        const hooks = await plugin.server({ directory: os.homedir(), worktree: os.homedir() });
        let shellBlocked = false;
        let envFileBlocked = false;
        try {
          await hooks["tool.execute.before"](
            { tool: "shell", sessionID: "doctor-test", callID: "1" },
            { args: { command: "git push --force origin main" } },
          );
        } catch (err) {
          shellBlocked = /OpenForge Safety Guard/.test(String(err.message));
        }
        try {
          await hooks["tool.execute.before"](
            { tool: "read", sessionID: "doctor-test", callID: "2" },
            { args: { filePath: ".env" } },
          );
        } catch (err) {
          envFileBlocked = /OpenForge Safety Guard/.test(String(err.message));
        }
        if (shellBlocked && envFileBlocked) {
          pass("plugin-runtime", "Loaded cleanly & Safety Guard blocks unsafe shell + .env file reads");
        } else {
          fail(
            "plugin-runtime",
            `Plugin Safety Guard check incomplete (shellBlocked=${shellBlocked}, envFileBlocked=${envFileBlocked})`,
          );
        }
      }
    } catch (err) {
      fail("plugin-load", `Import/runtime error: ${err.message}`);
    }
  }

  // 8. Non-destructive check on opencode.json (without printing secrets)
  const configPath = path.join(root, "opencode.json");
  if (fs.existsSync(configPath)) {
    try {
      JSON.parse(fs.readFileSync(configPath, "utf8"));
      pass("opencode-json", "Existing opencode.json is valid JSON and untouched");
    } catch {
      warn("opencode-json", "opencode.json exists (JSONC comments or custom syntax) — left untouched");
    }
  }

  const failed = checks.filter((c) => c.status === "FAIL").length;
  const warned = checks.filter((c) => c.status === "WARN").length;
  return { ok: failed === 0, failed, warned, checks };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  let target = defaultConfigDir();
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--target" && args[i + 1]) target = path.resolve(args[++i]);
    else if (args[i].startsWith("--target=")) target = path.resolve(args[i].slice("--target=".length));
  }

  const report = await runDoctor(target);
  console.log(`\nOpenForge Doctor — ${target}\n`);
  for (const item of report.checks) {
    const icon = item.status === "PASS" ? "✔" : item.status === "WARN" ? "!" : "✘";
    console.log(` ${icon} [${item.status}] ${item.name}: ${item.detail}`);
  }
  console.log(`\nResult: ${report.ok ? "HEALTHY" : "ISSUES FOUND"} (${report.failed} failed, ${report.warned} warnings)\n`);
  process.exit(report.ok ? 0 : 1);
}
