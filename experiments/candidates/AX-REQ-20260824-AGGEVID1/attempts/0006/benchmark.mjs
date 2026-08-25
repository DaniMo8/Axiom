import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const worker = fileURLToPath(new URL("./benchmark-worker.mjs", import.meta.url));
const rows = [];
for (let sample = 0; sample < 30; sample += 1) {
  const run = spawnSync(process.execPath,
    ["--experimental-strip-types", worker],
    { encoding: "utf8", windowsHide: true });
  if (run.status !== 0) throw new Error(run.stderr || `worker ${run.status}`);
  rows.push(JSON.parse(run.stdout));
}
const percentile = (field, rank) => rows.map(row => row[field])
  .sort((left, right) => left - right)[Math.ceil(rows.length * rank) - 1];
if (new Set(rows.map(row => row.digest)).size !== 1) {
  throw new Error("nondeterministic digest");
}
const fullP95Ms = percentile("fullMs", 0.95);
console.log(JSON.stringify({ samples: 30, releases: 256, outputRows: 4096,
  budgetMsP95: 25, verifyP95Ms: percentile("verifyMs", 0.95),
  composeP95Ms: percentile("composeMs", 0.95), fullP95Ms,
  p95RssDelta: percentile("rssDelta", 0.95),
  p95HeapDelta: percentile("heapDelta", 0.95),
  decision: fullP95Ms <= 25 ? "provisional-pass" : "honest-full-load-fail",
  knownDuplicateV3Work: true, calibrated: false,
  deterministicDigest: rows[0].digest }, null, 2));
