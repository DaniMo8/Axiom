import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const workerUrl = new URL("./benchmark-worker.mjs", import.meta.url);
const sourceUrl = new URL("./aggregate-evidence-release-owner-v8.ts", import.meta.url);
const worker = fileURLToPath(workerUrl), rows = [];
for (let sample = 0; sample < 30; sample += 1) {
  const run = spawnSync(process.execPath, ["--experimental-strip-types", worker],
    { encoding: "utf8", windowsHide: true });
  if (run.status !== 0) throw new Error(run.stderr || `worker ${run.status}`);
  rows.push(JSON.parse(run.stdout));
}
const values = field => rows.map(row => row[field]).sort((left, right) => left - right);
const percentile = (field, rank) => values(field)[Math.ceil(rows.length * rank) - 1];
const maximum = field => values(field).at(-1);
if (new Set(rows.map(row => row.digest)).size !== 1) throw new Error("nondeterministic digest");
const sha256 = url => createHash("sha256").update(readFileSync(url)).digest("hex");
const fullP95Ms = percentile("elapsedMs", 0.95);
console.log(JSON.stringify({ format: "AXIOM_AGGEVID_BENCHMARK_RUN_V1", samples: 30,
  processModel: "fresh-process-per-sample", releases: 256, outputRows: 4096,
  budgetMsP95: 25, fullMs: { p50: percentile("elapsedMs", 0.5),
    p95: fullP95Ms, p99: percentile("elapsedMs", 0.99), max: maximum("elapsedMs") },
  verifyP95Ms: percentile("verifyMs", 0.95), activateP95Ms: percentile("activateMs", 0.95),
  memoryEndpointP95: { rssDelta: percentile("rssDelta", 0.95),
    heapDelta: percentile("heapDelta", 0.95), externalDelta: percentile("externalDelta", 0.95),
    arrayBuffersDelta: percentile("arrayBuffersDelta", 0.95) },
  memoryClaim: "endpoint deltas only; no peak-memory claim",
  decision: fullP95Ms <= 25 ? "provisional-pass" : "honest-full-load-fail",
  calibrated: false, deterministicDigest: rows[0].digest,
  sourceSha256: sha256(sourceUrl), workerSha256: sha256(workerUrl),
  harnessSha256: sha256(new URL("./benchmark.mjs", import.meta.url)) }, null, 2));
