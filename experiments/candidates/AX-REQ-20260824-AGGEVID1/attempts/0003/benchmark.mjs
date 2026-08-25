import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const worker = fileURLToPath(new URL("./benchmark-worker.mjs", import.meta.url)), rows = [];
for (let sample = 0; sample < 30; sample++) { const run = spawnSync(process.execPath,
  ["--experimental-strip-types", worker], { encoding: "utf8", windowsHide: true });
  if (run.status !== 0) throw new Error(run.stderr || `worker ${run.status}`); rows.push(JSON.parse(run.stdout)); }
const percentile = (field, p) => rows.map(row => row[field]).sort((a, b) => a - b)[Math.ceil(rows.length * p) - 1];
if (new Set(rows.map(row => row.digest)).size !== 1) throw new Error("nondeterministic digest");
console.log(JSON.stringify({ samples: 30, releases: 256, outputRows: 4096, budgetMsP95: 25,
  p95Ms: percentile("elapsedMs", .95), medianMs: percentile("elapsedMs", .5),
  p95RssDelta: percentile("rssDelta", .95), p95HeapDelta: percentile("heapDelta", .95),
  decision: percentile("elapsedMs", .95) <= 25 ? "provisional-pass" : "honest-fail",
  calibrated: false, digest: rows[0].digest }, null, 2));
