import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { loadValidatedCapabilityManifests } from "./validated-capability-manifest.mjs";
import { loadValidatedCapabilityEvidence } from "./validated-capability-evidence.mjs";
const execute = promisify(execFile), root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const reviewArgument = process.argv[2];
if (typeof reviewArgument !== "string" || !/^Documentation\/CapabilityMigrationReviews\/[A-Z0-9_-]+\/review\.json$/u.test(reviewArgument))
    throw new RangeError("Provide one approved capability migration review path");
const hash = value => createHash("sha256").update(value).digest("hex");
await execute(process.execPath,
[resolve(root, "tools", "verify-capability-migration-review.mjs"), reviewArgument], { cwd: root, timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
const reviewBytes = await readFile(join(root, reviewArgument)), reviewHash = hash(reviewBytes), review = JSON.parse(reviewBytes.toString("utf8"));
const bundle = JSON.parse(await readFile(join(root, review.bundle.path), "utf8"));
const catalogPath = join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), importMapPath = join(root, "validated",
"import-map.json"), catalog = JSON.parse(await readFile(catalogPath, "utf8")), importMap = JSON.parse(await readFile(importMapPath, "utf8"));
const existing = new Map(Object.entries(catalog
    .workflows).flatMap(([workflow, values]) => values.map(value => [value.id, { record: value, workflow }]))), manifestOutputs = [], evidenceOutputs = [];
let batchWorkflow = null;
for (const entry of bundle.manifests) {
    const bytes = await readFile(join(root, entry.path)), manifest = JSON.parse(bytes.toString("utf8")), prior = existing.get(entry.contractId);
    if (manifest.contractId !== entry.contractId || prior?.record.classification !== "legacy-inferred" || prior.record.name !== manifest.exportName
        || prior.record.source !== manifest.source || manifest.workflow !== prior.workflow || !/^[a-z][a-z0-9-]{0,95}$/u.test(manifest.capability)
        || manifest.facade !== `validated/facades/${manifest.workflow}.mjs` || batchWorkflow !== null && batchWorkflow !== manifest.workflow)
        throw new RangeError(`${entry.contractId} migration identity does not match legacy authority`);
    batchWorkflow ??= manifest.workflow;
    for (const artifact of manifest.evidence)
        if (hash(await readFile(join(root, artifact.path))) !== artifact.sha256)
            throw new RangeError(`${entry.contractId} manifest evidence is stale: ${artifact.path}`);
    const target = `validated/${manifest.workflow}/${manifest.capability}/${entry.contractId}/capability.json`;
    manifestOutputs.push({ contractId: entry.contractId, manifest, target, bytes });
}
if (batchWorkflow === null)
    throw new RangeError("capability migration batch has no manifests");
const facadeTarget = `validated/facades/${batchWorkflow}.mjs`, facadePath = join(root, facadeTarget);
const gateReceipts = [...bundle.gateReceipts].sort((left, right) => left.gate.localeCompare(right.gate));
for (const output of manifestOutputs) {
    const gates = gateReceipts.map(value => ({ gate: value.gate,
        status: value.gate === "accessibility" ? "not-applicable" : "passed",
        receipt: { path: value.path, sha256: value.sha256 } }));
    const artifacts = output.manifest.evidence.map(value => ({ kind: value.path === output.manifest.source ? "implementation"
            : value.path.startsWith("tests/") ? "test" : "specification", path: value.path, sha256: value.sha256 }));
    const evidence = { schema: "axiom.validated-capability-evidence/v2", contractId: output.manifest.contractId,
        exportName: output.manifest.exportName, version: output.manifest.version,
        capabilityManifest: { path: output.target, sha256: hash(output.bytes) }, artifacts, gates,
        benchmark: { classification: "not-sensitive", receipt: null },
        review: { kind: "registry-migration", requestId: null, policyVersion: "AXCAP-POLICY-2",
            bundleHash: review.bundle.sha256, receipt: { path: reviewArgument, sha256: reviewHash } } };
    evidenceOutputs.push({ target: output.target.replace(/capability\.json$/u, "evidence.json"),
        bytes: Buffer.from(`${JSON.stringify(evidence, null, 2)}\n`) });
    Object.assign(existing.get(output.contractId).record, { capability: output.manifest.capability, source: output.manifest.source,
        classification: "explicit", version: output.manifest.version, boundary: output.manifest.boundary,
        facade: output.manifest.facade, dependencies: output.manifest.dependencies, evidenceSchema: evidence.schema });
    importMap.imports[output.contractId] = { exportName: output.manifest.exportName, version: output.manifest.version,
        facade: output.manifest.facade };
}
for (const values of Object.values(catalog.workflows))
    values.sort((left, right) => left.capability.localeCompare(right.capability)
        || left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
catalog.explicitManifestCount = Object.values(catalog.workflows).flat().filter(value => value.classification === "explicit").length;
catalog.counts = Object.fromEntries(Object.entries(catalog.workflows).map(([key, values]) => [key, values.length]));
importMap.imports = Object.fromEntries(Object.entries(importMap.imports).sort(([left], [right]) => left.localeCompare(right)));
const priorFacade = await readFile(facadePath, "utf8").catch(error => error?.code === "ENOENT" ? "" : Promise.reject(error));
const exportLines = manifestOutputs.map(value => `export { ${value.manifest.exportName} } from "../../${value.manifest.source}";`);
const facadeBytes = Buffer.from(`${[...new Set([...priorFacade.trim().split("\n").filter(Boolean), ...exportLines])].sort().join("\n")}\n`);
const outputs = [...manifestOutputs.map(value => ({ target: value.target, bytes: value.bytes })), ...evidenceOutputs,
    { target: facadeTarget, bytes: facadeBytes },
    { target: "Documentation/VALIDATED_FUNCTION_CATALOG.json", bytes: Buffer.from(`${JSON.stringify(catalog, null, 2)}\n`) },
    { target: "validated/import-map.json", bytes: Buffer.from(`${JSON.stringify(importMap, null, 2)}\n`) }];
const receiptDirectory = join(root, "capability-migrations", review.batchId), receiptPath = join(receiptDirectory, "publication.json");
if (await readFile(receiptPath).then(() => true, error => error?.code === "ENOENT" ? false : Promise.reject(error)))
    throw new RangeError(`capability migration publication receipt already exists for ${review.batchId}`);
const lockParent = join(root, ".axiom", "locks"), lockPath = join(lockParent, "capability-publication.lock");
await mkdir(lockParent, { recursive: true });
try {
    await mkdir(lockPath);
}
catch (error) {
    if (error?.code === "EEXIST")
        throw new RangeError("another capability publication is active");
    throw error;
}
const prior = [];
let journalWritten = false;
try {
    const owner = { format: "AXCAPMIGPUBLISHLOCK1", batchId: review.batchId, reviewSha256: reviewHash };
    await writeFile(join(lockPath, "owner.json"), `${JSON.stringify(owner, null, 2)}\n`, { flag: "wx" });
    for (const output of outputs) {
        const path = join(root, output.target), value = await readFile(path).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error));
        prior.push({ path, target: output.target, bytes: value });
    }
    const journal = { format: "AXCAPMIGPUBLISHJOURNAL1", batchId: review.batchId, reviewSha256: reviewHash,
        files: outputs.map((value, index) => ({ target: value.target, priorSha256: prior[index].bytes === null ? null : hash(prior[index].bytes),
            nextSha256: hash(value.bytes) })) };
    const journalTemporary = join(lockPath, "transaction.json.tmp");
    await writeFile(journalTemporary, `${JSON.stringify(journal, null, 2)}\n`, { flag: "wx" });
    await rename(journalTemporary, join(lockPath, "transaction.json"));
    journalWritten = true;
    for (const [index, output] of outputs.entries()) {
        const path = prior[index].path, temporary = `${path}.axiom-migration.tmp`, backup = `${path}.axiom-migration.bak`;
        await mkdir(dirname(path), { recursive: true });
        await writeFile(temporary, output.bytes, { flag: "wx" });
        if (prior[index].bytes !== null)
            await rename(path, backup);
        try {
            await rename(temporary, path);
        }
        catch (error) {
            if (prior[index].bytes !== null)
                await rename(backup, path);
            throw error;
        }
    }
    const registry = await readFile(join(root, "Documentation", "APPROVED_FUNCTIONS.md"), "utf8"), approved = new Map();
    for (const match of registry.matchAll(/\|\s*(AX-(?:[A-Z]+-)+\d+)\s*\|\s*`(\w+)`\s*\|\s*APPROVED\s*\|/gu))
        approved.set(match[1], match[2]);
    const manifests = await loadValidatedCapabilityManifests(root, approved);
    await loadValidatedCapabilityEvidence(root, manifests);
    await execute(process.execPath, [resolve(root, "tools", "build-validated-catalog.mjs"), "--verify"], { cwd: root, timeout: 120000 });
    const receipt = { format: "AXCAPMIGPUBLISH1", batchId: review.batchId, contractIds: review.contractIds,
        reviewSha256: reviewHash, bundleSha256: review.bundle.sha256,
        files: outputs.map(value => ({ target: value.target, sha256: hash(value.bytes) })) };
    await mkdir(receiptDirectory, { recursive: true });
    const receiptTemporary = `${receiptPath}.axiom-migration.tmp`;
    await writeFile(receiptTemporary, `${JSON.stringify(receipt, null, 2)}\n`, { flag: "wx" });
    await rename(receiptTemporary, receiptPath);
    for (const item of prior)
        await rm(`${item.path}.axiom-migration.bak`, { force: true });
    await rm(lockPath, { recursive: true });
    console.log(JSON.stringify(receipt, null, 2));
}
catch (error) {
    if (!journalWritten)
        await rm(lockPath, { recursive: true, force: true });
    else {
        try {
            await execute(process.execPath, [resolve(root, "tools", "recover-capability-migration-publication.mjs"),
                review.batchId, root], { cwd: root, timeout: 120000, maxBuffer: 16 * 1024 * 1024 });
        }
        catch (recoveryError) {
            throw new AggregateError([error, recoveryError], "capability migration publication failed and automatic recovery requires investigation");
        }
    }
    throw error;
}
