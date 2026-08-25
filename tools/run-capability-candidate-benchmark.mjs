import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile), root = process.argv[3] === undefined ? resolve(fileURLToPath(new URL("..", import.meta.url)))
    : resolve(process.argv[3]), requestId = process.argv[2], hash = value => createHash("sha256").update(value).digest("hex");
if (typeof requestId !== "string" || !/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId))
    throw new RangeError("Provide one request ID");
const candidateRoot = join(root, "experiments", "candidates",
requestId), evidenceRoot = join(candidateRoot, "evidence"), plan = JSON.parse(await readFile(join(evidenceRoot, "benchmark-plan.json"), "utf8"));
if (plan.format !== "AXCAPBENCHPLAN1" || plan.requestId !== requestId || !/^AX-(?:[A-Z]+-)+\d+$/u.test(plan.contractId)
    || plan.runner !== "candidate-benchmark" || typeof plan.script !== "string"
    || !/^candidate\/[a-z0-9-]+\.benchmark\.mjs$/u.test(plan.script)
    || typeof plan.metric !== "string" || !new Set(["ns", "us", "ms", "bytes", "ops/s"]).has(plan.unit)
    || !new Set(["lower-is-better", "higher-is-better"]).has(plan.direction)
    || !Number.isInteger(plan.warmupCount) || plan.warmupCount < 0 || plan.warmupCount > 1000000
    || !Number.isInteger(plan.sampleCount) || plan.sampleCount < 3 || plan.sampleCount > 1000000
    || !Number.isFinite(plan.tolerancePercent) || plan.tolerancePercent < 0 || plan.tolerancePercent > 100)
    throw new RangeError("Capability candidate benchmark plan is invalid");
const publicationBytes = await readFile(join(candidateRoot, "publication.json")), publication = JSON.parse(publicationBytes.toString("utf8"));
if (publication.contractId !== plan.contractId || publication.requestId !== requestId)
    throw new RangeError("Capability candidate benchmark publication subject is stale");
let stdout = "", stderr = "";
try {
    const result = await execute(process
        .execPath, [plan.script, String(plan.warmupCount), String(plan.sampleCount)], { cwd: candidateRoot, timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
    stdout = result.stdout;
    stderr = result.stderr;
}
catch (error) {
    await writeFile(join(evidenceRoot, "benchmark.stderr.txt"), typeof error?.stderr === "string" ? error.stderr : String(error));
    throw error;
}
const measured = JSON.parse(stdout);
if (measured === null || typeof measured !== "object" || Object.keys(measured).sort().join("|") !== "baselineValue|resultValue"
    || !Number.isFinite(measured.baselineValue) || measured.baselineValue <= 0 || !Number.isFinite(measured.resultValue)
    || measured.resultValue < 0)
    throw new RangeError("Capability candidate benchmark output is invalid");
const rawRegression = plan.direction === "lower-is-better" ? (measured.resultValue - measured.baselineValue) / measured.baselineValue * 100
    : (measured.baselineValue - measured.resultValue) / measured.baselineValue * 100, regressionPercent = Object.is(rawRegression, -0) ? 0 : Number(rawRegression.toFixed(9)), baselineBytes = `${JSON.stringify({ value: measured.baselineValue, unit: plan.unit })}\n`, resultBytes = `${JSON.stringify({ value: measured.resultValue, unit: plan.unit })}\n`;
await writeFile(join(evidenceRoot, "benchmark.stdout.txt"), stdout);
await writeFile(join(evidenceRoot, "benchmark.stderr.txt"), stderr);
await writeFile(join(evidenceRoot, "benchmark-baseline.json"), baselineBytes);
await writeFile(join(evidenceRoot, "benchmark-result.json"), resultBytes);
const prefix = `experiments/candidates/${requestId}/`, subject = { kind: "capability-request", requestId,
    contractId: plan.contractId, publicationSha256: hash(publicationBytes) }, metric = { name: plan.metric, unit: plan.unit,
    warmupCount: plan.warmupCount, sampleCount: plan.sampleCount }, baseline = { path: `${prefix}evidence/benchmark-baseline.json`,
    sha256: hash(baselineBytes) }, result = { path:
    `${prefix}evidence/benchmark-result.json`, sha256: hash(resultBytes) }, decision = { regressionPercent, tolerancePercent: plan.tolerancePercent,
    status: regressionPercent <= plan.tolerancePercent ?
        "passed" : "requires-authorization" }, decisionHash = hash(JSON.stringify({ subject, metric, baseline, result, regressionPercent,
    tolerancePercent: plan.tolerancePercent }));
let authorization = null;
if (regressionPercent > plan.tolerancePercent) {
    const path = join(evidenceRoot, "baseline-change-authorization.json"), bytes = await readFile(path), value = JSON.parse(bytes.toString("utf8"));
    if (value.format !== "AXCAPBASELINECHANGE1" || value.benchmarkDecisionSha256 !== decisionHash || value.decision !== "approved"
        || value.reviewer?.actorId === value.producerActorId)
        throw new RangeError("Baseline-change authorization is invalid");
    authorization = { path: `${prefix}evidence/baseline-change-authorization.json`, sha256: hash(bytes) };
    decision.status = "passed";
}
const receipt = { format: "AXCAPBENCH1", subject, metric, execution: { runner: plan.runner,
        argv: [plan.script, String(plan.warmupCount), String(plan.sampleCount)], environment: { platform: process.platform,
            arch: process.arch, runtime: "node", runtimeVersion: process.version, direction: plan.direction },
        stdout: { path: `${prefix}evidence/benchmark.stdout.txt`, sha256: hash(stdout) } }, baseline, result, decision, authorization }, bytes = `${JSON.stringify(receipt, null, 2)}\n`;
await writeFile(join(evidenceRoot, "benchmark-receipt.json"), bytes);
console.log(JSON.stringify({ format: "AXCAPBENCHRUN1", requestId, contractId: plan.contractId,
    receipt: { path: `${prefix}evidence/benchmark-receipt.json`, sha256: hash(bytes) }, decision }, null, 2));
