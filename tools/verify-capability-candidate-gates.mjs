import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = process.argv[3] === undefined ? resolve(fileURLToPath(new URL("..", import.meta.url))) : resolve(process
    .argv[3]), requestId = process.argv[2], hash = value => createHash("sha256").update(value).digest("hex"), exact = (value, keys, label) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new RangeError(`${label} is not canonical`);
};
if (typeof requestId !== "string" || !/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId))
    throw new RangeError("Provide one request ID");
const candidateRoot
= join(root, "experiments", "candidates", requestId), plan = JSON.parse(await readFile(join(candidateRoot, "evidence", "gate-plan.json"),
"utf8")), descriptorBytes = await readFile(join(candidateRoot, "candidate.json")), publication = JSON.parse(await readFile(join(candidateRoot,
"publication.json"), "utf8")), dependencyLockHash = hash(await readFile(join(root, "package-lock.json"))), inputs = [];
let publicationInput = null, publicationInputBytes = null;
try {
    publicationInputBytes = await readFile(join(candidateRoot, "publication-input.json"));
    publicationInput = JSON.parse(publicationInputBytes.toString("utf8"));
}
catch (error) {
    if (error?.code !== "ENOENT")
        throw error;
}
const plannedInputs = [{ kind: "candidate", path: "candidate.json" }, { kind: "publication", path: "publication.json" }];
if (plan.gates.some(value => value?.runner === "production-layout"))
    plannedInputs.push({ kind: "internalContracts", path: "Documentation/INTERNAL_FUNCTION_CONTRACTS.md", rootRelative: true });
if (publicationInputBytes !== null)
    plannedInputs.push({ kind: "publicationInput", path: "publication-input.json" });
for (const kind of ["runtime", "test", "manifest"]) {
    const staged = publication.files.find(value => value.kind === kind), path = staged?.source?.startsWith("candidate/")
        ? staged.source : publicationInput?.[kind]?.source;
    if (typeof path !== "string" || !path.startsWith("candidate/") || typeof staged?.source !== "string")
        throw new RangeError("Candidate gate input plan is invalid");
    const sourceBytes = await readFile(join(candidateRoot, path)), stagedBytes = await readFile(join(candidateRoot, staged.source));
    if (hash(sourceBytes) !== hash(stagedBytes) || typeof staged.sha256 === "string" && staged.sha256 !== hash(stagedBytes))
        throw new RangeError(`Candidate ${kind} differs from its staged publication`);
    plannedInputs.push({ kind, path });
}
for (const value of plannedInputs) {
    if (typeof value.path !== "string" || value.path.includes(".."))
        throw new RangeError("Candidate gate input plan is invalid");
    inputs.push({ kind: value.kind, path: value.path, sha256: hash(await readFile(value.rootRelative
            ? join(root, value.path) : join(candidateRoot, value.path))) });
}
const receipts = [];
for (const gatePlan of [...plan.gates].sort((left, right) => left.gate.localeCompare(right.gate))) {
    const path = join(candidateRoot, "evidence", "gates", `${gatePlan.gate}.json`), bytes = await readFile(path), raw = JSON.parse(bytes.toString("utf8"));
    if (`${JSON.stringify(raw, null, 2)}\n` !== bytes.toString("utf8"))
        throw new RangeError(`${gatePlan.gate} receipt is noncanonical`);
    exact(raw, ["format", "gate", "rationale", "subject", "invocation", "environment", "inputs", "outputs", "result",
        "executionKey", "resultHash"], gatePlan.gate);
    if (raw.format !== "AXCAPGATEEXEC1" || raw.gate !== gatePlan.gate || raw.rationale !== gatePlan.rationale
        || raw.subject.kind !== "capability-request" || raw.subject.subjectId !== requestId
        || raw.subject.subjectSha256 !== hash(descriptorBytes) || JSON.stringify(raw.subject.contractIds) !== JSON.stringify([plan.contractId])
        || raw.invocation.runner !== gatePlan.runner || JSON.stringify(raw.invocation.argv) !== JSON.stringify(gatePlan.args)
        || raw.environment.dependencyLock?.sha256 !== dependencyLockHash || JSON.stringify(raw.inputs) !== JSON.stringify(inputs)
        || raw.result.status !== "passed" || raw.result.exitCode !== 0)
        throw new RangeError(`${gatePlan.gate} receipt authority is invalid`);
    for (const output of raw.outputs.artifacts)
        if (hash(await readFile(join(candidateRoot, output.path))) !== output.sha256)
            throw new RangeError(`${gatePlan.gate} output is stale`);
    const authority = { subject: raw.subject, invocation: raw.invocation, environment: raw.environment, inputs: raw.inputs };
    if (raw.executionKey !== hash(JSON.stringify(authority)) || raw.resultHash !== hash(JSON.stringify({ executionKey: raw.executionKey,
        outputs: raw.outputs, status: raw.result.status, exitCode: raw.result.exitCode })))
        throw new RangeError(`${gatePlan.gate} hashes are invalid`);
    receipts.push({ gate: gatePlan.gate, path: `evidence/gates/${gatePlan.gate}.json`, sha256: hash(bytes) });
}
console.log(JSON.stringify({ format: "AXCAPCANDGATEVERIFY1", requestId, contractId: plan.contractId,
    descriptorSha256: hash(descriptorBytes), gateCount: receipts.length, receipts }, null, 2));
