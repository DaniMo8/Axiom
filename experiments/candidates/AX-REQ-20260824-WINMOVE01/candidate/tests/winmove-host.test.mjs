import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import test from "node:test";

const dll = fileURLToPath(new URL("../native-host/bin/Release/net9.0/win-x64/WinMoveHost.dll", import.meta.url));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
function host() {
  const child = spawn("dotnet", [dll], { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  return { child, async call(value) { child.stdin.write(`${JSON.stringify(value)}\n`); return JSON.parse((await lines.next()).value); } };
}
const request = (staged, destination, bytes, destinationSha256 = null) => ({
  OperationId: crypto.randomUUID(), StagedPath: staged, DestinationPath: destination,
  StagedSha256: hash(bytes), DestinationSha256: destinationSha256
});

test("publishes exact same-volume bytes with write-through flags", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "axiom-winmove-")); context.after(() => rm(root, { recursive: true, force: true }));
  const process = host(); context.after(() => process.child.kill());
  const staged = join(root, "staged.json"), destination = join(root, "receipt.json"), bytes = Buffer.from("exact");
  await writeFile(staged, bytes);
  const receipt = await process.call(request(staged, destination, bytes));
  assert.equal(receipt.Status, "published"); assert.equal(receipt.Flags, 9);
  assert.equal(hash(await readFile(destination)), hash(bytes));
});

test("rejects stale hashes, aliasing, and reparse paths without mutation", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "axiom-winmove-hostile-")); context.after(() => rm(root, { recursive: true, force: true }));
  const process = host(); context.after(() => process.child.kill());
  const staged = join(root, "staged.json"), destination = join(root, "receipt.json"), bytes = Buffer.from("source");
  await writeFile(staged, bytes); await writeFile(destination, "prior");
  assert.equal((await process.call(request(staged, destination, Buffer.from("wrong"), hash(Buffer.from("prior"))))).Status, "declined");
  assert.equal((await process.call(request(staged, staged, bytes, hash(bytes)))).Status, "declined");
  const linked = join(root, "linked.json");
  await symlink(staged, linked).catch((error) => { if (error.code !== "EPERM") throw error; });
  if (await readFile(linked).then(() => true, () => false))
    assert.equal((await process.call(request(linked, destination, bytes, hash(Buffer.from("prior"))))).Status, "declined");
  assert.equal((await readFile(staged)).toString(), "source"); assert.equal((await readFile(destination)).toString(), "prior");
});

test("reports stable outcome-unknown without consequential retry", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "axiom-winmove-unknown-")); context.after(() => rm(root, { recursive: true, force: true }));
  const process = host(); context.after(() => process.child.kill());
  const staged = join(root, "staged.json"), bytes = Buffer.from("source"); await writeFile(staged, bytes);
  const result = await process.call(request(staged, root, bytes));
  assert.equal(result.Status, "declined"); assert.match(result.Error, /^outcome-unknown:/u);
  assert.equal((await readFile(staged)).toString(), "source");
});
