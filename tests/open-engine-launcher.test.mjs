import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const workspaceRoot = path.resolve(import.meta.dirname, "..");
const launcherPath = path.join(workspaceRoot, "tools", "open-engine.ps1");

test("launcher explains how to install Node.js when it is unavailable", { skip: process.platform !== "win32" }, async () => {
  const emptyPath = await mkdtemp(path.join(tmpdir(), "axiom-launcher-path-"));
  const powershell = path.join(
    process.env.SystemRoot ?? "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );

  try {
    const result = spawnSync(
      powershell,
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", launcherPath, "-CheckPrerequisitesOnly"],
      {
        encoding: "utf8",
        env: { ...process.env, PATH: emptyPath },
      },
    );

    assert.equal(result.status, 1);
    assert.match(result.stdout, /Axiom needs Node\.js before it can open\./);
    assert.match(result.stdout, /current Node\.js LTS release/);
    assert.match(result.stdout, /https:\/\/nodejs\.org\//);
    assert.doesNotMatch(result.stdout + result.stderr, /CommandNotFoundException|not recognized/i);
  } finally {
    await rm(emptyPath, { recursive: true, force: true });
  }
});

test("launcher checks npm separately and offers a non-technical recovery", async () => {
  const source = await readFile(launcherPath, "utf8");

  assert.match(source, /Get-Command -Name "npm"/);
  assert.match(source, /Axiom found Node\.js, but npm is unavailable\./);
  assert.match(source, /include npm, then reopen Axiom\./);
  assert.match(source, /if \(\$CheckPrerequisitesOnly\)/);
});
