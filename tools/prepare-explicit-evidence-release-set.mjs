import { createHash } from "node:crypto";
import { access, readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const defaultRoot = resolve(fileURLToPath(new URL("..", import.meta.url))), HASH = /^[a-f0-9]{64}$/u,
SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u, CONTRACT = /^AX-[A-Z0-9]+-\d{3}$/u,
hash = value => createHash("sha256").update(value).digest("hex"), canonical = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
function exact(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new RangeError(`${label} is not canonical`);
}
function pathOf(root, value, label) {
    if (typeof value !== "string" || isAbsolute(value) || value.includes("\\") || value.split("/").includes(".."))
        throw new RangeError(`${label} is invalid`);
    const path = resolve(root, value), relation = relative(root, path);
    if (relation === "" || relation === ".." || relation.startsWith(`..${sep}`) || isAbsolute(relation))
        throw new RangeError(`${label} escapes workspace`);
    return path;
}
async function reference(root, value, label) {
    exact(value, ["path", "sha256"], label); const path = pathOf(root, value.path, label), resolvedRoot = await realpath(root),
    resolvedPath = await realpath(path);
    if (relative(resolvedRoot, resolvedPath).startsWith(`..${sep}`)) throw new RangeError(`${label} escapes workspace through a link`);
    const bytes = await readFile(resolvedPath);
    if (!HASH.test(value.sha256) || hash(bytes) !== value.sha256) throw new RangeError(`${label} is stale`);
    return { bytes, value: JSON.parse(bytes.toString("utf8")) };
}
const args = process.argv.slice(2), workspaceMarker = args.indexOf("--workspace"), inputMarker = args.indexOf("--input"),
templateMode = args.includes("--emit-authority-templates"),
root = workspaceMarker < 0 ? defaultRoot : resolve(args[workspaceMarker + 1] ?? ""), inputPath = args[inputMarker + 1],
inputBytes = await readFile(pathOf(root, inputPath, "release-set input")), input = JSON.parse(inputBytes.toString("utf8"));
exact(input, ["format", "setId", "candidates", "assertionReview", "compatibilityReview", "publisherAuthorization",
    "outputTemplateReview", "recoveryVerifications", "projectLocks", "portableProjectManifests", "sharedAuthorities",
    "externalDependencies", "fallback"], "release-set input");
if (input.format !== "AXCAPRELEASESETINPUT1" || !Array.isArray(input.candidates) || input.candidates.length < 1
    || !Array.isArray(input.projectLocks) || !Array.isArray(input.portableProjectManifests)
    || !Array.isArray(input.externalDependencies) || !Array.isArray(input.recoveryVerifications))
    throw new RangeError("release-set input is invalid");
if (!/^[A-Z0-9][A-Z0-9-]{2,63}$/u.test(input.setId)) throw new RangeError("release-set identity is noncanonical");
exact(input.sharedAuthorities, ["catalog", "importMap", "allowlist"], "shared release authorities");
const catalogAuthority = await reference(root, input.sharedAuthorities.catalog, "validated catalog"),
importMapAuthority = await reference(root, input.sharedAuthorities.importMap, "validated import map"),
allowlistAuthority = await reference(root, input.sharedAuthorities.allowlist, "production allowlist");
exact(catalogAuthority.value, ["schema", "generatedFrom", "explicitManifestCount", "workflowOrder", "counts", "workflows"],
    "validated catalog");
exact(importMapAuthority.value, ["format", "imports"], "validated import map");
exact(allowlistAuthority.value, ["registry_version", "entry", "modules", "tested_foundations_not_in_production",
    "tooling_modules"], "production allowlist");
const workflowNames = ["game", "scene", "asset", "data"];
if (catalogAuthority.value.schema !== "axiom.validated-functions/v1"
    || JSON.stringify(Object.keys(catalogAuthority.value.workflows)) !== JSON.stringify(workflowNames)
    || JSON.stringify(catalogAuthority.value.workflowOrder) !== JSON.stringify(workflowNames)
    || workflowNames.some(name => !Array.isArray(catalogAuthority.value.workflows[name])
        || catalogAuthority.value.counts[name] !== catalogAuthority.value.workflows[name].length)
    || importMapAuthority.value?.format !== "AXCAPIMPORT1" || typeof importMapAuthority.value.imports !== "object"
    || ![allowlistAuthority.value.modules, allowlistAuthority.value.tested_foundations_not_in_production,
        allowlistAuthority.value.tooling_modules].every(Array.isArray)
    || ![catalogAuthority, importMapAuthority, allowlistAuthority].every(item => item.bytes.equals(canonical(item.value))))
    throw new RangeError("shared release authority shape is invalid");
const externalDependencies = new Map();
for (const item of input.externalDependencies) {
    exact(item, ["contractId", "version", "evidenceHash", "evidence"], "external dependency authority");
    const evidenceAuthority = await reference(root, item.evidence, "external dependency evidence");
    if (!CONTRACT.test(item.contractId) || !SEMVER.test(item.version) || !HASH.test(item.evidenceHash)
        || item.evidenceHash !== item.evidence.sha256 || evidenceAuthority.value.contractId !== item.contractId
        || evidenceAuthority.value.version !== item.version) throw new RangeError("external dependency evidence is invalid");
    if (externalDependencies.has(item.contractId)) throw new RangeError("external dependency identity is duplicated");
    externalDependencies.set(item.contractId, item);
}
const review = await reference(root, input.assertionReview, "assertion-map review");
exact(review.value, ["format", "assertionMapTemplateSha256", "bundleTemplateSha256", "reviewer", "producerActorIds", "decision",
    "reviewedAt", "expiresAt", "nonce"],
    "assertion-map review");
exact(review.value.reviewer, ["actorId", "role", "assurance"], "assertion-map reviewer");
if (review.value.format !== "AXCAPASSERTREVIEW1" || review.value.decision !== "approved"
    || review.value.reviewer.role !== "independent-capability-reviewer" || review.value.reviewer.assurance !== "authenticated"
    || !HASH.test(review.value.bundleTemplateSha256) || typeof review.value.nonce !== "string" || review.value.nonce.length < 16
    || Date.parse(review.value.expiresAt) <= Date.now() || !Array.isArray(review.value.producerActorIds)
    || review.value.producerActorIds.includes(review.value.reviewer.actorId))
    throw new RangeError("assertion map lacks independent approval");
const compatibility = await reference(root, input.compatibilityReview, "compatibility review"),
outputReview = await reference(root, input.outputTemplateReview, "output-template review"),
publisher = await reference(root, input.publisherAuthorization, "publisher authorization");
exact(compatibility.value, ["format", "setId", "bundleTemplateSha256", "assertionReceiptSha256", "actor", "decision", "expiresAt", "nonce"],
    "compatibility review");
exact(publisher.value, ["format", "setId", "publicationTemplateSha256", "actor", "decision", "expiresAt", "nonce"],
    "publisher authorization");
exact(outputReview.value, ["format", "setId", "publicationTemplateSha256", "actor", "decision", "expiresAt", "nonce"],
    "output-template review");
for (const [value, format, role, label] of [[compatibility.value, "AXCAPREVALIDATEREVIEW1", "compatibility-reviewer", "compatibility"],
    [outputReview.value, "AXCAPOUTPUTREVIEW1", "output-template-reviewer", "output-template"],
    [publisher.value, "AXCAPREVALIDATEAUTH1", "capability-publisher", "publisher"]]) {
    exact(value.actor, ["actorId", "role", "assurance"], `${label} actor`);
    if (value.format !== format || value.setId !== input.setId || value.decision !== "approved" || value.actor.role !== role
        || value.actor.assurance !== "authenticated" || !HASH.test(value.bundleTemplateSha256 ?? value.publicationTemplateSha256)
        || typeof value.nonce !== "string" || value.nonce.length < 16 || Date.parse(value.expiresAt) <= Date.now())
        throw new RangeError(`${label} authority is invalid or expired`);
}
const actors = [review.value.reviewer.actorId, compatibility.value.actor.actorId, outputReview.value.actor.actorId,
    publisher.value.actor.actorId,
    ...review.value.producerActorIds];
if (new Set(actors).size !== actors.length) throw new RangeError("release-set actors are not independent");
exact(input.fallback, ["strategy", "owner", "verificationSha256"], "release-set fallback");
if (typeof input.fallback.strategy !== "string" || typeof input.fallback.owner !== "string"
    || !HASH.test(input.fallback.verificationSha256)) throw new RangeError("release-set fallback is invalid");
const candidates = [];
for (const item of input.candidates) {
    const candidate = await reference(root, item, "release-set candidate");
    if (candidate.value.format !== "AXCAPREVALIDATECAND1" || candidate.value.status !== "evidence-unverifiable"
        || candidate.value.requiredDecision !== "semantic-patch-release") throw new RangeError("release-set candidate is ineligible");
    candidates.push(candidate.value);
}
const capabilities = candidates.flatMap(value => value.capabilities), ids = capabilities.map(value => value.contractId);
if (new Set(ids).size !== ids.length || ids.some(value => !CONTRACT.test(value)))
    throw new RangeError("release-set contract identity is duplicated or noncanonical");
const authorityBytes = new Map();
for (const capability of capabilities) {
    for (const [label, authority] of [["prior manifest", capability.manifest], ["prior evidence", capability.evidence]]) {
        const bytes = await readFile(pathOf(root, authority.path, label));
        if (!HASH.test(authority.sha256) || hash(bytes) !== authority.sha256)
            throw new RangeError(`${capability.contractId} ${label} is stale`);
        authorityBytes.set(authority.path, bytes.byteLength);
    }
    if (!SEMVER.test(capability.priorVersion) || !SEMVER.test(capability.proposedVersion))
        throw new RangeError(`${capability.contractId} version is noncanonical`);
    const prior = capability.priorVersion.split(".").map(Number), next = capability.proposedVersion.split(".").map(Number);
    if (prior.length !== 3 || next.length !== 3 || next[0] !== prior[0] || next[1] !== prior[1] || next[2] !== prior[2] + 1)
        throw new RangeError(`${capability.contractId} patch arithmetic is invalid`);
    for (const dependency of capability.dependencyReleaseGraph)
        if (ids.includes(dependency.contractId)) {
            const target = capabilities.find(value => value.contractId === dependency.contractId);
            if (target.priorVersion !== dependency.version) throw new RangeError("release-set dependency graph is stale");
        } else {
            const authority = externalDependencies.get(dependency.contractId);
            if (authority === undefined || authority.version !== dependency.version || authority.evidenceHash !== dependency.evidenceHash)
                throw new RangeError("external dependency evidence is unresolved");
        }
}
const topologicalIds = [], visit = (id, active = new Set(), complete = new Set()) => {
    if (active.has(id)) throw new RangeError("release-set dependency graph contains a cycle");
    if (complete.has(id)) return;
    active.add(id);
    const capability = capabilities.find(item => item.contractId === id);
    for (const dependency of capability.dependencyReleaseGraph) if (ids.includes(dependency.contractId))
        visit(dependency.contractId, active, complete);
    active.delete(id); complete.add(id); topologicalIds.push(id);
};
const graphComplete = new Set(); for (const id of ids) visit(id, new Set(), graphComplete);
const releaseIdentities = new Map(capabilities.map(capability => [capability.contractId, hash(canonical({ contractId: capability.contractId,
    version: capability.proposedVersion, priorManifestSha256: capability.manifest.sha256, priorEvidenceSha256: capability.evidence.sha256 }))]));
const evidenceTemplates = capabilities.map(capability => {
    const dependencies = capability.dependencyReleaseGraph.map(dependency => {
        const inSet = capabilities.find(value => value.contractId === dependency.contractId);
        return inSet === undefined ? dependency : { contractId: dependency.contractId, version: inSet.proposedVersion,
            releaseIdentitySha256: releaseIdentities.get(dependency.contractId) };
    }), body = { format: "AXCAPEVIDPATCHTEMPLATE1", contractId: capability.contractId, version: capability.proposedVersion,
        priorManifestSha256: capability.manifest.sha256, priorEvidenceSha256: capability.evidence.sha256,
        dependencies, finalAuthorization: null, finalReview: null };
    return { contractId: capability.contractId, releaseIdentitySha256: releaseIdentities.get(capability.contractId), body,
        templateSha256: hash(canonical(body)) };
});
const recoveryVerifications = new Map();
for (const item of input.recoveryVerifications) {
    const receipt = await reference(root, item, "recovery verification receipt");
    exact(receipt.value, ["format", "auditSha256", "tool", "status"], "recovery verification receipt");
    const verificationTool = await reference(root, receipt.value.tool, "recovery verification tool");
    if (receipt.value.format !== "AXCAPEVIDRECOVERYVERIFY1" || receipt.value.status !== "verified"
        || !HASH.test(receipt.value.auditSha256) || verificationTool.bytes.byteLength < 1)
        throw new RangeError("recovery verification receipt is invalid");
    recoveryVerifications.set(receipt.value.auditSha256, { ...item, tool: receipt.value.tool });
}
const artifacts = new Map(), incidents = new Map();
for (const candidate of candidates) {
    const incident = await reference(root, candidate.recoveryAudit, "release incident");
    if (incident.value.format !== "AXCAPEVIDRECOVERY1"
        || !/^AX-RECOVERY-[0-9]{8}-[A-Z0-9]+$/u.test(incident.value.incidentId)
        || !recoveryVerifications.has(candidate.recoveryAudit.sha256))
        throw new RangeError("release incident lacks frozen verification authority");
    const priorIncident = incidents.get(candidate.recoveryAudit.sha256), contractIds = candidate.capabilities.map(item => item.contractId);
    incidents.set(candidate.recoveryAudit.sha256, { ...candidate.recoveryAudit, incidentId: incident.value.incidentId,
        contractIds: [...new Set([...(priorIncident?.contractIds ?? []), ...contractIds])].sort() });
    for (const artifact of candidate.artifacts) {
        const currentBytes = await readFile(pathOf(root, artifact.path, "current release artifact"));
        if (!HASH.test(artifact.afterSha256) || hash(currentBytes) !== artifact.afterSha256)
            throw new RangeError("current release artifact is stale");
        const prior = artifacts.get(artifact.path);
        if (prior !== undefined && JSON.stringify(prior) !== JSON.stringify(artifact)) throw new RangeError("shared artifact binding conflicts");
        artifacts.set(artifact.path, artifact);
    }
}
if (new Set([...incidents.values()].map(item => item.incidentId)).size !== incidents.size)
    throw new RangeError("release incident identity collides across recovery authorities");
const historicalRecords = capabilities.map(capability => {
    const candidate = candidates.find(value => value.capabilities.some(item => item.contractId === capability.contractId)),
    record = { format: "AXCAPHISTORY1", priorApprovalStatus: "APPROVED", availability: "evidence-unverifiable",
        productionImportable: false, contractId: capability.contractId, version: capability.priorVersion,
        supersededBy: { contractId: capability.contractId, version: capability.proposedVersion },
        manifest: { ...capability.manifest, blobTarget: `Documentation/CapabilityReleaseHistory/blobs/sha256/${capability.manifest.sha256}.bin` },
        evidence: { ...capability.evidence, blobTarget: `Documentation/CapabilityReleaseHistory/blobs/sha256/${capability.evidence.sha256}.bin` },
        incident: candidate.recoveryAudit,
        unavailableBlobs: capability.artifacts.filter(item => item.recovery === "unrecoverable").map(item => ({ path: item.path,
            sha256: item.priorEvidenceSha256 })), currentBlobs: capability.artifacts.map(item => ({ path: item.path, sha256: item.afterSha256 })) };
    const templateSha256 = hash(canonical(record)), target = `Documentation/CapabilityReleaseHistory/records/${capability.contractId}`
        + `/${capability.priorVersion}/${templateSha256}.json`;
    return { contractId: capability.contractId, target, template: record, templateSha256 };
});
for (const item of historicalRecords) {
    const target = pathOf(root, item.target, "historical record target");
    if (await access(target).then(() => true, error => error?.code === "ENOENT" ? false : Promise.reject(error))
        && hash(await readFile(target)) !== item.templateSha256) throw new RangeError("historical write-once target collides");
}
for (const capability of capabilities) for (const authority of [capability.manifest, capability.evidence]) {
    const target = pathOf(root, `Documentation/CapabilityReleaseHistory/blobs/sha256/${authority.sha256}.bin`, "historical blob target");
    if (await access(target).then(() => true, error => error?.code === "ENOENT" ? false : Promise.reject(error))
        && hash(await readFile(target)) !== authority.sha256) throw new RangeError("historical blob target collides");
}
const projects = [];
for (const path of input.projectLocks) {
    const bytes = await readFile(pathOf(root, path, "Project lock")), lock = JSON.parse(bytes.toString("utf8"));
    exact(lock, ["format", "projectId", "revision", "axiomApiVersion", "capabilities"], "external Project lock");
    if (lock.format !== "AXCAPLOCK2" || !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(lock.projectId)
        || !Number.isSafeInteger(lock.revision) || lock.revision < 0 || typeof lock.axiomApiVersion !== "string" || !Array.isArray(lock.capabilities))
        throw new RangeError("Project inventory lock is invalid");
    const seen = new Set();
    for (const entry of lock.capabilities) {
        exact(entry, ["contractId", "version", "publicationHash", "artifactHash", "evidenceHash", "files"], "external lock entry");
        if (seen.has(entry.contractId) || ![entry.publicationHash, entry.artifactHash, entry.evidenceHash].every(value => HASH.test(value))
            || !Array.isArray(entry.files)) throw new RangeError("Project inventory lock entry is invalid");
        seen.add(entry.contractId);
        for (const file of entry.files) {
            exact(file, ["target", "sha256"], "external lock file");
            if (!HASH.test(file.sha256)) throw new RangeError("external lock file is invalid");
        }
    }
    projects.push({ path, sha256: hash(bytes), projectId: lock.projectId, revision: lock.revision,
        affected: lock.capabilities.filter(item => ids.includes(item.contractId)).map(item => ({ contractId: item.contractId,
            version: item.version, publicationHash: item.publicationHash, artifactHash: item.artifactHash,
            evidenceHash: item.evidenceHash })) });
}
const portableProjects = [];
for (const path of input.portableProjectManifests) {
    const bytes = await readFile(pathOf(root, path, "portable Project manifest")), manifest = JSON.parse(bytes.toString("utf8")),
    lock = manifest?.buildSettings?.capabilityLock;
    if (typeof manifest?.projectId !== "string" || !Number.isSafeInteger(manifest?.revision) || !Array.isArray(lock)
        || lock.some(item => typeof item.contractId !== "string" || typeof item.version !== "string" || !HASH.test(item.evidenceHash)))
        throw new RangeError("portable Project inventory manifest is invalid");
    portableProjects.push({ path, sha256: hash(bytes), projectId: manifest.projectId, revision: manifest.revision,
        affected: lock.filter(item => ids.includes(item.contractId)).map(item => ({ contractId: item.contractId,
            version: item.version, evidenceHash: item.evidenceHash })) });
}
const templates = historicalRecords.map(item => ({ id: `T:${item.contractId}`, type: "T", dependsOn: [], bodySha256: item.templateSha256 })),
projectInventorySha256 = hash(canonical({ external: projects, portable: portableProjects })),
bundleBody = { setId: input.setId, candidates: input.candidates, histories: historicalRecords.map(item => item.templateSha256),
    incidents: [...incidents.keys()].sort(), rawBlobs: [...authorityBytes.keys()].sort(), projectInventorySha256,
    fallback: input.fallback, dependencyGraph: evidenceTemplates.map(item => ({ contractId: item.contractId,
        dependencies: item.body.dependencies })) },
bundle = { id: "B", type: "B", dependsOn: templates.map(item => item.id), bodySha256: hash(canonical(bundleBody)) },
authorizationOne = { id: "A1", type: "A1", dependsOn: [bundle.id], bodySha256: null,
    scope: "assertion-map-and-gates", requiredRole: "independent-capability-reviewer", receiptSha256: input.assertionReview.sha256,
    actorId: review.value.reviewer.actorId },
reviewNode = { id: "R", type: "R", dependsOn: [bundle.id, authorizationOne.id], bodySha256: null,
    scope: "aggregate-release-set", receiptSha256: input.compatibilityReview.sha256, actorId: compatibility.value.actor.actorId,
    independence: ["preparer", "gate-executor"] },
publisherBodySha256 = hash(canonical({ format: publisher.value.format, setId: publisher.value.setId, actor: publisher.value.actor,
    decision: publisher.value.decision, expiresAt: publisher.value.expiresAt, nonce: publisher.value.nonce })),
outputReviewBodySha256 = hash(canonical({ format: outputReview.value.format, setId: outputReview.value.setId,
    actor: outputReview.value.actor, decision: outputReview.value.decision, expiresAt: outputReview.value.expiresAt,
    nonce: outputReview.value.nonce })),
nextManifests = await Promise.all(capabilities.map(async capability => {
    const prior = JSON.parse((await readFile(pathOf(root, capability.manifest.path, "prior manifest materialization"))).toString("utf8")),
    body = { ...prior, version: capability.proposedVersion }, bytes = canonical(body);
    return { contractId: capability.contractId, target: capability.manifest.path, body, sha256: hash(bytes) };
})), nextCatalogBody = structuredClone(catalogAuthority.value);
for (const capability of capabilities) {
    const matches = Object.values(nextCatalogBody.workflows).flat().filter(item => item.id === capability.contractId);
    if (matches.length !== 1) throw new RangeError("validated catalog does not resolve release-set identity exactly once");
    matches[0].version = capability.proposedVersion;
}
const nextImportMapBody = structuredClone(importMapAuthority.value);
for (const capability of capabilities) {
    const entry = nextImportMapBody.imports[capability.contractId];
    if (entry === undefined) throw new RangeError("validated import map does not resolve release-set identity");
    entry.version = capability.proposedVersion;
}
const catalogParity = structuredClone(nextCatalogBody), importMapParity = structuredClone(nextImportMapBody);
for (const capability of capabilities) {
    Object.values(catalogParity.workflows).flat().find(item => item.id === capability.contractId).version = capability.priorVersion;
    importMapParity.imports[capability.contractId].version = capability.priorVersion;
}
if (JSON.stringify(catalogParity) !== JSON.stringify(catalogAuthority.value)
    || JSON.stringify(importMapParity) !== JSON.stringify(importMapAuthority.value))
    throw new RangeError("shared release authority changes unrelated semantics");
const sharedOutputs = [
    { kind: "catalog", target: input.sharedAuthorities.catalog.path, body: nextCatalogBody,
        sha256: hash(canonical(nextCatalogBody)) },
    { kind: "import-map", target: input.sharedAuthorities.importMap.path, body: nextImportMapBody,
        sha256: hash(canonical(nextImportMapBody)) },
    { kind: "allowlist", target: input.sharedAuthorities.allowlist.path, body: allowlistAuthority.value,
        sha256: hash(canonical(allowlistAuthority.value)) }
],
finalEvidence = new Map();
for (const id of topologicalIds) {
    const template = evidenceTemplates.find(item => item.contractId === id), dependencies = template.body.dependencies.map(dependency => ({
        ...dependency, evidenceSha256: finalEvidence.get(dependency.contractId)?.sha256 ?? dependency.evidenceHash })),
    body = { ...template.body, dependencies, finalAuthorization: { bodySha256: publisherBodySha256 },
        finalReview: { compatibility: input.compatibilityReview, outputTemplateBodySha256: outputReviewBodySha256 } },
    bytes = canonical(body), capability = capabilities.find(item => item.contractId === id);
    finalEvidence.set(id, { contractId: id, target: capability.evidence.path, body, sha256: hash(bytes) });
}
const outputInventory = [
    ...historicalRecords.map(item => ({ kind: "history-record", target: item.target, sha256: item.templateSha256 })),
    ...capabilities.flatMap(item => [{ kind: "history-blob", target:
        `Documentation/CapabilityReleaseHistory/blobs/sha256/${item.manifest.sha256}.bin`, sha256: item.manifest.sha256 },
    { kind: "history-blob", target: `Documentation/CapabilityReleaseHistory/blobs/sha256/${item.evidence.sha256}.bin`,
        sha256: item.evidence.sha256 }]),
    ...nextManifests.map(item => ({ kind: "active-manifest", target: item.target, sha256: item.sha256 })),
    ...[...finalEvidence.values()].map(item => ({ kind: "active-evidence", target: item.target, sha256: item.sha256 })),
    ...[...incidents.values()].map(item => ({ kind: "incident-ledger", target:
        `Documentation/CapabilityReleaseHistory/incidents/${item.incidentId}.json`, sha256: hash(canonical(item)) })),
    ...sharedOutputs.map(({ kind, target, sha256 }) => ({ kind, target, sha256 }))
].sort((left, right) => left.target.localeCompare(right.target) || left.kind.localeCompare(right.kind));
if (new Set(outputInventory.map(item => item.target)).size !== outputInventory.length)
    throw new RangeError("release-set final output target is duplicated");
for (const item of outputInventory.filter(value => value.kind === "incident-ledger")) {
    const target = pathOf(root, item.target, "incident ledger target");
    if (await access(target).then(() => true, error => error?.code === "ENOENT" ? false : Promise.reject(error))
        && hash(await readFile(target)) !== item.sha256) throw new RangeError("incident ledger identity collides");
}
const publicationTemplateBody = { setId: input.setId, bundleSha256: bundle.bodySha256,
    assertionReceiptSha256: input.assertionReview.sha256, compatibilityReceiptSha256: input.compatibilityReview.sha256,
    evidenceTemplateSha256: evidenceTemplates.map(item => item.templateSha256).sort(), projectInventorySha256,
    outputRoot: "Documentation/CapabilityReleaseHistory/records", outputInventory },
publicationTemplate = { id: "P-template", type: "P-template", dependsOn: [reviewNode.id],
    bodySha256: hash(canonical(publicationTemplateBody)) },
publicationAuthorizationTemplateSha256 = hash(canonical({ publicationTemplateSha256: publicationTemplate.bodySha256,
    outputTemplateReviewSha256: input.outputTemplateReview.sha256 })),
authorizationTwo = { id: "A2", type: "A2", dependsOn: [publicationTemplate.id], bodySha256: null,
    scope: "one-use-publication", receiptSha256: input.publisherAuthorization.sha256, actorId: publisher.value.actor.actorId,
    nonce: publisher.value.nonce, expiresAt: publisher.value.expiresAt, independentFrom: ["preparer", "gate-executor", "reviewer"] },
evidence = topologicalIds.map(id => ({ id: `E:${id}`, type: "E", dependsOn: [`T:${id}`, authorizationTwo.id,
    ...evidenceTemplates.find(item => item.contractId === id).body.dependencies.filter(item => ids.includes(item.contractId))
        .map(item => `E:${item.contractId}`)], bodySha256: finalEvidence.get(id).sha256,
    materialization: finalEvidence.get(id) })),
publication = { id: "P-final", type: "P-final", dependsOn: [authorizationTwo.id, ...evidence.map(item => item.id)], bodySha256: null,
    templateSha256: publicationTemplate.bodySha256 }, publicationBody = { format: "AXCAPRELEASESETPUBLICATION1", setId: input.setId,
    templateSha256: publicationTemplate.bodySha256, authorizationReceiptSha256: input.publisherAuthorization.sha256,
    outputs: outputInventory }, publicationBytes = canonical(publicationBody);
publication.bodySha256 = hash(publicationBytes); publication.materialization = publicationBody;
const preconditionMap = new Map(), bindPrecondition = (kind, path, sha256) => {
    const prior = preconditionMap.get(path);
    if (prior !== undefined && prior.sha256 !== sha256) throw new RangeError("read-only precondition conflicts");
    preconditionMap.set(path, { kind, path, sha256 });
};
bindPrecondition("input", inputPath, hash(inputBytes));
for (const [kind, authority] of [["assertion-review", input.assertionReview], ["compatibility-review", input.compatibilityReview],
    ["output-template-review", input.outputTemplateReview], ["publisher-authorization", input.publisherAuthorization],
    ["catalog", input.sharedAuthorities.catalog],
    ["import-map", input.sharedAuthorities.importMap], ["allowlist", input.sharedAuthorities.allowlist], ...input.candidates.map(item => ["candidate", item]),
    ...input.externalDependencies.map(item => ["external-evidence", item.evidence]),
    ...input.recoveryVerifications.map(item => ["recovery-verification", item])]) bindPrecondition(kind, authority.path, authority.sha256);
for (const receipt of recoveryVerifications.values()) bindPrecondition("recovery-verification-tool", receipt.tool.path, receipt.tool.sha256);
for (const candidate of candidates) bindPrecondition("recovery-audit", candidate.recoveryAudit.path, candidate.recoveryAudit.sha256);
for (const capability of capabilities) for (const [kind, authority] of [["prior-manifest", capability.manifest],
    ["prior-evidence", capability.evidence]]) bindPrecondition(kind, authority.path, authority.sha256);
for (const artifact of artifacts.values()) bindPrecondition("current-artifact", artifact.path, artifact.afterSha256);
for (const project of [...projects, ...portableProjects]) bindPrecondition("project-inventory", project.path, project.sha256);
const preconditions = [...preconditionMap.values()].sort((left, right) => left.path.localeCompare(right.path));
const publicationJournalPlan = {
    format: "AXCAPRELEASESETJOURNALPLAN1", mutationAuthority: "none", setId: input.setId,
    lock: { target: ".axiom/locks/capability-publication.lock", ownerTarget:
        ".axiom/locks/capability-publication.lock/owner.json", collision: "fail-if-present" },
    journalTarget: ".axiom/locks/capability-publication.lock/transaction.json",
    receiptTarget: `Documentation/CapabilityReleaseHistory/records/publications/${publication.bodySha256}.json`,
    files: outputInventory.map(item => ({ ...item, priorSha256: preconditionMap.get(item.target)?.sha256 ?? null,
        temporaryTarget: `${item.target}.axiom-${input.setId}.tmp`, backupTarget: `${item.target}.axiom-${input.setId}.bak`,
        collision: preconditionMap.has(item.target) ? "replace-only-if-prior-or-next-hash" : "create-only-if-absent-or-next-hash" })),
    interruptionBoundaries: ["lock-acquired", "owner-durable", "outputs-staged", "journal-durable", "targets-replaced",
        "receipt-renamed", "outputs-reverified", "backups-removed", "lock-removed"],
    recovery: { foreignHash: "stop-and-retain-lock", exactNextSet: "roll-forward-and-verify-receipt",
        partialRecognizedSet: "restore-prior-in-reverse-order", repeatedReceipt: "accept-only-identical-hash" }
};
const plan = {
    format: "AXCAPRELEASESETPLAN1", setId: input.setId, releasePolicy: "semantic-patch-aggregate",
    evidenceLoadPolicy: "aggregate-only", contractIds: [...ids].sort(),
    historicalRecords, preconditions, publicationJournalPlan,
    incidentLedger: [...incidents.values()].sort((a, b) => a.sha256.localeCompare(b.sha256)),
    rawBlobReferences: [...capabilities.flatMap(item => [
        { kind: "prior-manifest", path: item.manifest.path, sha256: item.manifest.sha256,
            byteLength: authorityBytes.get(item.manifest.path),
            blobTarget: `Documentation/CapabilityReleaseHistory/blobs/sha256/${item.manifest.sha256}.bin` },
        { kind: "prior-evidence", path: item.evidence.path, sha256: item.evidence.sha256,
            byteLength: authorityBytes.get(item.evidence.path),
            blobTarget: `Documentation/CapabilityReleaseHistory/blobs/sha256/${item.evidence.sha256}.bin` }
    ]), ...[...artifacts.values()].map(item => ({ kind: "current-artifact", ...item }))]
        .sort((a, b) => a.path.localeCompare(b.path) || a.kind.localeCompare(b.kind)),
    evidenceTemplates, finalEvidence: [...finalEvidence.values()], nextManifests, sharedOutputs, outputInventory,
    dependencyGraph: capabilities.map(item => ({ contractId: item.contractId, priorVersion: item.priorVersion,
        proposedVersion: item.proposedVersion, dependencies: evidenceTemplates.find(value => value.contractId === item.contractId).body.dependencies })),
    constructionDag: [...templates, bundle, authorizationOne, reviewNode, publicationTemplate, authorizationTwo, ...evidence, publication],
    affectedProjects: { external: projects, portable: portableProjects },
    mutationAuthority: "none" };
if (templateMode) {
    console.log(canonical({ format: "AXCAPRELEASESETAUTHORITYTEMPLATES1", mutationAuthority: "none",
        bundleTemplateSha256: bundle.bodySha256, assertionReceiptSha256: input.assertionReview.sha256,
        compatibilityReceiptSha256: input.compatibilityReview.sha256,
        publicationTemplateSha256: publicationTemplate.bodySha256,
        publicationAuthorizationTemplateSha256 }).toString("utf8").trimEnd());
    process.exit(0);
}
if (review.value.bundleTemplateSha256 !== bundle.bodySha256 || compatibility.value.bundleTemplateSha256 !== bundle.bodySha256
    || compatibility.value.assertionReceiptSha256 !== input.assertionReview.sha256
    || outputReview.value.publicationTemplateSha256 !== publicationTemplate.bodySha256
    || publisher.value.publicationTemplateSha256 !== publicationAuthorizationTemplateSha256)
    throw new RangeError("release-set authority receipt does not bind the exact construction template");
console.log(canonical(plan).toString("utf8").trimEnd());
