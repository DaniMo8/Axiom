import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(fileURLToPath(new URL("..", import.meta.url))), planArgument = process.argv[2];
if (typeof planArgument !== "string" || !/^Documentation\/CapabilityMigrationGatePlans\/[A-Z0-9_-]+\.json$/u.test(planArgument))
    throw new RangeError("Provide one governed capability migration gate plan path");
const hash = value => createHash("sha256").update(value).digest("hex"), exact = (value, keys, label) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new RangeError(`${label} is not canonical`);
};
const plan = JSON.parse(await readFile(join(root, planArgument), "utf8"));
const candidateBytes = await readFile(join(root, plan.candidate)), candidate = JSON.parse(candidateBytes.toString("utf8"));
const candidateHash = hash(candidateBytes), dependencyLockHash = hash(await readFile(join(root, "package-lock.json")));
const expectedGates = plan.gates.map(value => value.gate).sort(), receipts = [];
for (const artifact of candidate.artifacts)
    if (hash(await readFile(join(root, artifact.path))) !== artifact.sha256)
        throw new RangeError(`Candidate input artifact is stale: ${artifact.path}`);
for (const gate of expectedGates) {
    const gatePlan = plan.gates.find(value => value.gate === gate);
    const path = join(root, "Documentation", "CapabilityMigrationEvidence", plan.batchId, "gates", `${gate}.json`);
    const bytes = await readFile(path), raw = JSON.parse(bytes.toString("utf8"));
    if (`${JSON.stringify(raw, null, 2)}\n` !== bytes.toString("utf8"))
        throw new RangeError(`${gate} receipt bytes are not canonical`);
    exact(raw, ["format", "gate", "rationale", "subject", "invocation", "environment", "inputs", "outputs", "result",
        "executionKey", "resultHash"], gate);
    exact(raw.subject, ["kind", "subjectId", "subjectSha256", "contractIds"], `${gate}.subject`);
    exact(raw.invocation, ["runner", "argv", "cwd", "timeoutMs"], `${gate}.invocation`);
    exact(raw.environment, ["platform", "arch", "runtime", "runtimeVersion", "dependencyLock"], `${gate}.environment`);
    exact(raw.environment.dependencyLock, ["path", "sha256"], `${gate}.dependencyLock`);
    exact(raw.outputs, ["stdoutSha256", "stderrSha256", "artifacts"], `${gate}.outputs`);
    exact(raw.result, ["status", "exitCode", "startedAt", "finishedAt"], `${gate}.result`);
    if (raw.format !== "AXCAPGATEEXEC1" || raw.gate !== gate || raw.subject.kind !== "migration-batch"
        || raw.subject.subjectId !== plan.batchId || raw.subject.subjectSha256 !== candidateHash
        || JSON.stringify(raw.subject.contractIds) !== JSON.stringify(candidate.batch.contractIds)
        || raw.rationale !== gatePlan.rationale || raw.invocation.runner !== gatePlan.runner
        || JSON.stringify(raw.invocation.argv) !== JSON.stringify(gatePlan.args)
        || raw.environment.dependencyLock.path !== "package-lock.json"
        || raw.environment.dependencyLock.sha256 !== dependencyLockHash || raw.result.status !== "passed" || raw.result.exitCode !== 0)
        throw new RangeError(`${gate} receipt authority or result is invalid`);
    if (!Array.isArray(raw.inputs) || JSON.stringify(raw.inputs) !== JSON.stringify(candidate.artifacts)
        || !Array.isArray(raw.outputs.artifacts) || raw.outputs.artifacts.length !== 2)
        throw new RangeError(`${gate} input or output artifacts are invalid`);
    for (const artifact of raw.outputs.artifacts) {
        exact(artifact, ["kind", "path", "sha256"], `${gate} output artifact`);
        const artifactBytes = await readFile(join(root, artifact.path));
        if (hash(artifactBytes) !== artifact.sha256)
            throw new RangeError(`${gate} output artifact is stale`);
    }
    if (raw.outputs.stdoutSha256 !== raw.outputs.artifacts.find(value => value.kind === "stdout")?.sha256
        || raw.outputs.stderrSha256 !== raw.outputs.artifacts.find(value => value.kind === "stderr")?.sha256)
        throw new RangeError(`${gate} output hashes are inconsistent`);
    const authority = { subject: raw.subject, invocation: raw.invocation, environment: raw.environment, inputs: raw.inputs };
    if (raw.executionKey !== hash(JSON.stringify(authority)) || raw.resultHash !== hash(JSON.stringify({
        executionKey: raw.executionKey, outputs: raw.outputs, status: raw.result.status, exitCode: raw.result.exitCode
    })))
        throw new RangeError(`${gate} execution or result hash is invalid`);
    receipts.push({ gate, path: path.replace(root + "\\", "").replaceAll("\\", "/"), sha256: hash(bytes),
        executionKey: raw.executionKey, resultHash: raw.resultHash });
}
console.log(JSON.stringify({ format: "AXCAPGATEVERIFY1", batchId: plan.batchId, candidateHash,
    gateCount: receipts.length, receipts }, null, 2));
