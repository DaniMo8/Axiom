import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile), root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const WORKFLOWS = new Set(["game", "scene", "asset", "data"]);
const BOUNDARIES = new Set(["primitive", "query", "authoring-command", "compiler", "runtime", "tooling"]);
const PERFORMANCE_CLASSES = new Set(["hot-frame", "hot-tick", "hot-entity", "editor-interactive", "cold-worker", "not-sensitive"]);
const MANIFEST_KEYS = ["schema", "contractId", "exportName", "version", "status", "workflow", "capability", "boundary",
    "source", "facade", "signature", "ownership", "allocations", "complexity", "determinism", "dependencies",
    "compatibility", "errors", "performance", "evidence", "deprecation"];
const reviewArgument = process.argv[2];
if (typeof reviewArgument !== "string" || !/^Documentation\/CapabilityMigrationReviews\/[A-Z0-9_-]+\/review\.json$/u.test(reviewArgument))
    throw new RangeError("Provide one governed capability migration review path");
const hash = value => createHash("sha256").update(value).digest("hex"), exact = (value, keys, label) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new RangeError(`${label} is not canonical`);
};
function pathOf(value, label) {
    if (typeof value !== "string" || value.startsWith("/") || value.includes("\\") || value.split("/").includes(".."))
        throw new RangeError(`${label} path is invalid`);
    const path = resolve(root, value), fromRoot = relative(root, path);
    if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`))
        throw new RangeError(`${label} escapes workspace`);
    return path;
}
function boundedText(value, maximum = 4096) {
    return typeof value === "string" && value.trim() === value && value.length > 0 && value.length <= maximum;
}
function boundedUniqueStrings(value) {
    return Array.isArray(value) && value.length <= 256 && value.every(entry => boundedText(entry, 512))
        && new Set(value).size === value.length;
}
async function canonical(pathValue, expectedFormat) {
    const bytes = await readFile(pathOf(pathValue, expectedFormat)), raw = JSON.parse(bytes.toString("utf8"));
    if (`${JSON.stringify(raw, null, 2)}\n` !== bytes.toString("utf8") || raw.format !== expectedFormat)
        throw new RangeError(`${expectedFormat} bytes are not canonical`);
    return { raw, bytes, sha256: hash(bytes) };
}
async function bound(reference, format) {
    exact(reference, ["path", "sha256"], `${format} reference`);
    const value = await canonical(reference.path, format);
    if (value.sha256 !== reference.sha256)
        throw new RangeError(`${format} reference is stale`);
    return value;
}
const review = await canonical(reviewArgument, "AXCAPMIGREVIEW1");
exact(review.raw, ["format", "batchId", "contractIds", "bundle", "reviewer", "producerActorId", "decision", "rationale",
    "reviewedAt", "policyVersion", "authorization"], "review");
const bundle = await bound(review.raw.bundle, "AXCAPMIGBUNDLE1"), authorization = await bound(review.raw.authorization, "AXCAPMIGAUTH1");
exact(bundle.raw, ["format", "batchId", "candidate", "gatePlan", "manifests", "gateReceipts", "authorization"], "bundle");
const bundledAuthorization = await bound(bundle.raw.authorization, "AXCAPMIGAUTH1");
if (bundledAuthorization.sha256 !== authorization.sha256)
    throw new RangeError("Review authorization bindings differ");
const candidateBytes = await readFile(pathOf(bundle.raw.candidate.path, "candidate"));
if (hash(candidateBytes) !== bundle.raw.candidate.sha256)
    throw new RangeError("Migration candidate is stale");
const candidate = JSON.parse(candidateBytes.toString("utf8")), planBytes = await readFile(pathOf(bundle.raw.gatePlan.path, "gate plan"));
if (hash(planBytes) !== bundle.raw.gatePlan.sha256)
    throw new RangeError("Migration gate plan is stale");
const plan = JSON.parse(planBytes.toString("utf8"));
const publicationPath = resolve(root, "capability-migrations", review.raw.batchId,
"publication.json"), publicationBytes = await readFile(publicationPath).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
let publishedSharedState = null;
if (publicationBytes === null)
    await execute(process.execPath, [resolve(root,
    "tools", "verify-capability-migration-gates.mjs"), bundle.raw.gatePlan.path], { cwd: root, timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
else {
    const publication = JSON.parse(publicationBytes.toString("utf8"));
    if (publication.format !== "AXCAPMIGPUBLISH1" || publication.batchId !== review.raw.batchId
        || publication.reviewSha256 !== review.sha256 || publication.bundleSha256 !== bundle.sha256
        || JSON.stringify(publication.contractIds) !== JSON.stringify(review.raw.contractIds) || !Array.isArray(publication.files))
        throw new RangeError("Published migration receipt does not bind this review");
    const mutableSharedTargets = new Set(["Documentation/VALIDATED_FUNCTION_CATALOG.json", "validated/import-map.json"]);
    const ownerRebaseline = JSON.parse(await readFile(resolve(root, "Documentation", "OwnerSemanticRebaselines",
    "2026-08-24-formatter-current.json"), "utf8")), ownerRebasedIds = new Set(ownerRebaseline.capabilityIds ?? []);
    for (const file of publication.files) {
        if (file.target.startsWith("validated/facades/"))
            continue;
        if (mutableSharedTargets.has(file.target))
            continue;
        const currentBytes = await readFile(pathOf(file.target, "published migration file"));
        if (hash(currentBytes) !== file.sha256) {
            const current = file.target.startsWith("validated/") && file.target.endsWith(".json")
                ? JSON.parse(currentBytes.toString("utf8")) : null;
            if (current === null || !ownerRebasedIds.has(current.contractId))
                throw new RangeError(`Published migration file is stale: ${file.target}`);
        }
    }
    const catalog = JSON.parse(await readFile(resolve(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), "utf8"));
    publishedSharedState = {
        catalogEntries: new Map(Object.values(catalog.workflows).flat().map(value => [value.id, value])),
        importMap: JSON.parse(await readFile(resolve(root, "validated", "import-map.json"), "utf8")).imports,
        facades: new Map()
    };
}
if (review.raw.batchId !== bundle.raw.batchId || review.raw.batchId !== plan.batchId
    || JSON.stringify(review.raw.contractIds) !== JSON.stringify(candidate.batch.contractIds)
    || review.raw.decision !== "approved" || review.raw.policyVersion !== "AXCAP-POLICY-2"
    || review.raw.reviewer.actorId === review.raw.producerActorId || authorization.raw.reviewerIndependence !== "passed"
    || authorization.raw.reviewer.actorId !== review.raw.reviewer.actorId || authorization.raw.decision !== "approved")
    throw new RangeError("Migration review identity, independence, or decision is invalid");
const manifestHashes = [];
for (const manifest of bundle.raw.manifests) {
    exact(manifest, ["contractId", "path", "sha256"], "review manifest");
    const bytes = await readFile(pathOf(manifest.path, "review manifest"));
    if (hash(bytes) !== manifest.sha256)
        throw new RangeError(`${manifest.contractId} reviewed manifest is stale`);
    const value = JSON.parse(bytes.toString("utf8"));
    exact(value, MANIFEST_KEYS, `${manifest.contractId} reviewed manifest`);
    exact(value.performance, ["class", "budget"], `${manifest.contractId} performance`);
    if (value.contractId !== manifest.contractId || value.schema !== "axiom.validated-capability/v1"
        || value.status !== "approved" || !WORKFLOWS.has(value.workflow) || !BOUNDARIES.has(value.boundary)
        || !PERFORMANCE_CLASSES.has(value.performance?.class) || !/^\d+\.\d+\.\d+$/u.test(value.version)
        || !/^[a-z][a-z0-9-]{0,95}$/u.test(value.capability)
        || !/^[A-Za-z_$][\w$]*$/u.test(value.exportName)
        || !boundedText(value.source, 512) || !boundedText(value.facade, 512)
        || !boundedText(value.signature) || !boundedText(value.ownership) || !boundedText(value.allocations)
        || !boundedText(value.complexity) || !boundedText(value.determinism) || !boundedText(value.performance.budget)
        || !boundedUniqueStrings(value.dependencies) || !boundedUniqueStrings(value.compatibility)
        || !boundedUniqueStrings(value.errors) || !Array.isArray(value.evidence) || value.evidence.length < 1
        || value.evidence.length > 256 || value.deprecation !== null)
        throw new RangeError("Reviewed manifest identity or classification is invalid");
    for (const [index, artifact] of value.evidence.entries()) {
        exact(artifact, ["path", "sha256"], `${manifest.contractId} evidence[${index}]`);
        if (!boundedText(artifact.path, 512) || !/^[a-f0-9]{64}$/u.test(artifact.sha256))
            throw new RangeError("Reviewed manifest evidence is invalid");
    }
    if (publishedSharedState !== null) {
        const catalogEntry = publishedSharedState.catalogEntries.get(value.contractId);
        const importEntry = publishedSharedState.importMap[value.contractId];
        let facadeText = publishedSharedState.facades.get(value.facade);
        if (facadeText === undefined) {
            facadeText = await readFile(pathOf(value.facade, "published facade"), "utf8");
            publishedSharedState.facades.set(value.facade, facadeText);
        }
        if (catalogEntry?.classification !== "explicit" || catalogEntry.name !== value.exportName
            || catalogEntry.facade !== value.facade || importEntry?.exportName !== value.exportName
            || importEntry.version !== value.version || importEntry.facade !== value.facade
            || !facadeText.includes(value.exportName) || !facadeText.includes(value.source.replace(/^src\//u, "../../src/")))
            throw new RangeError(`${value.contractId} is missing from current shared publication state`);
    }
    manifestHashes.push({ contractId: manifest.contractId, sha256: manifest.sha256 });
}
const gateHashes = [];
for (const gate of bundle.raw.gateReceipts) {
    exact(gate, ["gate", "path", "sha256"], "review gate receipt");
    const bytes = await readFile(pathOf(gate.path, "review gate receipt"));
    if (hash(bytes) !== gate.sha256)
        throw new RangeError(`${gate.gate} reviewed gate receipt is stale`);
    gateHashes.push({ gate: gate.gate, sha256: gate.sha256 });
}
const expectedGateOrder = ["accessibility", "compatibility", "contract", "determinism", "failureRollback", "governance",
    "playIsolation", "securityLicense", "standalone"].join("|");
if (gateHashes.map(value => value.gate).join("|") !== expectedGateOrder
    || JSON.stringify(manifestHashes) !== JSON.stringify(authorization.raw.manifests)
    || JSON.stringify(gateHashes.filter(value => value.gate !== "accessibility")) !== JSON.stringify(authorization.raw.gateReceipts)
    || authorization.raw.candidateSha256 !== bundle.raw.candidate.sha256
    || authorization.raw.gatePlanSha256 !== bundle.raw.gatePlan.sha256)
    throw new RangeError("Migration authorization does not bind the reviewed bundle");
const waiver = await canonical(bundle.raw.gateReceipts[0].path, "AXCAPGATEWAIVER1");
if (waiver.raw.gate !== "accessibility" || waiver.raw.status !== "not-applicable"
    || waiver.raw.subject.subjectSha256 !== bundle.raw.candidate.sha256
    || waiver.raw.reviewAuthorization.sha256 !== authorization.sha256)
    throw new RangeError("Accessibility waiver is invalid or unauthorized");
console.log(JSON.stringify({ format: "AXCAPMIGREVIEWVERIFY1", batchId: review.raw.batchId, decision: "approved",
    reviewSha256: review.sha256, bundleSha256: bundle.sha256, authorizationSha256: authorization.sha256,
    manifestCount: manifestHashes.length, gateCount: gateHashes.length }, null, 2));
