import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const dll = fileURLToPath(new URL("./native-host/bin/Release/net9.0/win-x64/WinMoveHost.dll", import.meta.url));
const bytes = Buffer.alloc(4096, 0x61), stagedHash = createHash("sha256").update(bytes).digest("hex");
const root = await mkdtemp(join(tmpdir(), "axiom-winmove-bench-"));
const child = spawn("dotnet", [dll], { stdio: ["pipe", "pipe", "inherit"] });
const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator](), samples = [];
async function measure(index) {
  const staged = join(root, `staged-${index}.bin`), destination = join(root, `destination-${index}.bin`);
  await writeFile(staged, bytes);
  child.stdin.write(`${JSON.stringify({ OperationId: randomUUID(), StagedPath: staged, DestinationPath: destination,
    StagedSha256: stagedHash, DestinationSha256: null })}\n`);
  const receipt = JSON.parse((await lines.next()).value);
  if (receipt.Status !== "published") throw new Error(JSON.stringify(receipt));
  return receipt.ElapsedMs;
}
try {
  for (let index = 0; index < 50; index += 1) await measure(index);
  for (let index = 50; index < 350; index += 1) samples.push(await measure(index));
} finally { child.kill(); await rm(root, { recursive: true, force: true }); }
samples.sort((a, b) => a - b); const p95Ms = samples[Math.ceil(samples.length * 0.95) - 1];
console.log(JSON.stringify({ format: "AXWINMOVEBENCH1", warmups: 50, samples: 300, bytes: 4096,
  p95Ms, budgetMs: 5, passed: p95Ms <= 5 }));
if (p95Ms > 5) process.exitCode = 1;
