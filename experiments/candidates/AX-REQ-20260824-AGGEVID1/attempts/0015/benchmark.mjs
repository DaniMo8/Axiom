import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const workerUrl = new URL("./benchmark-worker.mjs", import.meta.url);
const sourceUrl = new URL("./aggregate-evidence-release-owner-v12.ts", import.meta.url);
const rows = [], worker = fileURLToPath(workerUrl);
for (let sample = 0; sample < 30; sample += 1) { const run = spawnSync(process.execPath,
  ["--experimental-strip-types", worker], { encoding: "utf8", windowsHide: true });
  if (run.status !== 0) throw new Error(run.stderr || `worker ${run.status}`);
  rows.push(JSON.parse(run.stdout)); }
const values = field => rows.map(row => row[field]).sort((a, b) => a - b);
const p = (field, rank) => values(field)[Math.ceil(rows.length * rank) - 1];
const max = field => values(field).at(-1);
if (new Set(rows.map(row => row.digest)).size !== 1) throw new Error("nondeterministic digest");
const sha = url => createHash("sha256").update(readFileSync(url)).digest("hex"), fullP95Ms = p("elapsedMs", .95);
console.log(JSON.stringify({ format: "AXIOM_AGGEVID_BENCHMARK_RUN_V1", samples: 30,
  processModel: "fresh-process-per-sample", releases: 256, outputRows: 4096,
  budgetMsP95: 25, fullMs: { p50: p("elapsedMs", .5), p95: fullP95Ms,
    p99: p("elapsedMs", .99), max: max("elapsedMs") }, verifyP95Ms: p("verifyMs", .95),
  activateP95Ms: p("activateMs", .95), memoryEndpointP95: { rssDelta: p("rssDelta", .95),
    heapDelta: p("heapDelta", .95), externalDelta: p("externalDelta", .95),
    arrayBuffersDelta: p("arrayBuffersDelta", .95) },
  memoryClaim: "endpoint deltas only; no peak-memory claim",
  decision: fullP95Ms <= 25 ? "provisional-pass" : "honest-full-load-fail", calibrated: false,
  deterministicDigest: rows[0].digest, sourceSha256: sha(sourceUrl), workerSha256: sha(workerUrl),
  harnessSha256: sha(new URL("./benchmark.mjs", import.meta.url)) }, null, 2));






