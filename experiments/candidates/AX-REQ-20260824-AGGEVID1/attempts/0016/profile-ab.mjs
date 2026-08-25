import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { cpus, platform, release, arch } from "node:os";
import { fileURLToPath } from "node:url";
const workerUrl = new URL("./profile-worker.mjs", import.meta.url), worker = fileURLToPath(workerUrl);
const rows = { plain: [], profiled: [] }, samples = 30;
for (let pair = 0; pair < samples; pair++) { const order = pair % 2 ? ["profiled", "plain"] : ["plain", "profiled"];
  for (const mode of order) { const run = spawnSync(process.execPath,
    ["--experimental-strip-types", worker, mode], { encoding: "utf8", windowsHide: true });
    if (run.status !== 0) throw new Error(run.stderr || `${mode} process ${run.status}`);
    rows[mode].push(JSON.parse(run.stdout)); } }
const sorted = (mode, field) => rows[mode].map(row => row[field]).sort((a, b) => a - b);
const percentile = (mode, field, rank) => sorted(mode, field)[Math.ceil(samples * rank) - 1];
const phases = Object.keys(rows.profiled[0].profile), phaseSummary = {};
for (const phase of phases) { const values = rows.profiled.map(row => row.profile[phase]).sort((a, b) => a - b);
  phaseSummary[phase] = { p50: values[14], p95: values[28], max: values[29] }; }
const sha = url => createHash("sha256").update(readFileSync(url)).digest("hex"), digests = [...rows.plain, ...rows.profiled].map(row => row.digest);
if (new Set(digests).size !== 1) throw new Error("instrumentation changed digest");
console.log(JSON.stringify({ format: "AXIOM_AGGEVID_PROFILE_AB_V1", diagnosticOnly: true,
  noBudgetPassClaim: true, samplesPerArm: samples, scheduling: "fresh-process-interleaved-alternating-order",
  fixture: { releases: 256, outputRows: 4096 }, runtime: { node: process.version, platform: platform(),
    osRelease: release(), arch: arch(), cpu: cpus()[0]?.model ?? "unknown", logicalCpuCount: cpus().length },
  fullMs: { plain: { p50: percentile("plain", "elapsedMs", .5), p95: percentile("plain", "elapsedMs", .95),
    max: percentile("plain", "elapsedMs", 1) }, profiledDiagnostic: { p50: percentile("profiled", "elapsedMs", .5),
    p95: percentile("profiled", "elapsedMs", .95), max: percentile("profiled", "elapsedMs", 1) } },
  phasesDiagnostic: phaseSummary, deterministicDigest: digests[0], memorySampling: "endpoint-deltas-only-not-peak",
  memoryEndpointRows: { plain: rows.plain.map(row => row.memoryEndpointDelta),
    profiled: rows.profiled.map(row => row.memoryEndpointDelta) }, hashes: {
    uninstrumentedSource: sha(new URL("../0015/aggregate-evidence-release-owner-v12.ts", import.meta.url)),
    instrumentedSource: sha(new URL("./aggregate-evidence-release-owner-v12-profile.ts", import.meta.url)),
    parityTest: sha(new URL("./aggregate-evidence-release-owner-v12-profile.test.ts", import.meta.url)),
    differentialTest: sha(new URL("./v3-v12-profile-directed-differential-corpus.test.ts", import.meta.url)),
    worker: sha(workerUrl), harness: sha(new URL("./profile-ab.mjs", import.meta.url)) } }, null, 2));
