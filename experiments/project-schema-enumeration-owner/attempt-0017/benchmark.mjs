import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const plan = [[1_000, 30], [10_000, 30], [100_000, 10]];
const fields = ["issueParseMs", "enumerateMergeSortDigestIndexMs", "lookupCopyMs",
  "totalMs", "rssDelta", "heapDelta"];
const percentile = (values, p) => [...values].sort((a, b) => a - b)
  [Math.min(values.length - 1, Math.ceil(values.length * p) - 1)];
const report = [];
for (const [count, samples] of plan) {
  const rows = [];
  for (let sample = 0; sample < samples; sample += 1) {
    const run = spawnSync(process.execPath, ["--experimental-strip-types",
      fileURLToPath(new URL("./benchmark-worker.mjs", import.meta.url)), String(count)],
    { encoding: "utf8" });
    if (run.status !== 0) throw new Error(run.stderr || `worker ${run.status}`);
    rows.push(JSON.parse(run.stdout));
  }
  if (new Set(rows.map((row) => row.digest)).size !== 1) {
    throw new Error(`nondeterministic digest at ${count}`);
  }
  report.push({ count, samples, deterministicDigest: rows[0].digest,
    metrics: Object.fromEntries(fields.map((field) => [field, {
      median: percentile(rows.map((row) => row[field]), 0.5),
      p95: percentile(rows.map((row) => row[field]), 0.95) }])) });
}
console.log(JSON.stringify({ platform: process.platform, provisional: true,
  calibratedPassClaim: false, cancellation: "missing-no-checkpoints", report }, null, 2));
