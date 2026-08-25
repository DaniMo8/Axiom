import { spawnSync } from "node:child_process";
const plan: readonly (readonly [number, number])[] = [[1_000, 30], [10_000, 30], [100_000, 10]];
const fields = ["issueParseMs", "enumerateMergeSortDigestIndexMs", "lookupCopyMs",
  "totalMs", "rssDelta", "heapDelta"];
const percentile = (values: number[], p: number) => [...values].sort((a, b) => a - b)
  [Math.min(values.length - 1, Math.ceil(values.length * p) - 1)];
const report = [];
const workerUrl = new URL("./benchmark-worker.mjs", import.meta.url);
const workerPath = decodeURIComponent(workerUrl.pathname).replace(/^\/(?:[A-Za-z]:\/)/u,
  (match) => match.slice(1));
for (const [count, samples] of plan) {
  const rows: Array<Record<string, number | string>> = [];
  for (let sample = 0; sample < samples; sample += 1) {
    const run = spawnSync("node", ["--experimental-strip-types", workerPath, String(count)],
      { encoding: "utf8", windowsHide: true });
    if (run.status !== 0) throw new Error(run.stderr || `worker ${run.status}`);
    rows.push(JSON.parse(run.stdout));
  }
  if (new Set(rows.map((row) => row["digest"])).size !== 1) {
    throw new Error(`nondeterministic digest at ${count}`);
  }
  report.push({ count, samples, deterministicDigest: rows[0]!["digest"],
    metrics: Object.fromEntries(fields.map((field) => [field, {
      median: percentile(rows.map((row) => row[field] as number), 0.5),
      p95: percentile(rows.map((row) => row[field] as number), 0.95) }])) });
}
console.log(JSON.stringify({ platform: process.env["OS"] ?? "unknown", provisional: true,
  calibratedPassClaim: false, cancellation: "missing-no-checkpoints", report }, null, 2));

