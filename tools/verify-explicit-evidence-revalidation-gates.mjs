import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(fileURLToPath(new URL("..", import.meta.url))), hash = value => createHash("sha256").update(value).digest("hex"),
plan = JSON.parse(await readFile(resolve(root, process.argv[2]), "utf8")), candidateBytes = await readFile(resolve(root, plan.candidate)),
candidate = JSON.parse(candidateBytes.toString("utf8")), gates = ["accessibility", "compatibility", "contract", "determinism", "failureRollback",
    "governance", "playIsolation", "securityLicense", "standalone"], dependencyHash = hash(await readFile(resolve(root, "package-lock.json"))), receipts = [];
if (plan.format !== "AXCAPREVALIDATEGATEPLAN1" || candidate.format !== "AXCAPREVALIDATECAND1" || hash(candidateBytes) !== plan.candidateSha256)
    throw new RangeError("revalidation gate verification subject is stale");
const catalog = JSON.parse(await readFile(resolve(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), "utf8")),
workflows = Object.entries(catalog.workflows).flatMap(([workflow, records]) => records.filter(record => candidate.batch.contractIds.includes(record.id))
    .map(() => workflow));
if (workflows.length !== candidate.batch.contractIds.length || new Set(workflows).size !== 1)
    throw new RangeError("revalidation verification workflow grouping is invalid");
for (const artifact of candidate.artifacts)
    if (hash(await readFile(resolve(root, artifact.path))) !== artifact.afterSha256)
        throw new RangeError(`revalidation verification artifact is stale: ${artifact.path}`);
for (const gate of gates) {
    const path = resolve(root, "Documentation", "CapabilityEvidenceRefreshEvidence", `${plan.batchId}.${plan.candidateSha256}`, "gates", `${gate}.json`),
    bytes = await readFile(path), value = JSON.parse(bytes.toString("utf8"));
    if (`${JSON.stringify(value, null, 2)}\n` !== bytes.toString("utf8") || value.format !== "AXCAPREVALIDATEGATEEXEC1"
        || value.gate !== gate || value.subject.kind !== "explicit-evidence-revalidation" || value.subject.batchId !== plan.batchId
        || value.subject.candidateSha256 !== plan.candidateSha256 || value.subject.workflow !== workflows[0]
        || value.environment.dependencyLock.sha256 !== dependencyHash
        || value.result.status !== "passed" || value.result.exitCode !== 0
        || hash(await readFile(resolve(root, value.outputs.stdout.path))) !== value.outputs.stdout.sha256
        || hash(await readFile(resolve(root, value.outputs.stderr.path))) !== value.outputs.stderr.sha256
        || value.inputs.some(input => candidate.artifacts.find(item => item.path === input.path)?.afterSha256 !== input.sha256))
        throw new RangeError(`revalidation ${gate} receipt is stale or invalid`);
    receipts.push({ gate, path: relative(root, path).replaceAll("\\", "/"), sha256: hash(bytes) });
}
console.log(JSON.stringify({ format: "AXCAPREVALIDATEGATEVERIFY1", batchId: plan.batchId,
    candidateSha256: plan.candidateSha256, receipts }, null, 2));
