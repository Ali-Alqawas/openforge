import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runDoctor } from "../scripts/doctor.mjs";
import { installOpenForge, uninstallOpenForge } from "../scripts/manage.mjs";

test("Full lifecycle: safe upgrade over existing config, idempotent update, doctor pass, clean uninstall", async () => {
  const tmpTarget = fs.mkdtempSync(path.join(os.tmpdir(), "openforge-install-test-"));

  // Simulate an existing OpenCode user setup (like Ali's machine)
  fs.mkdirSync(path.join(tmpTarget, "agent"), { recursive: true });
  fs.mkdirSync(path.join(tmpTarget, "command"), { recursive: true });
  fs.mkdirSync(path.join(tmpTarget, "plugins"), { recursive: true });
  fs.writeFileSync(path.join(tmpTarget, "agent", "architect.md"), "legacy architect");
  fs.writeFileSync(path.join(tmpTarget, "command", "feature.md"), "custom user command");
  fs.writeFileSync(path.join(tmpTarget, "plugins", "herdr-agent-state.js"), "// third-party plugin");
  fs.writeFileSync(path.join(tmpTarget, "AGENTS.md"), "# My Personal Rules\nAlways keep diffs small.\n");
  fs.writeFileSync(path.join(tmpTarget, "opencode.json"), JSON.stringify({ provider: { demo: { key: "kept" } } }));

  // 1. Install (v2 layout)
  const installRes = installOpenForge({ targetDir: tmpTarget, layout: "v2" });
  assert.ok(installRes.backupDir, "Should create backup for migrated/modified files");
  assert.equal(fs.existsSync(path.join(tmpTarget, "agent", "architect.md")), false, "Duplicate legacy architect removed");
  assert.equal(fs.existsSync(path.join(installRes.backupDir, "agent", "architect.md")), true, "Legacy architect backed up");
  assert.equal(fs.existsSync(path.join(tmpTarget, "command", "feature.md")), true, "Custom user command preserved");
  assert.equal(fs.existsSync(path.join(tmpTarget, "plugins", "herdr-agent-state.js")), true, "Third-party plugin preserved");

  const mergedAgents = fs.readFileSync(path.join(tmpTarget, "AGENTS.md"), "utf8");
  assert.match(mergedAgents, /My Personal Rules/);
  assert.match(mergedAgents, /OPENFORGE:START/);
  assert.match(mergedAgents, /OpenForge — Global Engineering Harness/);

  // 2. Doctor passes completely
  const doctorReport = await runDoctor(tmpTarget);
  assert.equal(doctorReport.ok, true, JSON.stringify(doctorReport.checks, null, 2));

  // 3. Re-running update is idempotent (only one managed block)
  installOpenForge({ targetDir: tmpTarget, layout: "v2" });
  const afterUpdate = fs.readFileSync(path.join(tmpTarget, "AGENTS.md"), "utf8");
  assert.equal((afterUpdate.match(/OPENFORGE:START/g) || []).length, 1);

  // 4. Uninstall strips OpenForge cleanly and preserves all user/third-party files
  const unRes = uninstallOpenForge({ targetDir: tmpTarget });
  assert.ok(unRes.removed.length >= 14);
  assert.equal(fs.existsSync(path.join(tmpTarget, "plugins", "openforge.js")), false);
  assert.equal(fs.existsSync(path.join(tmpTarget, "plugins", "herdr-agent-state.js")), true);
  assert.equal(fs.existsSync(path.join(tmpTarget, "command", "feature.md")), true);

  const restoredAgents = fs.readFileSync(path.join(tmpTarget, "AGENTS.md"), "utf8");
  assert.match(restoredAgents, /My Personal Rules/);
  assert.doesNotMatch(restoredAgents, /OPENFORGE:START/);

  fs.rmSync(tmpTarget, { recursive: true, force: true });
});

test("Installer cleans up previously duplicated OpenForge blocks in AGENTS.md on update and uninstall", () => {
  const tmpTarget = fs.mkdtempSync(path.join(os.tmpdir(), "openforge-dedup-test-"));
  const duplicated = [
    "# Top User Rule",
    "",
    "<!-- OPENFORGE:START -->",
    "old block 1",
    "<!-- OPENFORGE:END -->",
    "",
    "# Middle User Rule",
    "",
    "<!-- OPENFORGE:START -->",
    "old block 2",
    "<!-- OPENFORGE:END -->",
    "",
    "# Bottom User Rule",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(tmpTarget, "AGENTS.md"), duplicated);

  installOpenForge({ targetDir: tmpTarget, layout: "v2" });
  const afterUpdate = fs.readFileSync(path.join(tmpTarget, "AGENTS.md"), "utf8");
  assert.equal((afterUpdate.match(/<!-- OPENFORGE:START -->/g) || []).length, 1);
  assert.equal((afterUpdate.match(/<!-- OPENFORGE:END -->/g) || []).length, 1);
  assert.match(afterUpdate, /# Top User Rule/);
  assert.match(afterUpdate, /# Middle User Rule/);
  assert.match(afterUpdate, /# Bottom User Rule/);
  assert.doesNotMatch(afterUpdate, /old block 2/);

  uninstallOpenForge({ targetDir: tmpTarget });
  const afterUninstall = fs.readFileSync(path.join(tmpTarget, "AGENTS.md"), "utf8");
  assert.doesNotMatch(afterUninstall, /OPENFORGE:START/);
  assert.match(afterUninstall, /# Top User Rule/);
  assert.match(afterUninstall, /# Middle User Rule/);
  assert.match(afterUninstall, /# Bottom User Rule/);

  fs.rmSync(tmpTarget, { recursive: true, force: true });
});
