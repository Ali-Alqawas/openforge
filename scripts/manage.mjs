#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, "..");

const START_MARKER = "<!-- OPENFORGE:START -->";
const END_MARKER = "<!-- OPENFORGE:END -->";

function readPackageVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
    return pkg.version || "1.1.0";
  } catch {
    return "1.1.0";
  }
}
const VERSION = readPackageVersion();

export function defaultConfigDir(homeDir = os.homedir(), env = process.env) {
  if (env.OPENCODE_CONFIG_DIR) {
    return path.resolve(env.OPENCODE_CONFIG_DIR);
  }
  return path.join(homeDir, ".config", "opencode");
}

export function detectOpenCodeMajorVersion() {
  try {
    const out = execSync("opencode --version", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 4000,
    }).trim();
    const match = out.match(/v?(\d+)\.\d+/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

export function resolveLayout(forcedLayout) {
  if (forcedLayout === "v1") {
    return { version: "v1", agentsDir: "agent", commandsDir: "command", altAgentsDir: "agents", altCommandsDir: "commands" };
  }
  if (forcedLayout === "v2") {
    return { version: "v2", agentsDir: "agents", commandsDir: "commands", altAgentsDir: "agent", altCommandsDir: "command" };
  }
  const major = detectOpenCodeMajorVersion();
  if (major !== null && major < 2) {
    return { version: "v1", agentsDir: "agent", commandsDir: "command", altAgentsDir: "agents", altCommandsDir: "commands" };
  }
  return { version: "v2", agentsDir: "agents", commandsDir: "commands", altAgentsDir: "agent", altCommandsDir: "command" };
}

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(ext))
    .sort();
}

function timestampSlug() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function backupFile(targetDir, relPath, backupRoot, dryRun) {
  const src = path.join(targetDir, relPath);
  if (!fs.existsSync(src)) return false;
  const dest = path.join(backupRoot, relPath);
  if (!dryRun) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
  return true;
}

function removeAllManagedBlocks(content) {
  let result = content;
  while (true) {
    const startIdx = result.indexOf(START_MARKER);
    if (startIdx === -1) break;
    const endIdx = result.indexOf(END_MARKER, startIdx + START_MARKER.length);
    if (endIdx === -1) break;
    const before = result.slice(0, startIdx).trimEnd();
    const after = result.slice(endIdx + END_MARKER.length).trimStart();
    result = [before, after].filter((p) => p.length > 0).join("\n\n");
  }
  return result
    .replace(new RegExp(`^\\s*${START_MARKER}\\s*$\\n?`, "gm"), "")
    .replace(new RegExp(`^\\s*${END_MARKER}\\s*$\\n?`, "gm"), "");
}

export function mergeManagedBlock(existingContent, managedContent) {
  const block = `${START_MARKER}\n${managedContent.trim()}\n${END_MARKER}`;
  if (!existingContent || !existingContent.trim()) {
    return `${block}\n`;
  }
  const startIdx = existingContent.indexOf(START_MARKER);
  const endIdx =
    startIdx !== -1 ? existingContent.indexOf(END_MARKER, startIdx + START_MARKER.length) : -1;
  if (startIdx !== -1 && endIdx !== -1) {
    const before = removeAllManagedBlocks(existingContent.slice(0, startIdx)).trimEnd();
    const after = removeAllManagedBlocks(
      existingContent.slice(endIdx + END_MARKER.length),
    ).trimStart();
    const parts = [before, block, after].filter((p) => p.length > 0);
    return `${parts.join("\n\n")}\n`;
  }
  const cleaned = removeAllManagedBlocks(existingContent).trimEnd();
  return cleaned ? `${cleaned}\n\n${block}\n` : `${block}\n`;
}

export function stripManagedBlock(existingContent) {
  if (!existingContent) return "";
  const cleaned = removeAllManagedBlocks(existingContent).trim();
  return cleaned.length > 0 ? `${cleaned}\n` : "";
}

export function installOpenForge({
  targetDir = defaultConfigDir(),
  sourceRoot = REPO_ROOT,
  layout: forcedLayout = null,
  dryRun = false,
} = {}) {
  const resolvedTarget = path.resolve(targetDir);
  const layout = resolveLayout(forcedLayout);
  const backupRoot = path.join(resolvedTarget, ".openforge-backups", timestampSlug());
  const actions = [];
  const backedUp = [];
  const installedFiles = [];

  const copyManaged = (srcAbs, relDest) => {
    const destAbs = path.join(resolvedTarget, relDest);
    if (fs.existsSync(destAbs)) {
      const same = fs.readFileSync(destAbs, "utf8") === fs.readFileSync(srcAbs, "utf8");
      if (!same && backupFile(resolvedTarget, relDest, backupRoot, dryRun)) {
        backedUp.push(relDest);
      }
    }
    if (!dryRun) {
      fs.mkdirSync(path.dirname(destAbs), { recursive: true });
      fs.copyFileSync(srcAbs, destAbs);
    }
    installedFiles.push(relDest);
    actions.push(`install ${relDest}`);
  };

  // 1. Merge AGENTS.md cleanly preserving any custom user rules
  const agentsMdSrc = path.join(sourceRoot, "core", "AGENTS.md");
  const agentsMdDest = path.join(resolvedTarget, "AGENTS.md");
  const managedAgentsMd = fs.readFileSync(agentsMdSrc, "utf8");
  const prevAgentsMd = fs.existsSync(agentsMdDest) ? fs.readFileSync(agentsMdDest, "utf8") : "";
  const nextAgentsMd = mergeManagedBlock(prevAgentsMd, managedAgentsMd);

  if (prevAgentsMd && prevAgentsMd !== nextAgentsMd) {
    if (backupFile(resolvedTarget, "AGENTS.md", backupRoot, dryRun)) {
      backedUp.push("AGENTS.md");
    }
  }
  if (!dryRun) {
    fs.mkdirSync(resolvedTarget, { recursive: true });
    fs.writeFileSync(agentsMdDest, nextAgentsMd, "utf8");
  }
  actions.push("merge AGENTS.md");

  // 2. Core engine, stack matrix, and plugin
  copyManaged(path.join(sourceRoot, "openforge", "engine.mjs"), path.join("openforge", "engine.mjs"));
  copyManaged(path.join(sourceRoot, "core", "stack-matrix.md"), path.join("openforge", "stack-matrix.md"));
  copyManaged(path.join(sourceRoot, "plugins", "openforge.js"), path.join("plugins", "openforge.js"));

  // 3. Agents (with safe deduplication from alternate v1/v2 folder)
  const agentFiles = listFiles(path.join(sourceRoot, "agents"), ".md");
  for (const file of agentFiles) {
    const altRel = path.join(layout.altAgentsDir, file);
    const altAbs = path.join(resolvedTarget, altRel);
    if (fs.existsSync(altAbs)) {
      if (backupFile(resolvedTarget, altRel, backupRoot, dryRun)) {
        backedUp.push(altRel);
      }
      if (!dryRun) fs.unlinkSync(altAbs);
      actions.push(`migrate-remove duplicate ${altRel}`);
    }
    copyManaged(path.join(sourceRoot, "agents", file), path.join(layout.agentsDir, file));
  }

  // 4. Commands (with safe deduplication from alternate v1/v2 folder)
  const commandFiles = listFiles(path.join(sourceRoot, "commands"), ".md");
  for (const file of commandFiles) {
    const altRel = path.join(layout.altCommandsDir, file);
    const altAbs = path.join(resolvedTarget, altRel);
    if (fs.existsSync(altAbs)) {
      if (backupFile(resolvedTarget, altRel, backupRoot, dryRun)) {
        backedUp.push(altRel);
      }
      if (!dryRun) fs.unlinkSync(altAbs);
      actions.push(`migrate-remove duplicate ${altRel}`);
    }
    copyManaged(path.join(sourceRoot, "commands", file), path.join(layout.commandsDir, file));
  }

  // 5. Write manifest for clean future updates & uninstalls
  const manifestRel = path.join("openforge", "manifest.json");
  const manifest = {
    name: "openforge",
    version: VERSION,
    layout: layout.version,
    agentsDir: layout.agentsDir,
    commandsDir: layout.commandsDir,
    installedAt: new Date().toISOString(),
    files: installedFiles,
  };
  if (!dryRun) {
    const manifestAbs = path.join(resolvedTarget, manifestRel);
    fs.mkdirSync(path.dirname(manifestAbs), { recursive: true });
    fs.writeFileSync(manifestAbs, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  }
  actions.push(`write ${manifestRel}`);

  return {
    targetDir: resolvedTarget,
    layout: layout.version,
    backupDir: backedUp.length > 0 ? backupRoot : null,
    backedUp,
    installedFiles,
    actions,
    dryRun,
  };
}

export function uninstallOpenForge({ targetDir = defaultConfigDir(), dryRun = false } = {}) {
  const resolvedTarget = path.resolve(targetDir);
  const manifestAbs = path.join(resolvedTarget, "openforge", "manifest.json");
  const removed = [];

  let filesToRemove = [
    path.join("openforge", "engine.mjs"),
    path.join("openforge", "stack-matrix.md"),
    path.join("plugins", "openforge.js"),
  ];

  if (fs.existsSync(manifestAbs)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestAbs, "utf8"));
      if (Array.isArray(manifest.files)) {
        filesToRemove = manifest.files;
      }
    } catch {
      // Fall back to default managed files
    }
  }

  for (const rel of filesToRemove) {
    const abs = path.join(resolvedTarget, rel);
    if (fs.existsSync(abs)) {
      if (!dryRun) fs.unlinkSync(abs);
      removed.push(rel);
    }
  }

  if (fs.existsSync(manifestAbs)) {
    if (!dryRun) fs.unlinkSync(manifestAbs);
    removed.push(path.join("openforge", "manifest.json"));
  }

  const openforgeDir = path.join(resolvedTarget, "openforge");
  if (!dryRun && fs.existsSync(openforgeDir) && fs.readdirSync(openforgeDir).length === 0) {
    fs.rmdirSync(openforgeDir);
  }

  // Strip ONLY the OpenForge block from AGENTS.md
  const agentsMdAbs = path.join(resolvedTarget, "AGENTS.md");
  let agentsMdAction = "untouched";
  if (fs.existsSync(agentsMdAbs)) {
    const content = fs.readFileSync(agentsMdAbs, "utf8");
    const stripped = stripManagedBlock(content);
    if (stripped !== content) {
      if (stripped.trim().length === 0) {
        if (!dryRun) fs.unlinkSync(agentsMdAbs);
        agentsMdAction = "removed (was OpenForge-only)";
      } else {
        if (!dryRun) fs.writeFileSync(agentsMdAbs, stripped, "utf8");
        agentsMdAction = "stripped OpenForge block (preserved user rules)";
      }
    }
  }

  return { targetDir: resolvedTarget, removed, agentsMdAction, dryRun };
}

function parseCliArgs(argv) {
  const opts = { action: "install", target: null, layout: null, dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--update" || arg === "update") opts.action = "update";
    else if (arg === "--uninstall" || arg === "uninstall") opts.action = "uninstall";
    else if (arg === "--install" || arg === "install") opts.action = "install";
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--target" && argv[i + 1]) opts.target = argv[++i];
    else if (arg.startsWith("--target=")) opts.target = arg.slice("--target=".length);
    else if (arg === "--layout" && argv[i + 1]) opts.layout = argv[++i];
    else if (arg.startsWith("--layout=")) opts.layout = arg.slice("--layout=".length);
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseCliArgs(process.argv.slice(2));
  const targetDir = opts.target ? path.resolve(opts.target) : defaultConfigDir();

  if (opts.action === "uninstall") {
    const res = uninstallOpenForge({ targetDir, dryRun: opts.dryRun });
    console.log(`OpenForge uninstalled${res.dryRun ? " (dry-run)" : ""} from ${res.targetDir}`);
    console.log(`- Removed files: ${res.removed.length}`);
    console.log(`- AGENTS.md: ${res.agentsMdAction}`);
  } else {
    const res = installOpenForge({ targetDir, layout: opts.layout, dryRun: opts.dryRun });
    console.log(`OpenForge ${opts.action === "update" ? "updated" : "installed"}${res.dryRun ? " (dry-run)" : ""} -> ${res.targetDir}`);
    console.log(`- Layout: ${res.layout}`);
    console.log(`- Managed files installed: ${res.installedFiles.length}`);
    if (res.backupDir) {
      console.log(`- Backed up ${res.backedUp.length} existing file(s) -> ${res.backupDir}`);
    }
  }
}
