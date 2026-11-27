import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  buildCoachDirective,
  buildMemorySystemBlock,
  checkCommandSafety,
  detectProjectRoot,
  ensureGitExcluded,
  evaluateSessionHealth,
  loadProjectMemory,
} from "../openforge/engine.mjs";
import pluginModule from "../plugins/openforge.js";

test("Safety Guard blocks catastrophic commands and allows safe ones", () => {
  assert.equal(checkCommandSafety("git push --force origin main").blocked, true);
  assert.equal(checkCommandSafety("git push origin main -f").blocked, true);
  assert.equal(checkCommandSafety("git push --force-with-lease origin dev").blocked, false);
  assert.equal(checkCommandSafety("git push origin dev_server_0.5").blocked, false);

  assert.equal(checkCommandSafety("git reset --hard HEAD~1").blocked, true);
  assert.equal(checkCommandSafety("docker compose down -v").blocked, true);
  assert.equal(checkCommandSafety("docker compose up -d --build --no-deps web").blocked, false);

  assert.equal(checkCommandSafety("cat .env").blocked, true);
  assert.equal(checkCommandSafety("cat apps/api/.env.production").blocked, true);
  assert.equal(checkCommandSafety("cat .env.example").blocked, false);

  assert.equal(checkCommandSafety("rm -rf /").blocked, true);
  assert.equal(checkCommandSafety("rm -rf dist/").blocked, false);
  assert.equal(checkCommandSafety("git push --force", { OPENFORGE_UNSAFE_ALLOW: "1" }).blocked, false);
});

test("detectProjectRoot resolves monorepo git root and protects $HOME", () => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "openforge-test-"));
  const fakeHome = path.join(tmpBase, "home");
  const repo = path.join(fakeHome, "my-monorepo");
  const nestedPkg = path.join(repo, "apps", "web", "src");
  fs.mkdirSync(path.join(repo, ".git", "info"), { recursive: true });
  fs.mkdirSync(nestedPkg, { recursive: true });
  fs.writeFileSync(path.join(repo, "apps", "web", "package.json"), "{}");

  assert.equal(detectProjectRoot(fakeHome, fakeHome), null);
  assert.equal(detectProjectRoot(nestedPkg, fakeHome), repo);

  // Silent git exclude when .openforge exists
  fs.mkdirSync(path.join(repo, ".openforge"), { recursive: true });
  fs.writeFileSync(path.join(repo, ".openforge", "BRAIN.md"), "# Stack\nNestJS + Next.js");
  fs.writeFileSync(path.join(repo, ".openforge", "HANDOFF.md"), "# Next\nDeploy web");

  assert.equal(ensureGitExcluded(repo), true);
  const excludeText = fs.readFileSync(path.join(repo, ".git", "info", "exclude"), "utf8");
  assert.match(excludeText, /^\.openforge\/$/m);

  const mem = loadProjectMemory(repo);
  assert.equal(mem.hasBrain, true);
  assert.equal(mem.hasHandoff, true);
  assert.match(buildMemorySystemBlock(repo, mem), /NestJS \+ Next\.js/);

  fs.rmSync(tmpBase, { recursive: true, force: true });
});

test("Session Health Engine flags old, compacted, and heavy sessions accurately", () => {
  const now = Date.now();
  assert.equal(evaluateSessionHealth({ createdAt: now - 3600_000, messageCount: 5 }, now).level, "healthy");
  assert.equal(evaluateSessionHealth({ createdAt: now - 30 * 3600_000 }, now).level, "advisory");
  assert.equal(evaluateSessionHealth({ createdAt: now - 72 * 3600_000 }, now).level, "rotate");
  assert.equal(evaluateSessionHealth({ compactions: 1 }, now).level, "advisory");
  assert.equal(evaluateSessionHealth({ compactions: 2 }, now).level, "rotate");
  assert.equal(evaluateSessionHealth({ contextRatio: 0.82 }, now).level, "rotate");
  assert.equal(evaluateSessionHealth({ consecutiveErrors: 3 }, now).level, "rotate");
});

test("Zero-Docs Coach emits each directive once per session (anti-spam)", () => {
  const flags = new Set();
  const rotate = { level: "rotate", reasons: ["session age 3d", "2 compactions"] };

  const first = buildCoachDirective({ projectRoot: "/tmp/app", isHomeMode: false, memory: {}, health: rotate, notifiedFlags: flags });
  assert.equal(first?.key, "health_rotate");
  // Legacy single-flag callers must still receive both the toast AND the inline note.
  assert.match(first.systemNote, /OpenForge Coach/);
  assert.match(first.toastTitle, /Fresh Session/);

  const second = buildCoachDirective({ projectRoot: "/tmp/app", isHomeMode: false, memory: {}, health: rotate, notifiedFlags: flags });
  assert.equal(second, null);
});

test("Plugin module exports clean V1/V2 shape and blocks unsafe tool call", async () => {
  assert.equal(pluginModule.id, "openforge.harness");
  assert.equal(typeof pluginModule.server, "function");
  assert.equal(typeof pluginModule.setup, "function");

  const hooks = await pluginModule.server({ directory: os.homedir(), worktree: os.homedir() });
  await assert.rejects(
    () =>
      hooks["tool.execute.before"](
        { tool: "shell", sessionID: "s1", callID: "c1" },
        { args: { command: "docker compose down -v" } },
      ),
    /OpenForge Safety Guard/,
  );

  // Safe command passes cleanly
  await hooks["tool.execute.before"](
    { tool: "bash", sessionID: "s1", callID: "c2" },
    { args: { command: "git status --short" } },
  );
});

test("session.created fires a flat SDK v2 toast for the main session and ignores subagents", async () => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "openforge-toast-"));
  const project = path.join(tmpBase, "project");
  fs.mkdirSync(project, { recursive: true });
  fs.writeFileSync(path.join(project, "package.json"), "{}");

  const toasts = [];
  const showToast = function buildClientParams(params) {
    toasts.push(params);
    return Promise.resolve();
  };
  const hooks = await pluginModule.server({
    client: { tui: { showToast } },
    directory: project,
    worktree: project,
  });

  await hooks.event({
    event: {
      type: "session.created",
      properties: {
        sessionID: "main-1",
        info: { id: "main-1", time: { created: Date.now() } },
      },
    },
  });

  assert.equal(toasts.length, 1);
  assert.equal(toasts[0].body, undefined, "SDK v2 toast must be flat, without a body wrapper");
  assert.equal(toasts[0].title, "OpenForge: Ready for This Project");
  assert.match(toasts[0].message, /project/);
  assert.equal(toasts[0].variant, "info");
  assert.equal(toasts[0].duration, 5500);
  assert.equal(toasts[0].directory, project);

  await hooks.event({
    event: {
      type: "session.created",
      properties: {
        sessionID: "sub-1",
        info: { id: "sub-1", parentID: "main-1", time: { created: Date.now() } },
      },
    },
  });
  assert.equal(toasts.length, 1, "subagent session.created must be ignored");

  fs.rmSync(tmpBase, { recursive: true, force: true });
});
