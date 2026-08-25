import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
const GATES = Object.freeze(["governance", "contract", "failureRollback", "determinism", "playIsolation", "standalone",
    "compatibility", "accessibility", "securityLicense"]);
const KEYS = Object.freeze(["schema", "contractId", "exportName", "version", "capabilityManifest", "artifacts", "gates",
    "benchmark", "provenance"]);
const V2_KEYS = Object.freeze(["schema", "contractId", "exportName", "version", "capabilityManifest", "artifacts", "gates",
    "benchmark", "review"]);
function exact(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new RangeError(`${label} fields are not canonical`);
}
function text(value, label, maximum = 512) {
    if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > maximum)
        throw new TypeError(`${label} is invalid`);
    return value;
}
function contained(root, value, label) {
    const normalized = text(value, label).replaceAll("\\", "/");
    if (normalized.startsWith("/") || normalized.split("/").includes(".."))
        throw new RangeError(`${label} escapes the workspace`);
    const path = resolve(root, normalized), fromRoot = relative(root, path);
    if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`))
        throw new RangeError(`${label} escapes the workspace`);
    return Object.freeze({ normalized, path });
}
async function freshReference(root, value, label) {
    exact(value, ["path", "sha256"], label);
    const path = contained(root, value.path, `${label}.path`), bytes = await readFile(path.path);
    if (!/^[a-f0-9]{64}$/u.test(value.sha256) || createHash("sha256").update(bytes).digest("hex") !== value.sha256)
        throw new RangeError(`${label} is stale`);
    return Object.freeze({ path, bytes, sha256: value.sha256 });
}
async function loadV2Evidence(root, capability, manifestPath, evidencePath, bytes, raw) {
    exact(raw, V2_KEYS, relative(root, evidencePath));
    if (`${JSON.stringify(raw, null, 2)}\n` !== bytes.toString("utf8") || raw.contractId !== capability.contractId
        || raw.exportName !== capability.exportName || raw.version !== capability.version)
        throw new RangeError(`${capability.contractId} v2 evidence identity or bytes are invalid`);
    const boundManifest = await freshReference(root, raw.capabilityManifest, "capabilityManifest");
    if (boundManifest.path.path !== manifestPath.path)
        throw new RangeError(`${capability.contractId} v2 manifest binding is invalid`);
    if (!Array.isArray(raw.artifacts) || raw.artifacts.length < 2 || raw.artifacts.length > 256)
        throw new RangeError(`${capability.contractId} v2 artifacts are invalid`);
    const artifacts = [], kinds = new Set(), paths = new Set();
    for (const [index, artifact] of raw.artifacts.entries()) {
        exact(artifact, ["kind", "path", "sha256"], `artifacts[${index}]`);
        const reference = await freshReference(root, { path: artifact.path, sha256: artifact.sha256 }, `artifacts[${index}]`);
        const kind = text(artifact.kind, `artifacts[${index}].kind`, 64);
        if (!/^[a-z][a-z0-9-]*$/u.test(kind) || paths.has(reference.path.normalized))
            throw new RangeError(`${capability.contractId} v2 artifact is duplicated or invalid`);
        paths.add(reference.path.normalized);
        kinds.add(kind);
        artifacts.push(Object.freeze({ kind, path: reference.path.normalized, sha256: reference.sha256 }));
    }
    if (!kinds.has("implementation") || !kinds.has("test"))
        throw new RangeError(`${capability.contractId} v2 evidence lacks implementation or test artifacts`);
    if (!Array.isArray(raw.gates) || raw.gates.length !== GATES.length)
        throw new RangeError(`${capability.contractId} v2 gate set is incomplete`);
    const gates = {}, expected = [...GATES].sort(), names = raw.gates.map(value => value?.gate);
    if (JSON.stringify(names) !== JSON.stringify(expected))
        throw new RangeError(`${capability.contractId} v2 gates are not canonical`);
    for (const gate of raw.gates) {
        exact(gate, ["gate", "status", "receipt"], `${gate.gate} gate`);
        const receipt = await freshReference(root, gate.receipt, `${gate.gate} gate receipt`), value = JSON.parse(receipt.bytes.toString("utf8"));
        if (gate.gate === "accessibility") {
            if (gate.status !== "not-applicable" || value.format !== "AXCAPGATEWAIVER1" || value.gate !== gate.gate
                || value.status !== gate.status)
                throw new RangeError(`${capability.contractId} accessibility waiver is invalid`);
        }
        else if (gate.status !== "passed" || value.format !== "AXCAPGATEEXEC1" || value.gate !== gate.gate
            || value.result?.status !== "passed" || value.result?.exitCode !== 0)
            throw new RangeError(`${capability.contractId} ${gate.gate} execution receipt is invalid`);
        if (!value.subject?.contractIds?.includes(capability.contractId))
            throw new RangeError(`${capability.contractId} ${gate.gate} receipt has the wrong subject`);
        gates[gate.gate] = gate.status;
    }
    exact(raw.benchmark, ["classification", "receipt"], "benchmark");
    let benchmarkOutput;
    if (raw.benchmark.classification === "not-sensitive" && raw.benchmark.receipt === null)
        benchmarkOutput = Object.freeze({ classification: "not-sensitive", baselineHash: null,
            resultHash: null, regressionPercent: 0, tolerancePercent: 0 });
    else if (raw.benchmark.classification === "hot" && raw.benchmark.receipt !== null) {
        const benchmark = await freshReference(root, raw.benchmark.receipt, "benchmark receipt"), value = JSON.parse(benchmark.bytes.toString("utf8"));
        exact(value, ["format", "subject", "metric", "execution", "baseline", "result", "decision", "authorization"], "benchmark receipt");
        exact(value.subject, ["kind", "requestId", "contractId", "publicationSha256"], "benchmark subject");
        exact(value.metric, ["name", "unit", "warmupCount", "sampleCount"], "benchmark metric");
        exact(value.execution, ["runner", "argv", "environment", "stdout"], "benchmark execution");
        exact(value.decision, ["regressionPercent", "tolerancePercent", "status"], "benchmark decision");
        const baseline = await freshReference(root, value.baseline, "benchmark baseline"),
        result = await freshReference(root, value.result, "benchmark result"), stdout = await freshReference(root, value.execution
            .stdout, "benchmark stdout"), regression = Number(value.decision.regressionPercent), tolerance = Number(value.decision.tolerancePercent);
        if (value.format !== "AXCAPBENCH1" || value.subject.kind !== "capability-request"
            || value.subject.contractId !== capability.contractId || value.subject.requestId !== raw.review.requestId
            || !/^[a-f0-9]{64}$/u.test(value.subject.publicationSha256)
            || typeof value.metric.name !== "string" || !new Set(["ns", "us", "ms", "bytes", "ops/s"]).has(value.metric.unit)
            || !Number.isInteger(value.metric.warmupCount) || value.metric.warmupCount < 0
            || !Number.isInteger(value.metric.sampleCount) || value.metric.sampleCount < 3
            || typeof value.execution.runner !== "string" || !Array.isArray(value.execution.argv)
            || value.execution.argv.some(argument => typeof argument !== "string")
            || value.execution.environment === null || typeof value.execution.environment !== "object" || stdout.bytes.length > 64 * 1024 * 1024
            || !Number.isFinite(regression) || !Number.isFinite(tolerance) || tolerance < 0
            || value.decision.status !== "passed")
            throw new RangeError(`${capability.contractId} hot benchmark receipt is invalid`);
        if (regression > tolerance) {
            const authorization = await freshReference(root, value.authorization, "baseline-change authorization"),
            authorizationValue = JSON.parse(authorization.bytes.toString("utf8")), decisionHash = createHash("sha256").update(JSON.stringify({
                subject: value.subject, metric: value.metric, baseline: value.baseline, result: value.result,
                regressionPercent: regression, tolerancePercent: tolerance
            })).digest("hex");
            if (authorizationValue.format !== "AXCAPBASELINECHANGE1" || authorizationValue.decision !== "approved"
                || authorizationValue.benchmarkDecisionSha256 !== decisionHash
                || authorizationValue.reviewer?.actorId === authorizationValue.producerActorId)
                throw new RangeError(`${capability.contractId} baseline change authorization is invalid`);
        }
        else if (value.authorization !== null)
            throw new RangeError(`${capability.contractId} benchmark authorization is ambiguous`);
        benchmarkOutput = Object.freeze({ classification: "hot", baselineHash: baseline.sha256, resultHash: result.sha256,
            regressionPercent: regression, tolerancePercent: tolerance });
    }
    else
        throw new RangeError(`${capability.contractId} v2 benchmark classification is invalid`);
    exact(raw.review, ["kind", "requestId", "policyVersion", "bundleHash", "receipt"], "review");
    const review = await freshReference(root, raw.review.receipt, "review receipt"), reviewValue = JSON.parse(review.bytes.toString("utf8"));
    exact(reviewValue, ["format", "batchId", "contractIds", "bundle", "reviewer", "producerActorId", "decision", "rationale",
        "reviewedAt", "policyVersion", "authorization"], "review receipt");
    const bundle = await freshReference(root, reviewValue.bundle, "review bundle"), bundleValue = JSON.parse(bundle.bytes.toString("utf8"));
    const authorization = await freshReference(root,
    reviewValue.authorization, "review authorization"), authorizationValue = JSON.parse(authorization.bytes.toString("utf8"));
    const migrationReview = raw.review.kind === "registry-migration" && raw.review.requestId === null
        && reviewValue.format === "AXCAPMIGREVIEW1" && bundleValue.format === "AXCAPMIGBUNDLE1"
        && authorizationValue.format === "AXCAPMIGAUTH1";
    const candidateReview = raw.review.kind === "candidate-approval"
        && /^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(raw.review.requestId ?? "")
        && reviewValue.format === "AXCAPCANDREVIEW1" && reviewValue.batchId === raw.review.requestId
        && reviewValue.contractIds?.length === 1 && reviewValue.contractIds[0] === capability.contractId
        && bundleValue.format === "AXCAPCANDBUNDLE1"
        && bundleValue.requestId === raw.review.requestId && authorizationValue.format === "AXCAPCANDAUTH1";
    const reviewedManifest = bundleValue.manifests?.some(value => value.contractId === capability.contractId
        && value.sha256 === raw.capabilityManifest.sha256) === true;
    let ownerRebaseline = false;
    if (!reviewedManifest) {
        const recoveryBytes = await readFile(resolve(root,
            "Documentation/OwnerSemanticRebaselines/2026-08-24-formatter-current.json"));
        const recovery = JSON.parse(recoveryBytes.toString("utf8"));
        const ownerArtifacts = new Map(recovery.artifacts?.map(value => [value.path, value.sha256]) ?? []);
        ownerRebaseline = recovery.format === "AXCAPOWNERBATCHREBASELINE1"
            && recovery.authority === "owner-authorized-current-semantic-rebaseline"
            && recovery.historicalByteEquality === "not-established"
            && recovery.historicalSemanticEquality === "not-established"
            && recovery.independentReview === false && recovery.externalReview === "not-claimed"
            && recovery.capabilityIds?.includes(capability.contractId)
            && artifacts.filter(artifact => ["implementation", "test"].includes(artifact.kind)).every(
                artifact => ownerArtifacts.get(artifact.path) === artifact.sha256
            );
    }
    if ((!migrationReview && !candidateReview) || raw.review.policyVersion !== "AXCAP-POLICY-2"
        || reviewValue.decision !== "approved"
        || bundle.sha256 !== raw.review.bundleHash || !reviewValue.contractIds?.includes(capability.contractId)
        || authorizationValue.decision !== "approved" || authorizationValue.reviewerIndependence !== "passed"
        || authorizationValue.reviewer?.actorId !== reviewValue.reviewer?.actorId
        || reviewValue.reviewer?.actorId === reviewValue.producerActorId
        || !ownerRebaseline && !reviewedManifest
        || !raw.gates.every(gate => bundleValue.gateReceipts?.some(value => value.gate === gate.gate
            && value.sha256 === gate.receipt.sha256)))
        throw new RangeError(`${capability.contractId} v2 independent review is invalid`);
    return Object.freeze({ schema: raw.schema, contractId: raw.contractId, exportName: raw.exportName, version: raw.version,
        evidenceHash: createHash("sha256").update(bytes).digest("hex"), artifacts: Object.freeze(artifacts),
        gates: Object.freeze(gates), benchmark: benchmarkOutput,
        provenance: Object.freeze({ kind: ownerRebaseline ? "owner-semantic-rebaseline" : raw.review.kind,
            requestId: raw.review.requestId, policyVersion: ownerRebaseline ? "AXCAP-POLICY-3" : raw.review.policyVersion,
            approvalReceiptHash: review.sha256 }) });
}
/** AX-TOOL-CAP-015 */
export async function loadValidatedCapabilityEvidence(workspace, capabilities) {
    if (typeof workspace !== "string" || !isAbsolute(workspace) || !Array.isArray(capabilities) || !Object.isFrozen(capabilities))
        throw new TypeError("validated capability evidence inputs are invalid");
    const root = resolve(workspace), output = [], seen = new Set();
    for (const capability of capabilities) {
        if (capability === null || typeof capability !== "object" || typeof capability.contractId !== "string"
            || typeof capability.exportName !== "string" || typeof capability.version !== "string")
            throw new TypeError("validated capability evidence identity is invalid");
        const manifestPath = contained(root, capability.manifestPath, "capability manifest"), evidencePath
        = resolve(dirname(manifestPath.path), "evidence.json"), bytes = await readFile(evidencePath), raw = JSON.parse(bytes.toString("utf8"));
        if (raw.schema === "axiom.validated-capability-evidence/v2") {
            if (seen.has(raw.contractId))
                throw new RangeError(`${capability.contractId} evidence identity is duplicated`);
            seen.add(raw.contractId);
            output.push(await loadV2Evidence(root, capability, manifestPath, evidencePath, bytes, raw));
            continue;
        }
        exact(raw, KEYS, relative(root, evidencePath));
        if (raw.schema !== "axiom.validated-capability-evidence/v1" || raw.contractId !== capability.contractId
            || raw.exportName !== capability.exportName || raw.version !== capability.version || seen.has(raw.contractId))
            throw new RangeError(`${capability.contractId} evidence identity is invalid or duplicated`);
        seen.add(raw.contractId);
        exact(raw.capabilityManifest, ["path", "sha256"], "capabilityManifest");
        const boundManifest = contained(root, raw.capabilityManifest.path, "capabilityManifest.path");
        if (boundManifest.path !== manifestPath.path || !/^[a-f0-9]{64}$/u.test(raw.capabilityManifest.sha256)
            || createHash("sha256").update(await readFile(boundManifest.path)).digest("hex") !== raw.capabilityManifest.sha256)
            throw new RangeError(`${raw.contractId} capability manifest evidence is stale`);
        if (!Array.isArray(raw.artifacts) || raw.artifacts.length < 2 || raw.artifacts.length > 256)
            throw new RangeError(`${raw.contractId} evidence artifacts are invalid`);
        const artifacts = [], paths = new Set(), kinds = new Set();
        for (const [index, artifact] of raw.artifacts.entries()) {
            exact(artifact, ["kind", "path", "sha256"], `artifacts[${index}]`);
            const kind = text(artifact.kind, `artifacts[${index}].kind`, 64), path = contained(root, artifact.path, `artifacts[${index}].path`);
            if (!/^[a-z][a-z0-9-]*$/u.test(kind) || !/^[a-f0-9]{64}$/u.test(artifact.sha256) || paths.has(path.normalized)
                || createHash("sha256").update(await readFile(path.path)).digest("hex") !== artifact.sha256)
                throw new RangeError(`${raw.contractId} evidence artifact ${index} is invalid or stale`);
            paths.add(path.normalized);
            kinds.add(kind);
            artifacts.push(Object.freeze({ kind, path: path.normalized, sha256: artifact.sha256 }));
        }
        if (!kinds.has("implementation") || !kinds.has("test"))
            throw new RangeError(`${raw.contractId} lacks implementation or test evidence`);
        exact(raw.gates, GATES, "gates");
        for (const gate of GATES)
            if (raw.gates[gate] !== "passed" && !(gate === "accessibility" && raw.gates[gate] === "not-applicable"))
                throw new RangeError(`${raw.contractId} evidence gate ${gate} has not passed`);
        exact(raw.benchmark, ["classification", "baselineHash", "resultHash", "regressionPercent", "tolerancePercent"], "benchmark");
        if (!/^(hot|not-sensitive)$/u.test(raw.benchmark.classification)
            || !Number.isFinite(raw.benchmark.regressionPercent) || !Number.isFinite(raw.benchmark.tolerancePercent)
            || raw.benchmark.regressionPercent > raw.benchmark.tolerancePercent
            || raw.benchmark.classification === "hot" && (![raw.benchmark.baselineHash, raw.benchmark.resultHash]
                .every(value => typeof value === "string" && /^[a-f0-9]{64}$/u.test(value))))
            throw new RangeError(`${raw.contractId} benchmark evidence is invalid or regressed`);
        if (raw.benchmark.classification === "not-sensitive" && (raw.benchmark.baselineHash !== null || raw.benchmark.resultHash !== null))
            throw new RangeError(`${raw.contractId} non-sensitive benchmark hashes must be null`);
        exact(raw.provenance, ["kind", "requestId", "policyVersion", "approvalReceiptHash"], "provenance");
        if (!new Set(["candidate-approval", "registry-migration"]).has(raw.provenance.kind)
            || raw.provenance.requestId !== null && !/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(raw.provenance.requestId)
            || raw.provenance.kind === "candidate-approval" && raw.provenance.requestId === null
            || text(raw.provenance.policyVersion, "provenance.policyVersion", 64) !== raw.provenance.policyVersion
            || !/^[a-f0-9]{64}$/u.test(raw.provenance.approvalReceiptHash))
            throw new RangeError(`${raw.contractId} evidence provenance is invalid`);
        output.push(Object.freeze({ schema: raw.schema, contractId: raw.contractId, exportName: raw.exportName, version: raw.version,
            evidenceHash: createHash("sha256").update(bytes).digest("hex"), artifacts: Object.freeze(artifacts),
            gates: Object.freeze({ ...raw.gates }), benchmark: Object.freeze({ ...raw.benchmark }),
            provenance: Object.freeze({ ...raw.provenance }) }));
    }
    return Object.freeze(output);
}
/** AX-TOOL-CAP-020 */
export async function resolveApprovedProjectCapabilityLock(workspace, capabilityLock) {
    if (typeof workspace !== "string" || !isAbsolute(workspace) || !Array.isArray(capabilityLock)
        || !Object.isFrozen(capabilityLock) || capabilityLock.length > 65535)
        throw new TypeError("project capability lock resolution inputs are invalid");
    const root = resolve(workspace),
    catalog = JSON.parse(await readFile(join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), "utf8")), entries = [], seen = new Set();
    if (catalog === null || typeof catalog !== "object" || catalog.schema !== "axiom.validated-functions/v1"
        || catalog.workflows === null || typeof catalog.workflows !== "object")
        throw new TypeError("validated capability catalog authority is invalid");
    const indexed = new Map();
    for (const [workflow, values] of Object.entries(catalog.workflows)) {
        if (!Array.isArray(values))
            throw new TypeError("validated capability workflow is invalid");
        for (const value of values)
            if (value?.classification === "explicit")
                indexed.set(value.id, { workflow, ...value });
    }
    for (const lock of capabilityLock) {
        if (lock === null || typeof lock !== "object" || !Object.isFrozen(lock)
            || Object.keys(lock).sort().join("|") !== "contractId|evidenceHash|version"
            || typeof lock.contractId !== "string" || typeof lock.version !== "string"
            || typeof lock.evidenceHash !== "string" || !/^[a-f0-9]{64}$/u.test(lock.evidenceHash)
            || seen.has(lock.contractId))
            throw new TypeError("project capability lock entry is invalid or duplicated");
        seen.add(lock.contractId);
        const catalogEntry = indexed.get(lock.contractId);
        if (catalogEntry === undefined || catalogEntry.version !== lock.version)
            throw new Error(`${lock.contractId} is not an exact explicit approved catalog capability`);
        entries.push(Object.freeze({ contractId: catalogEntry.id, exportName: catalogEntry.name,
            version: catalogEntry.version, manifestPath: `validated/${catalogEntry.workflow}/${catalogEntry.capability}/${catalogEntry.id}/capability.json` }));
    }
    const evidence = await loadValidatedCapabilityEvidence(root, Object.freeze(entries));
    return Object.freeze(evidence.map((value, index) => {
        if (value.evidenceHash !== capabilityLock[index].evidenceHash)
            throw new Error(`${value.contractId} portable evidence hash is stale or mismatched`);
        return Object.freeze({ contractId: value.contractId, version: value.version,
            evidenceHash: value.evidenceHash, approvalStatus: "APPROVED" });
    }));
}
