import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { evaluateValidatedCapabilityCompositions } from "./capability-discovery.mjs";
const DOMAINS = new Set(["game", "scene", "asset", "data"]);
const COMPOSITION_CONSTRAINTS = new Set(["no-approved-match", "ownership", "signature", "effects", "determinism",
    "performance", "compatibility", "fallback", "dependency"]);
const STATUSES = new Set(["requested", "researched", "contracted", "experimental", "verified", "approved", "adopted", "rejected",
    "deprecated", "retired"]);
const TRANSITIONS = new Map([
    ["requested", new Set(["researched", "rejected"])],
    ["researched", new Set(["contracted", "rejected"])],
    ["contracted", new Set(["experimental", "rejected"])],
    ["experimental", new Set(["verified", "rejected"])],
    ["verified", new Set(["experimental", "approved", "rejected"])],
    ["approved", new Set(["experimental", "adopted", "deprecated"])],
    ["adopted", new Set(["deprecated"])],
    ["deprecated", new Set(["retired"])]
]);
function text(value, field, maximum = 4096) {
    if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > maximum)
        throw new TypeError(`${field} must be a non-empty trimmed string of at most ${maximum} characters`);
    return value;
}
function stringList(value, field, maximum = 64) {
    if (!Array.isArray(value) || value.length > maximum)
        throw new TypeError(`${field} must be an array with at most ${maximum} entries`);
    const copy = value.map((entry, index) => text(entry, `${field}[${index}]`, 512));
    if (new Set(copy).size !== copy.length)
        throw new RangeError(`${field} contains duplicates`);
    return Object.freeze(copy);
}
function exact(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new RangeError(`${label} is not canonical`);
}
async function candidateReference(candidateRoot, value, label) {
    exact(value, ["path", "sha256"], label);
    const pathValue = text(value.path, `${label}.path`, 512);
    if (isAbsolute(pathValue) || pathValue.split(/[\\/]/u).includes("..") || !/^[a-f0-9]{64}$/u.test(value.sha256))
        throw new RangeError(`${label} path or digest is invalid`);
    const workspace = resolve(candidateRoot, "../../.."),
    prefix = relative(workspace, candidateRoot).replaceAll("\\", "/"), candidateRelative = pathValue.replaceAll("\\", "/").startsWith(`${prefix}/`)
        ? pathValue.replaceAll("\\",
        "/").slice(prefix.length + 1) : pathValue, path = resolve(candidateRoot, candidateRelative), relation = relative(candidateRoot, path);
    if (isAbsolute(relation) || relation === ".." || relation.startsWith(`..${sep}`))
        throw new RangeError(`${label} escapes the candidate`);
    const bytes = await readFile(path);
    if (createHash("sha256").update(bytes).digest("hex") !== value.sha256)
        throw new RangeError(`${label} is stale`);
    return Object.freeze({ path: pathValue.replaceAll("\\", "/"), bytes, sha256: value.sha256 });
}
async function verifyCandidateEvidenceV2(candidateRoot, request, state, descriptor, approval) {
    exact(approval, ["format", "requestId", "contractId", "exportName", "version", "requestHash", "artifacts", "gates",
        "benchmark", "review"], "candidate evidence-v2");
    if (approval.format !== "AXCAPEVID2" || approval.requestId !== request.requestId
        || approval.requestHash !== state.creation.requestHash || !/^AX-(?:[A-Z]+-)+\d+$/u.test(approval.contractId)
        || !/^[A-Za-z_$][\w$]*$/u.test(approval.exportName) || !/^\d+\.\d+\.\d+$/u.test(approval.version))
        throw new RangeError("candidate evidence-v2 identity is invalid");
    if (!Array.isArray(approval.artifacts) || approval.artifacts.length < 3 || approval.artifacts.length > 256)
        throw new RangeError("candidate evidence-v2 artifacts are invalid");
    const artifacts = [], kinds = new Set(), artifactPaths = new Set();
    for (const [index, artifact] of approval.artifacts.entries()) {
        exact(artifact, ["kind", "path", "sha256"], `candidate artifact ${index}`);
        const reference = await candidateReference(candidateRoot, { path:
        artifact.path, sha256: artifact.sha256 }, `candidate artifact ${index}`), kind = text(artifact.kind, `candidate artifact ${index}.kind`, 64);
        if (artifactPaths.has(reference.path))
            throw new RangeError("candidate evidence-v2 artifacts are duplicated");
        artifactPaths.add(reference.path);
        kinds.add(kind);
        artifacts.push(Object.freeze({ kind, path: reference.path, sha256: reference.sha256 }));
    }
    for (const planned of request.plannedEvidence)
        if (!kinds.has(planned))
            throw new RangeError(`planned evidence is missing: ${planned}`);
    for (const required of ["publication", "implementation", "test", "manifest"])
        if (!kinds.has(required))
            throw new RangeError(`candidate evidence-v2 lacks ${required} evidence`);
    const gateNames = ["accessibility", "compatibility", "contract", "determinism", "failureRollback", "governance",
        "playIsolation", "securityLicense", "standalone"];
    if (!Array.isArray(approval.gates) || JSON.stringify(approval.gates.map(value => value?.gate)) !== JSON.stringify(gateNames))
        throw new RangeError("candidate evidence-v2 gates are incomplete or noncanonical");
    const gates = {}, gateReceipts = [], descriptorHash = createHash("sha256").update(`${JSON.stringify(descriptor, null, 2)}\n`).digest("hex");
    for (const gate of approval.gates) {
        exact(gate, ["gate", "status", "receipt"], `${gate.gate} gate`);
        const receipt = await candidateReference(candidateRoot, gate.receipt, `${gate.gate} gate receipt`), value = JSON.parse(receipt.bytes.toString("utf8"));
        if (gate.gate === "accessibility") {
            if (gate.status !== "not-applicable" || value.format !== "AXCAPGATEWAIVER1" || value.status !== gate.status)
                throw new RangeError("candidate accessibility waiver is invalid");
        }
        else {
            exact(value, ["format", "gate", "rationale", "subject", "invocation", "environment", "inputs", "outputs", "result",
                "executionKey", "resultHash"], `${gate.gate} execution receipt`);
            if (gate.status !== "passed" || value.format !== "AXCAPGATEEXEC1" || value.result?.status !== "passed" || value.result?.exitCode !== 0)
                throw new RangeError(`candidate ${gate.gate} execution receipt is invalid`);
            const authority = { subject: value.subject, invocation: value.invocation, environment: value.environment, inputs: value.inputs };
            if (value.executionKey !== createHash("sha256").update(JSON.stringify(authority)).digest("hex")
                || value.resultHash !== createHash("sha256").update(JSON.stringify({ executionKey: value.executionKey,
                    outputs: value.outputs, status: value.result.status, exitCode: value.result.exitCode })).digest("hex"))
                throw new RangeError(`candidate ${gate.gate} execution receipt hashes are invalid`);
            for (const output of value.outputs?.artifacts ?? [])
                await candidateReference(candidateRoot, { path: output.path, sha256: output.sha256 }, `${gate.gate} output artifact`);
        }
        if (value.gate !== gate.gate || value.subject?.kind !== "capability-request"
            || value.subject?.subjectId !== request.requestId || value.subject?.subjectSha256 !== descriptorHash
            || JSON.stringify(value.subject?.contractIds) !== JSON.stringify([approval.contractId]))
            throw new RangeError(`candidate ${gate.gate} receipt has the wrong subject`);
        gates[gate.gate] = gate.status;
        gateReceipts.push(Object.freeze({ gate: gate.gate, path: receipt.path, sha256: receipt.sha256 }));
    }
    exact(approval.benchmark, ["classification", "receipt"], "candidate benchmark");
    let benchmarkReceipt = null;
    if (request.performance.hotPath) {
        if (approval.benchmark.classification !== "hot" || approval.benchmark.receipt === null)
            throw new RangeError("hot-path candidate requires a benchmark receipt");
        benchmarkReceipt = await candidateReference(candidateRoot, approval.benchmark.receipt, "candidate benchmark receipt");
        if (JSON.parse(benchmarkReceipt.bytes.toString("utf8")).format !== "AXCAPBENCH1")
            throw new RangeError("candidate benchmark receipt is invalid");
    }
    else if (approval.benchmark.classification !== "not-sensitive" || approval.benchmark.receipt !== null)
        throw new RangeError("non-hot candidate benchmark evidence is ambiguous");
    exact(approval.review, ["receipt"], "candidate review");
    const review = await candidateReference(candidateRoot,
    approval.review.receipt, "candidate review receipt"), reviewValue = JSON.parse(review.bytes.toString("utf8"));
    exact(reviewValue, ["format", "batchId", "contractIds", "bundle", "reviewer", "producerActorId", "decision", "rationale",
        "reviewedAt", "policyVersion", "authorization"], "candidate review receipt");
    const bundle = await candidateReference(candidateRoot, reviewValue.bundle,
    "candidate review bundle"), bundleValue = JSON.parse(bundle.bytes.toString("utf8")), authorization = await candidateReference(candidateRoot,
    reviewValue.authorization, "candidate review authorization"), authorizationValue = JSON.parse(authorization.bytes.toString("utf8"));
    if (reviewValue.format !== "AXCAPCANDREVIEW1" || reviewValue.batchId !== request.requestId
        || JSON.stringify(reviewValue.contractIds) !== JSON.stringify([approval.contractId]) || reviewValue.decision !== "approved"
        || reviewValue.policyVersion !== "AXCAP-POLICY-2" || reviewValue.producerActorId !== request.requestedBy.agent
        || reviewValue.reviewer?.actorId === reviewValue.producerActorId || bundleValue.format !== "AXCAPCANDBUNDLE1"
        || bundleValue.requestId !== request.requestId || authorizationValue.format !== "AXCAPCANDAUTH1"
        || authorizationValue.decision !== "approved" || authorizationValue.reviewerIndependence !== "passed"
        || authorizationValue.reviewer?.actorId !== reviewValue.reviewer?.actorId
        || !bundleValue.manifests?.some(value => value.contractId === approval.contractId
            && artifacts.some(artifact => artifact.kind === "manifest" && artifact.sha256 === value.sha256))
        || !gateReceipts.every(gate => bundleValue.gateReceipts?.some(value => value.gate === gate.gate && value.sha256 === gate.sha256)))
        throw new RangeError("candidate independent review is invalid");
    const evidenceHashes = Object.freeze([...new Set([...artifacts.map(artifact => artifact.sha256),
            ...gateReceipts.map(value => value.sha256), benchmarkReceipt?.sha256, review.sha256].filter(Boolean))].sort());
    const artifactHash = createHash("sha256").update(JSON.stringify({ descriptor, approval })).digest("hex");
    return Object.freeze({ format: approval.format, requestId: request.requestId, contractId: approval.contractId,
        exportName: approval.exportName, version: approval.version, artifactHash, evidenceHashes, artifacts: Object.freeze(artifacts),
        gates: Object.freeze(gates), gateReceipts: Object.freeze(gateReceipts), benchmark: Object.freeze({ ...approval.benchmark }),
        benchmarkReceipt: benchmarkReceipt === null ? null : Object.freeze({ path: benchmarkReceipt.path, sha256: benchmarkReceipt.sha256 }),
        review: Object.freeze({ path: review.path, sha256: review.sha256, bundleHash: bundle.sha256 }) });
}
/** AX-TOOL-CAP-001 */
export function validateCapabilityRequest(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value))
        throw new TypeError("capability request must be an object");
    const allowed = new Set([
        "format", "requestId", "status", "domain", "capability", "requestedBy", "problem", "gameEvidence", "catalogSearches",
        "compositionAttempts", "contract", "effects", "performance", "compatibility", "fallback", "dependencies", "plannedEvidence", "provenance"
    ]);
    for (const key of Object.keys(value))
        if (!allowed.has(key))
            throw new RangeError(`capability request contains unknown field ${key}`);
    if (value.format !== "AXCAPREQ1")
        throw new RangeError("format must be AXCAPREQ1");
    const requestId = text(value.requestId, "requestId", 64);
    if (!/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId))
        throw new RangeError("requestId must match AX-REQ-YYYYMMDD-SUFFIX");
    const status = text(value.status, "status", 16);
    if (!STATUSES.has(status))
        throw new RangeError("status is not recognized");
    const domain = text(value.domain, "domain", 16);
    if (!DOMAINS.has(domain))
        throw new RangeError("domain must be game, scene, asset, or data");
    const capability = text(value.capability, "capability", 96);
    if (!/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u.test(capability))
        throw new RangeError("capability must use lowercase dotted or kebab notation");
    const requestedBy = value.requestedBy;
    if (requestedBy === null || typeof requestedBy !== "object" || Array.isArray(requestedBy))
        throw new TypeError("requestedBy must be an object");
    const contract = value.contract;
    if (contract === null || typeof contract !== "object" || Array.isArray(contract))
        throw new TypeError("contract must be an object");
    const performance = value.performance;
    if (performance === null || typeof performance !== "object" || Array.isArray(performance))
        throw new TypeError("performance must be an object");
    const hotPath = performance.hotPath;
    if (typeof hotPath !== "boolean")
        throw new TypeError("performance.hotPath must be boolean");
    const budget = performance.budget;
    if (hotPath && (typeof budget !== "string" || budget.length < 1))
        throw new RangeError("hot-path requests require a performance budget");
    return Object.freeze({
        format: "AXCAPREQ1", requestId, status, domain, capability,
        requestedBy: Object.freeze({
            agent: text(requestedBy.agent, "requestedBy.agent", 128),
            projectId: text(requestedBy.projectId, "requestedBy.projectId", 128),
            gameId: requestedBy.gameId === undefined ? null : text(requestedBy.gameId, "requestedBy.gameId", 128)
        }),
        problem: text(value.problem, "problem"),
        gameEvidence: (() => {
            const values = stringList(value.gameEvidence, "gameEvidence");
            if (values.length < 1)
                throw new RangeError("gameEvidence requires a concrete blocked outcome");
            return values;
        })(),
        catalogSearches: (() => {
            const values = stringList(value.catalogSearches, "catalogSearches");
            if (values.length < 1)
                throw new RangeError("catalogSearches must prove discovery before requesting code");
            return values;
        })(),
        compositionAttempts: (() => {
            if (!Array.isArray(value.compositionAttempts) || value.compositionAttempts.length < 1 || value.compositionAttempts.length > 32)
                throw new RangeError("compositionAttempts must record why approved near matches cannot be composed");
            return Object.freeze(value.compositionAttempts.map((attempt, index) => {
                if (attempt === null || typeof attempt !== "object" || Array.isArray(attempt)
                    || Object.keys(attempt).sort().join("|") !== "blockingConstraints|capabilityIds|rationale")
                    throw new RangeError(`compositionAttempts[${index}] is not canonical`);
                const capabilityIds = stringList(attempt.capabilityIds, `compositionAttempts[${index}].capabilityIds`, 16);
                const blockingConstraints = stringList(attempt.blockingConstraints, `compositionAttempts[${index}].blockingConstraints`, 9);
                if (blockingConstraints.length < 1 || blockingConstraints.some(constraint => !COMPOSITION_CONSTRAINTS.has(constraint))
                    || (capabilityIds.length === 0) !== blockingConstraints.includes("no-approved-match"))
                    throw new RangeError(`compositionAttempts[${index}] has invalid blocking constraints`);
                const rationale = text(attempt.rationale, `compositionAttempts[${index}].rationale`, 2048);
                if (rationale.length < 20)
                    throw new RangeError(`compositionAttempts[${index}].rationale is too short`);
                return Object.freeze({ capabilityIds, blockingConstraints, rationale });
            }));
        })(),
        contract: Object.freeze({
            signature: text(contract.signature, "contract.signature", 1024),
            failurePolicy: text(contract.failurePolicy, "contract.failurePolicy", 2048),
            determinism: text(contract.determinism, "contract.determinism", 1024)
        }),
        effects: stringList(value.effects, "effects"),
        performance: Object.freeze({
            hotPath,
            budget: budget === null || budget === undefined ? null : text(budget, "performance.budget", 512),
            allocationPolicy: text(performance.allocationPolicy, "performance.allocationPolicy", 512)
        }),
        compatibility: stringList(value.compatibility, "compatibility"),
        fallback: text(value.fallback, "fallback", 2048),
        dependencies: stringList(value.dependencies, "dependencies"),
        plannedEvidence: (() => {
            const values = stringList(value.plannedEvidence, "plannedEvidence");
            if (values.length < 1)
                throw new RangeError("plannedEvidence must declare approval gates");
            return values;
        })(),
        provenance: Object.freeze({
            author: text(value.provenance?.author, "provenance.author", 128),
            license: text(value.provenance?.license, "provenance.license", 128)
        })
    });
}
/** AX-TOOL-CAP-002 */
export function transitionCapabilityRequest(requestValue, decisionValue) {
    const request = validateCapabilityRequest(requestValue);
    if (decisionValue === null || typeof decisionValue !== "object" || Array.isArray(decisionValue))
        throw new TypeError("capability transition decision must be an object");
    const allowed = new Set(["sequence", "to", "operationId", "actor", "timestamp", "rationale", "artifactHash", "evidenceHashes", "policyVersion"]);
    for (const key of Object.keys(decisionValue))
        if (!allowed.has(key))
            throw new RangeError(`capability transition contains unknown field ${key}`);
    const sequence = decisionValue.sequence;
    if (!Number.isSafeInteger(sequence) || sequence < 1)
        throw new RangeError("transition sequence must be a positive safe integer");
    const to = text(decisionValue.to, "to", 16);
    if (!STATUSES.has(to) || !TRANSITIONS.get(request.status)?.has(to))
        throw new RangeError(`transition from ${request.status} to ${to} is not permitted`);
    const actor = text(decisionValue.actor, "actor", 128);
    if (request.status === "verified" && to === "approved" && actor === request.requestedBy.agent)
        throw new RangeError("the proposing agent cannot approve its own capability");
    const timestamp = text(decisionValue.timestamp, "timestamp", 64);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(timestamp))
        throw new RangeError("timestamp must be canonical UTC ISO-8601");
    const artifactHash = text(decisionValue.artifactHash, "artifactHash", 64);
    if (!/^[a-f0-9]{64}$/u.test(artifactHash))
        throw new RangeError("artifactHash must be a lowercase SHA-256 digest");
    const evidenceHashes = stringList(decisionValue.evidenceHashes, "evidenceHashes", 256);
    if (evidenceHashes.some(hash => !/^[a-f0-9]{64}$/u.test(hash)))
        throw new RangeError("evidenceHashes must contain lowercase SHA-256 digests");
    if (to === "approved" && evidenceHashes.length < 1)
        throw new RangeError("approval requires hashed evidence");
    const operationId = decisionValue.operationId;
    if (operationId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(operationId))
        throw new RangeError("transition operationId must be a lowercase UUIDv4");
    const updatedRequest = Object.freeze({ ...request, status: to });
    const receipt = Object.freeze({
        format: "AXCAPTRANS1", requestId: request.requestId, sequence, from: request.status, to,
        ...(operationId === undefined ? {} : { operationId }), actor, timestamp,
        rationale: text(decisionValue.rationale, "rationale", 4096), artifactHash, evidenceHashes,
        policyVersion: text(decisionValue.policyVersion, "policyVersion", 64)
    });
    return Object.freeze({ request: updatedRequest, receipt });
}
/** AX-TOOL-CAP-004 */
export async function publishCapabilityRequest(workspace, requestValue, timestamp, discoveryValue = null) {
    if (typeof workspace !== "string" || !isAbsolute(workspace))
        throw new TypeError("capability request workspace must be absolute");
    const request = validateCapabilityRequest(requestValue);
    if (request.status !== "requested")
        throw new RangeError("only a requested capability can be published");
    const createdAt = text(timestamp, "timestamp", 64);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(createdAt))
        throw new RangeError("timestamp must be canonical UTC ISO-8601");
    const root = resolve(workspace), requests = join(root, "capability-requests"), destination = join(requests, request.requestId);
    await mkdir(requests, { recursive: true });
    const staging = await mkdtemp(join(requests, ".staging-"));
    const requestText = `${JSON.stringify(request, null, 2)}\n`;
    const requestHash = createHash("sha256").update(requestText).digest("hex");
    let discoveryText = null;
    if (discoveryValue !== null) {
        if (typeof discoveryValue !== "object" || discoveryValue.format !== "AXCAPDISC1"
            || discoveryValue.requestId !== request.requestId || !/^[a-f0-9]{64}$/u.test(discoveryValue.catalogHash)
            || !Array.isArray(discoveryValue.searches) || discoveryValue.searches.length !== request.catalogSearches.length
            || discoveryValue.searches.some((entry, index) => entry.query !== request.catalogSearches[index]
                || entry.catalogHash !== discoveryValue.catalogHash || !Array.isArray(entry.matches))
            || discoveryValue.composition === null || typeof discoveryValue.composition !== "object"
            || discoveryValue.composition.format !== "AXCAPCOMP1" || discoveryValue.composition.requestId !== request.requestId
            || discoveryValue.composition.catalogHash !== discoveryValue.catalogHash
            || JSON.stringify(discoveryValue.composition.attempts.map(({ capabilityIds,
            blockingConstraints, rationale }) => ({ capabilityIds, blockingConstraints, rationale }))) !== JSON.stringify(request.compositionAttempts)
            || !/^[a-f0-9]{64}$/u.test(discoveryValue.composition.evidenceHash))
            throw new RangeError("capability discovery receipt does not match the request searches");
        const recomputedComposition = evaluateValidatedCapabilityCompositions(request.requestId, discoveryValue.searches, request.compositionAttempts);
        if (JSON.stringify(recomputedComposition) !== JSON.stringify(discoveryValue.composition))
            throw new RangeError("capability composition evidence hash or content is stale");
        discoveryText = `${JSON.stringify(discoveryValue, null, 2)}\n`;
    }
    const discoveryHash = discoveryText === null ? null : createHash("sha256").update(discoveryText).digest("hex");
    const receipt = Object.freeze({
        format: "AXCAPCREATE1", requestId: request.requestId, actor: request.requestedBy.agent, timestamp: createdAt,
        requestHash, discoveryHash, compositionEvidenceHash: discoveryValue?.composition?.evidenceHash ?? null, status: "requested"
    });
    try {
        if (discoveryText !== null)
            await writeFile(join(staging, "0000-catalog-discovery.json"), discoveryText, { encoding: "utf8", flag: "wx" });
        await writeFile(join(staging, "request.json"), requestText, { encoding: "utf8", flag: "wx" });
        await writeFile(join(staging, "0001-request-created.json"), `${JSON.stringify(receipt, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        await rename(staging, destination);
        return receipt;
    }
    catch (error) {
        await rm(staging, { recursive: true, force: true });
        if (error?.code === "EEXIST" || error?.code === "ENOTEMPTY" || error?.code === "EPERM")
            throw new RangeError(`capability request ${request.requestId} already exists`);
        throw error;
    }
}
/** AX-TOOL-CAP-005 */
export async function scaffoldCapabilityCandidate(workspace, requestIdValue, timestamp) {
    if (typeof workspace !== "string" || !isAbsolute(workspace))
        throw new TypeError("capability candidate workspace must be absolute");
    const requestId = text(requestIdValue, "requestId", 64);
    if (!/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId))
        throw new RangeError("candidate requestId is invalid");
    const createdAt = text(timestamp, "timestamp", 64);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(createdAt))
        throw new RangeError("timestamp must be canonical UTC ISO-8601");
    const root = resolve(workspace), requestDirectory = join(root, "capability-requests", requestId);
    const requestText = await readFile(join(requestDirectory, "request.json"), "utf8");
    const request = validateCapabilityRequest(JSON.parse(requestText));
    if (request.requestId !== requestId || request.status !== "requested")
        throw new RangeError("candidate request is not a published requested capability");
    const creation = JSON.parse(await readFile(join(requestDirectory, "0001-request-created.json"), "utf8"));
    const requestHash = createHash("sha256").update(requestText).digest("hex");
    if (creation.requestHash !== requestHash)
        throw new RangeError("published capability request hash is stale");
    const candidates = join(root, "experiments", "candidates"), destination = join(candidates, requestId);
    await mkdir(candidates, { recursive: true });
    const staging = await mkdtemp(join(candidates, ".staging-"));
    const descriptor = Object.freeze({
        format: "AXCAPCAND1", requestId, domain: request.domain, capability: request.capability, status: "experimental",
        requestHash, productionImportable: false, runtimeClassification: "candidate", approvedDependencies: request.dependencies
    });
    const receipt = Object.freeze({
        format: "AXCAPSCAFFOLD1", requestId, actor: request.requestedBy.agent, timestamp: createdAt,
        requestHash, candidatePath: `experiments/candidates/${requestId}`, status: "experimental"
    });
    const receiptPath = join(requestDirectory, "0002-candidate-scaffolded.json");
    try {
        await mkdir(join(staging, "runtime"));
        await mkdir(join(staging, "tests"));
        await mkdir(join(staging, "evidence"));
        await writeFile(join(staging, "candidate.json"), `${JSON.stringify(descriptor, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        await writeFile(join(staging, "README.md"), `# ${request.capability} candidate\n\nRequest: ${requestId}\n\nCandidate code is not production-importable.\n`, { encoding: "utf8", flag: "wx" });
        await rename(staging, destination);
        try {
            await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        }
        catch (error) {
            await rm(destination, { recursive: true, force: true });
            throw error;
        }
        return receipt;
    }
    catch (error) {
        await rm(staging, { recursive: true, force: true });
        if (error?.code === "EEXIST" || error?.code === "ENOTEMPTY" || error?.code === "EPERM")
            throw new RangeError(`capability candidate ${requestId} already exists`);
        throw error;
    }
}
/** AX-TOOL-CAP-007 */
export async function readCapabilityRequestState(workspace, requestIdValue) {
    if (typeof workspace !== "string" || !isAbsolute(workspace))
        throw new TypeError("capability request state workspace must be absolute");
    const requestId = text(requestIdValue, "requestId", 64);
    if (!/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId))
        throw new RangeError("request state requestId is invalid");
    const directory = join(resolve(workspace), "capability-requests", requestId);
    const requestText = await readFile(join(directory, "request.json"), "utf8"), original = validateCapabilityRequest(JSON.parse(requestText));
    if (original.requestId !== requestId || original.status !== "requested")
        throw new RangeError("published request identity or initial status is invalid");
    const creation = JSON.parse(await readFile(join(directory, "0001-request-created.json"), "utf8"));
    if (creation.requestHash !== createHash("sha256").update(requestText).digest("hex"))
        throw new RangeError("published capability request hash is stale");
    const names = (await readdir(directory)).filter(name => /^transition-\d{4}\.json$/u.test(name)).sort();
    let current = original;
    const transitions = [];
    for (const [index, name] of names.entries()) {
        const stored = JSON.parse(await readFile(join(directory, name), "utf8")), expectedSequence = index + 1;
        if (stored.format !== "AXCAPTRANS1" || stored.requestId !== requestId || stored.sequence !== expectedSequence
            || name !== `transition-${String(expectedSequence).padStart(4, "0")}.json` || stored.from !== current.status)
            throw new RangeError(`capability transition chain is invalid at ${name}`);
        const replay = transitionCapabilityRequest(current, {
            sequence: stored.sequence, to: stored.to, ...(stored.operationId === undefined ? {} : { operationId: stored.operationId }),
            actor: stored.actor, timestamp: stored.timestamp, rationale: stored.rationale,
            artifactHash: stored.artifactHash, evidenceHashes: stored.evidenceHashes, policyVersion: stored.policyVersion
        });
        if (JSON.stringify(replay.receipt) !== JSON.stringify(stored))
            throw new RangeError(`capability transition receipt is non-canonical at ${name}`);
        current = replay.request;
        transitions.push(replay.receipt);
    }
    return Object.freeze({ request: current, initialRequest: original, creation: Object.freeze({ ...creation }),
        transitions: Object.freeze(transitions) });
}
/** AX-TOOL-CAP-006 */
export async function publishCapabilityTransition(workspace, requestIdValue, decisionValue) {
    const state = await readCapabilityRequestState(workspace, requestIdValue), current = state.request;
    const requestId = current.requestId, directory = join(resolve(workspace), "capability-requests", requestId);
    if (decisionValue === null || typeof decisionValue !== "object" || Array.isArray(decisionValue))
        throw new TypeError("capability transition decision must be an object");
    const sequence = state.transitions.length + 1;
    if (decisionValue.sequence !== sequence)
        throw new RangeError(`next capability transition sequence must be ${sequence}`);
    const next = transitionCapabilityRequest(current, decisionValue);
    const path = join(directory, `transition-${String(sequence).padStart(4, "0")}.json`);
    try {
        await writeFile(path, `${JSON.stringify(next.receipt, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    }
    catch (error) {
        if (error?.code === "EEXIST")
            throw new RangeError(`capability transition ${sequence} already exists`);
        throw error;
    }
    return next;
}
/** AX-TOOL-CAP-008 */
export async function verifyCapabilityCandidateEvidence(workspace, requestIdValue) {
    const state = await readCapabilityRequestState(workspace, requestIdValue), request = state.request;
    if (request.status !== "verified" && request.status !== "approved")
        throw new RangeError("capability candidate must reach verified before approval review");
    const root = resolve(workspace), candidateRoot = join(root, "experiments", "candidates", request.requestId);
    const descriptor = JSON.parse(await readFile(join(candidateRoot, "candidate.json"), "utf8"));
    if (descriptor.format !== "AXCAPCAND1" || descriptor.requestId !== request.requestId
        || descriptor.requestHash !== state.creation.requestHash || descriptor.productionImportable !== false)
        throw new RangeError("candidate descriptor is not linked to the verified request");
    const approval = JSON.parse(await readFile(join(candidateRoot, "evidence", "approval.json"), "utf8"));
    if (approval.format === "AXCAPEVID2")
        return verifyCandidateEvidenceV2(candidateRoot, request, state, descriptor, approval);
    const approvalKeys = ["format", "requestId", "contractId", "exportName", "version", "requestHash", "gates", "artifacts", "benchmark"];
    const ownKeys = Object.keys(approval).sort(), expectedKeys = [...approvalKeys].sort();
    if (ownKeys.length !== expectedKeys.length || ownKeys.some((key, index) => key !== expectedKeys[index]))
        throw new RangeError("approval evidence fields are not canonical");
    if (approval.format !== "AXCAPEVID1" || approval.requestId !== request.requestId
        || approval.requestHash !== state.creation.requestHash || !/^AX-(?:[A-Z]+-)+\d+$/u.test(approval.contractId)
        || !/^[A-Za-z_$][\w$]*$/u.test(approval.exportName) || !/^\d+\.\d+\.\d+$/u.test(approval.version))
        throw new RangeError("approval evidence identity is invalid");
    const gateNames = ["governance", "contract", "failureRollback", "determinism", "playIsolation", "standalone",
        "compatibility", "accessibility", "securityLicense"];
    if (approval.gates === null || typeof approval.gates !== "object" || Array.isArray(approval.gates)
        || Object.keys(approval.gates).sort().join("|") !== [...gateNames].sort().join("|"))
        throw new RangeError("approval gates are not canonical");
    for (const gate of gateNames) {
        const result = approval.gates[gate];
        if (result !== "passed" && !(gate === "accessibility" && result === "not-applicable"))
            throw new RangeError(`approval gate ${gate} has not passed`);
    }
    if (!Array.isArray(approval.artifacts) || approval.artifacts.length < 1 || approval.artifacts.length > 256)
        throw new RangeError("approval artifacts are invalid");
    const artifacts = [], kinds = new Set();
    for (const [index, artifact] of approval.artifacts.entries()) {
        if (artifact === null || typeof artifact !== "object" || Array.isArray(artifact)
            || Object.keys(artifact).sort().join("|") !== "kind|path|sha256")
            throw new RangeError(`approval artifact ${index} is not canonical`);
        const kind = text(artifact.kind, `artifacts[${index}].kind`, 64), pathValue = text(artifact.path, `artifacts[${index}].path`, 512);
        if (pathValue.startsWith("/") || pathValue.split(/[\\/]/u).includes("..") || !/^[a-f0-9]{64}$/u.test(artifact.sha256))
            throw new RangeError(`approval artifact ${index} path or digest is invalid`);
        const path = resolve(candidateRoot, pathValue), fromCandidate = relative(candidateRoot, path);
        if (isAbsolute(fromCandidate) || fromCandidate === ".." || fromCandidate.startsWith(`..${sep}`))
            throw new RangeError(`approval artifact ${index} escapes the candidate`);
        const digest = createHash("sha256").update(await readFile(path)).digest("hex");
        if (digest !== artifact.sha256)
            throw new RangeError(`approval artifact is stale: ${pathValue}`);
        kinds.add(kind);
        artifacts.push(Object.freeze({ kind, path: pathValue.replaceAll("\\", "/"), sha256: digest }));
    }
    for (const planned of request.plannedEvidence)
        if (!kinds.has(planned))
            throw new RangeError(`planned evidence is missing: ${planned}`);
    if (!kinds.has("publication"))
        throw new RangeError("approval evidence must bind the complete publication plan");
    const benchmark = approval.benchmark;
    if (benchmark === null || typeof benchmark !== "object" || Array.isArray(benchmark)
        || Object.keys(benchmark).sort().join("|") !== "baselineChangeReceiptHash|regressionPercent|tolerancePercent")
        throw new RangeError("benchmark decision is not canonical");
    if (!Number.isFinite(benchmark.regressionPercent) || !Number.isFinite(benchmark.tolerancePercent)
        || benchmark.tolerancePercent < 0 || benchmark.tolerancePercent > 100)
        throw new RangeError("benchmark decision values are invalid");
    const baselineReceipt = benchmark.baselineChangeReceiptHash;
    if (baselineReceipt !== null && (typeof baselineReceipt !== "string" || !/^[a-f0-9]{64}$/u.test(baselineReceipt)))
        throw new RangeError("baseline change receipt hash is invalid");
    if (request.performance.hotPath && !kinds.has("benchmark"))
        throw new RangeError("hot-path approval requires benchmark evidence");
    if (benchmark.regressionPercent > benchmark.tolerancePercent && baselineReceipt === null)
        throw new RangeError("performance regression requires an independently reviewed baseline-change receipt");
    const evidenceHashes = Object.freeze(artifacts.map(artifact => artifact.sha256).sort());
    const artifactHash = createHash("sha256").update(JSON.stringify({ descriptor, approval })).digest("hex");
    return Object.freeze({ format: approval.format, requestId: request.requestId, contractId: approval.contractId, exportName: approval.exportName,
        version: approval.version, artifactHash, evidenceHashes, artifacts: Object.freeze(artifacts),
        gates: Object.freeze({ ...approval.gates }), benchmark: Object.freeze({ ...approval.benchmark }) });
}
/** AX-TOOL-CAP-019 */
export function composeCapabilityEvidenceComparison(currentValue, proposedValue) {
    const own = (value, label) => {
        if (value === null || typeof value !== "object" || !Array.isArray(value.artifacts)
            || value.gates === null || typeof value.gates !== "object" || value.benchmark === null || typeof value.benchmark !== "object")
            throw new TypeError(`${label} capability evidence is invalid`);
        const artifacts = new Map();
        for (const [index, artifact] of value.artifacts.entries()) {
            if (artifact === null || typeof artifact !== "object" || typeof artifact.kind !== "string" || typeof artifact.path !== "string"
                || !/^[a-f0-9]{64}$/u.test(artifact.sha256))
                throw new RangeError(`${label} artifact ${index} is invalid`);
            const key = `${artifact.kind}\0${artifact.path}`;
            if (artifacts.has(key))
                throw new RangeError(`${label} artifacts are duplicated`);
            artifacts.set(key, Object.freeze({ kind: artifact.kind, path: artifact.path, sha256: artifact.sha256 }));
        }
        return Object.freeze({ artifacts, gates: Object.freeze({ ...value.gates }), benchmark: Object.freeze({ ...value.benchmark }) });
    }, proposed = own(proposedValue, "proposed"), current = currentValue === null ? null : own(currentValue, "current"), changes = [];
    for (const [key, artifact] of proposed.artifacts) {
        const prior = current?.artifacts.get(key);
        changes.push(Object.freeze({ kind: artifact.kind, path: artifact.path,
            change: prior === undefined ? "added" : prior.sha256 === artifact.sha256 ? "unchanged" : "changed",
            priorSha256: prior?.sha256 ?? null, proposedSha256: artifact.sha256 }));
    }
    if (current !== null)
        for (const [key, artifact] of current.artifacts)
            if (!proposed.artifacts.has(key))
                changes.push(Object.freeze({ kind: artifact.kind, path: artifact.path, change: "removed",
                    priorSha256: artifact.sha256, proposedSha256: null }));
    changes.sort((left, right) => `${left.kind}\0${left.path}`.localeCompare(`${right.kind}\0${right.path}`, "en"));
    const gateChanges = Object.keys(proposed.gates).sort().map(gate => Object.freeze({ gate,
        prior: current?.gates[gate] ?? null, proposed: proposed.gates[gate] })), changedCount = changes.filter(value => value.change
        !== "unchanged").length, risk = Object.values(proposed.gates).some(value => value !== "passed" && value !== "not-applicable") ? "critical"
        : proposed.benchmark.regressionPercent > proposed.benchmark.tolerancePercent ? "high" : changedCount > 0 ? "medium" : "low";
    return Object.freeze({ format: "AXCAPCOMPARE1", risk, changedArtifactCount: changedCount,
        artifacts: Object.freeze(changes), gates: Object.freeze(gateChanges), benchmark: proposed.benchmark });
}
/** AX-TOOL-CAP-009 */
export async function approveCapabilityCandidate(workspace, requestId, decisionValue) {
    const evidence = await verifyCapabilityCandidateEvidence(workspace, requestId);
    if (decisionValue === null || typeof decisionValue !== "object" || Array.isArray(decisionValue)
        || decisionValue.to !== "approved" || decisionValue.artifactHash !== evidence.artifactHash
        || JSON.stringify([...decisionValue.evidenceHashes].sort()) !== JSON.stringify(evidence.evidenceHashes))
        throw new RangeError("approval decision does not exactly match verified candidate evidence");
    const transition = await publishCapabilityTransition(workspace, requestId, decisionValue);
    return Object.freeze({ evidence, transition });
}
