import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { publishCapabilityTransition, readCapabilityRequestState, verifyCapabilityCandidateEvidence } from "./capability-request.mjs";
import { loadValidatedCapabilityManifests } from "./validated-capability-manifest.mjs";
import { loadValidatedCapabilityEvidence } from "./validated-capability-evidence.mjs";
const REQUIRED_KINDS = new Set(["runtime", "test", "manifest", "facade", "registry", "catalog", "import-map", "allowlist"]);
const PUBLICATION_INPUT_KEYS = Object.freeze(["format", "runtime", "test", "manifest"]);
function canonicalObject(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new RangeError(`${label} is not canonical`);
}
function contained(root, value, label) {
    if (typeof value !== "string" || value.length < 1 || value.length > 512 || value.startsWith("/")
        || value.split(/[\\/]/u).includes(".."))
        throw new RangeError(`${label} is invalid`);
    const normalized = value.replaceAll("\\", "/"), path = resolve(root, normalized), fromRoot = relative(root, path);
    if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`))
        throw new RangeError(`${label} escapes its authority`);
    return Object.freeze({ normalized, path });
}
function targetAllowed(kind, target, domain, contractId) {
    if (kind === "runtime")
        return /^src\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.ts$/u.test(target);
    if (kind === "test")
        return /^tests\/[a-z0-9-]+\.test\.(?:ts|mjs)$/u.test(target);
    if (kind === "manifest")
        return target.startsWith(`validated/${domain}/`) && target.endsWith(`/${contractId}/capability.json`);
    if (kind === "facade")
        return target === `validated/facades/${domain}.mjs`;
    if (kind === "registry")
        return target === "Documentation/APPROVED_FUNCTIONS.md";
    if (kind === "catalog")
        return target === "Documentation/VALIDATED_FUNCTION_CATALOG.json";
    if (kind === "import-map")
        return target === "validated/import-map.json";
    if (kind === "allowlist")
        return target === "production-modules.json";
    if (kind === "docs")
        return /^Documentation\/[A-Z0-9_-]+\.md$/u.test(target);
    return false;
}
async function optionalBytes(path) {
    try {
        return await readFile(path);
    }
    catch (error) {
        if (error?.code === "ENOENT")
            return null;
        throw error;
    }
}
function publicationRecord(kind, source, target, bytes) {
    return Object.freeze({ kind, source, target,
        sha256: createHash("sha256").update(bytes).digest("hex") });
}
/** AX-TOOL-CAP-013 */
export async function prepareCapabilityPublication(workspace, requestIdValue) {
    if (typeof workspace !== "string" || !isAbsolute(workspace))
        throw new TypeError("capability publication workspace must be absolute");
    const root = resolve(workspace), state = await readCapabilityRequestState(root, requestIdValue);
    if (state.request.status !== "experimental" && state.request.status !== "verified")
        throw new RangeError("publication preparation requires an experimental or verified candidate");
    const candidate = join(root, "experiments", "candidates", state.request.requestId);
    const input = JSON.parse(await readFile(join(candidate, "publication-input.json"), "utf8"));
    canonicalObject(input, PUBLICATION_INPUT_KEYS, "publication input");
    if (input.format !== "AXCAPPUBINPUT1")
        throw new RangeError("publication input format is invalid");
    for (const [name, kind] of [["runtime", "runtime"], ["test", "test"], ["manifest", "manifest"]]) {
        canonicalObject(input[name], ["source", "target"], `publication input ${name}`);
        const source = contained(candidate, input[name].source, `publication input ${name} source`);
        const target = contained(root, input[name].target, `publication input ${name} target`);
        if (!source.normalized.startsWith("candidate/")
            || kind !== "manifest" && !targetAllowed(kind, target.normalized, state.request.domain, "AX-PENDING-000"))
            throw new RangeError(`publication input ${name} authority or target is invalid`);
    }
    const runtimeSource = contained(candidate, input.runtime.source, "runtime source");
    const testSource = contained(candidate, input.test.source, "test source");
    const manifestSource = contained(candidate, input.manifest.source, "manifest source");
    const runtimeBytes = await readFile(runtimeSource.path), testBytes
    = await readFile(testSource.path), manifestBytes = await readFile(manifestSource.path), manifest = JSON.parse(manifestBytes.toString("utf8"));
    const contractId = manifest.contractId, exportName = manifest.exportName, version = manifest.version, domain = state.request.domain;
    if (!/^AX-(?:[A-Z]+-)+\d+$/u.test(contractId) || !/^[A-Za-z_$][\w$]*$/u.test(exportName)
        || !/^\d+\.\d+\.\d+$/u.test(version) || manifest.status !== "approved" || manifest.workflow !== domain
        || manifest.source !== input.runtime.target || manifest.facade !== `validated/facades/${domain}.mjs`)
        throw new RangeError("candidate manifest identity or publication targets are invalid");
    if (!runtimeBytes.toString("utf8").includes(`/** ${contractId} */`)
        || !runtimeBytes.toString("utf8").includes(`function ${exportName}`))
        throw new RangeError("candidate runtime does not implement its manifest identity");
    const manifestTarget = `validated/${domain}/${manifest.capability}/${contractId}/capability.json`;
    if (input.manifest.target !== manifestTarget)
        throw new RangeError("candidate manifest target is not canonical");
    const registryPath
    = join(root, "Documentation", "APPROVED_FUNCTIONS.md"), catalogPath = join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"),
    allowlistPath = join(root, "production-modules.json"), facadeTarget = `validated/facades/${domain}.mjs`, facadePath = join(root, facadeTarget);
    const registryPrior = await readFile(registryPath, "utf8"), facadePrior = await optionalBytes(facadePath),
    catalog = JSON.parse(await readFile(catalogPath, "utf8")), allowlist = JSON.parse(await readFile(allowlistPath, "utf8"));
    const registryRow = `| ${contractId} | \`${exportName}\` | APPROVED | `
        + `Generated from independently reviewed ${state.request.requestId}. |`, registryOwnsIdentity = registryPrior.includes(registryRow), registryHasIdentity = registryPrior.includes(`| ${contractId} |`), existingRecords = Object.values(catalog.workflows ?? {}).flat()
        .filter(record => record.id === contractId || record.name === exportName);
    if (registryHasIdentity !== registryOwnsIdentity || existingRecords.length > 1 || existingRecords.length === 1
        && (existingRecords[0].id !== contractId || existingRecords[0].name !== exportName
            || existingRecords[0].source !== manifest.source || existingRecords[0].version !== version))
        throw new RangeError("capability identity already exists in production");
    const republishing = registryOwnsIdentity
        && existingRecords.length === 1, registryBytes = Buffer.from(republishing ? registryPrior : `${registryPrior.trimEnd()}\n${registryRow}\n`);
    const exportLine = `export { ${exportName} } from \"../../${input.runtime.target}\";`;
    const facadeText = facadePrior === null ? `${exportLine}\n` : facadePrior.toString("utf8").includes(exportLine)
        ? facadePrior.toString("utf8") : `${facadePrior.toString("utf8").trimEnd()}\n${exportLine}\n`;
    const facadeBytes = Buffer.from(facadeText);
    const catalogRecord = { id: contractId, name: exportName, capability: manifest.capability,
        source: manifest.source, classification: "explicit", version, boundary: manifest.boundary,
        facade: manifest.facade, dependencies: manifest.dependencies,
        evidenceSchema: "axiom.validated-capability-evidence/v2" };
    if (republishing)
        catalog.workflows[domain] = catalog.workflows[domain].filter(record => record.id !== contractId);
    catalog.workflows[domain].push(catalogRecord);
    catalog.workflows[domain].sort((left, right) => left.capability.localeCompare(right.capability)
        || left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
    if (!republishing)
        catalog.explicitManifestCount = (catalog.explicitManifestCount ?? 0) + 1;
    catalog.counts = Object.fromEntries(Object.entries(catalog.workflows).map(([key, values]) => [key, values.length]));
    const catalogBytes = Buffer.from(`${JSON.stringify(catalog, null, 2)}\n`), imports = {};
    for (const record of Object.values(catalog.workflows).flat().filter(record => record.classification === "explicit")
        .sort((left, right) => left.id.localeCompare(right.id)))
        imports[record.id] = { exportName: record.name, version: record.version, facade: record.facade };
    const importMapBytes = Buffer.from(`${JSON.stringify({ format: "AXCAPIMPORT1", imports }, null, 2)}\n`);
    if (!Array.isArray(allowlist.modules) || !Array.isArray(allowlist.tested_foundations_not_in_production))
        throw new RangeError("production allowlist is invalid");
    allowlist.modules = [...new Set([...allowlist.modules, input.runtime.target])].sort();
    const allowlistBytes = Buffer.from(`${JSON.stringify(allowlist, null, 2)}\n`), publicationDirectory = join(candidate, "publication"), stagingDirectory = join(candidate, `.publication-${state.request.requestId}.staging`);
    await mkdir(stagingDirectory);
    const outputs = [
        ["runtime", "runtime.ts", input.runtime.target, runtimeBytes],
        ["test", "test.mjs", input.test.target, testBytes],
        ["manifest", "manifest.json", input.manifest.target, manifestBytes],
        ["facade", `${domain}.mjs`, facadeTarget, facadeBytes],
        ["registry", "registry.md", "Documentation/APPROVED_FUNCTIONS.md", registryBytes],
        ["catalog", "catalog.json", "Documentation/VALIDATED_FUNCTION_CATALOG.json", catalogBytes],
        ["import-map", "import-map.json", "validated/import-map.json", importMapBytes],
        ["allowlist", "allowlist.json", "production-modules.json", allowlistBytes]
    ];
    let directoryPublished = false;
    try {
        const files = [];
        for (const [kind, name, target, bytes] of outputs) {
            await writeFile(join(stagingDirectory, name), bytes, { flag: "wx" });
            files.push(publicationRecord(kind, `publication/${name}`, target, bytes));
        }
        const publication = Object.freeze({ format: "AXCAPPUB1", requestId: state.request.requestId,
            contractId, exportName, version, domain, files: Object.freeze(files) });
        const publicationText = `${JSON.stringify(publication, null, 2)}\n`;
        await rename(stagingDirectory, publicationDirectory);
        directoryPublished = true;
        await writeFile(join(candidate, "publication.json"), publicationText, { encoding: "utf8", flag: "wx" });
        return Object.freeze({ format: "AXCAPPREP1", requestId: state.request.requestId, contractId, exportName, version,
            publicationHash: createHash("sha256").update(publicationText).digest("hex"), files: publication.files });
    }
    catch (error) {
        await rm(directoryPublished ? publicationDirectory : stagingDirectory, { recursive: true, force: true });
        throw error;
    }
}
async function publishApprovedCapabilityUnlocked(workspace, requestIdValue) {
    if (typeof workspace !== "string" || !isAbsolute(workspace))
        throw new TypeError("capability publication workspace must be absolute");
    const root = resolve(workspace), state = await readCapabilityRequestState(root, requestIdValue);
    if (state.request.status !== "approved")
        throw new RangeError("only an approved capability can be published");
    const evidence = await verifyCapabilityCandidateEvidence(root, state.request.requestId);
    const candidate = join(root, "experiments", "candidates", state.request.requestId);
    const publicationPath = join(candidate, "publication.json"), publicationBytes = await readFile(publicationPath);
    const publicationHash = createHash("sha256").update(publicationBytes).digest("hex");
    if (!evidence.artifacts.some(artifact => artifact.kind === "publication"
        && artifact.path === "publication.json" && artifact.sha256 === publicationHash))
        throw new RangeError("approved evidence does not match the publication plan");
    const publication = JSON.parse(publicationBytes.toString("utf8"));
    canonicalObject(publication, ["format", "requestId", "contractId", "exportName", "version", "domain", "files"], "publication plan");
    if (publication.format !== "AXCAPPUB1" || publication.requestId !== state.request.requestId
        || publication.contractId !== evidence.contractId || publication.exportName !== evidence.exportName
        || publication.version !== evidence.version || publication.domain !== state.request.domain || !Array.isArray(publication.files)
        || publication.files.length < REQUIRED_KINDS.size || publication.files.length > 256)
        throw new RangeError("publication plan identity is invalid");
    const files = [], targets = new Set(), kinds = new Set();
    let byteLength = 0;
    for (const [index, record] of publication.files.entries()) {
        canonicalObject(record, ["kind", "source", "target", "sha256"], `publication file ${index}`);
        if (typeof record.kind !== "string" || !/^[a-f0-9]{64}$/u.test(record.sha256))
            throw new RangeError(`publication file ${index} metadata is invalid`);
        const source = contained(candidate, record.source, `publication file ${index} source`);
        const target = contained(root, record.target, `publication file ${index} target`);
        if (!source.normalized.startsWith("publication/")
            || !targetAllowed(record.kind, target.normalized, publication.domain, publication.contractId)
            || targets.has(target.normalized))
            throw new RangeError(`publication file ${index} authority or target is invalid`);
        const bytes = await readFile(source.path), digest = createHash("sha256").update(bytes).digest("hex");
        if (digest !== record.sha256)
            throw new RangeError(`publication source is stale: ${source.normalized}`);
        byteLength += bytes.byteLength;
        if (byteLength > 67108864)
            throw new RangeError("publication exceeds the 64 MiB transaction limit");
        targets.add(target.normalized);
        kinds.add(record.kind);
        files.push(Object.freeze({ kind: record.kind, source: source.normalized, target: target.normalized,
            targetPath: target.path, sha256: digest, bytes }));
    }
    for (const kind of REQUIRED_KINDS)
        if (!kinds.has(kind))
            throw new RangeError(`publication is missing required ${kind} output`);
    const byKind = kind => files.find(file => file.kind === kind);
    const manifest = JSON.parse(byKind("manifest").bytes.toString("utf8"));
    if (manifest.contractId !== publication.contractId || manifest.exportName !== publication.exportName
        || manifest.version !== publication.version || manifest.workflow !== publication.domain || manifest.status !== "approved")
        throw new RangeError("publication capability manifest does not match approval");
    const registry = byKind("registry").bytes.toString("utf8");
    if (!registry.includes(`| ${publication.contractId} | \`${publication.exportName}\` | APPROVED |`))
        throw new RangeError("publication registry does not contain the approved identity");
    const catalog = JSON.parse(byKind("catalog").bytes.toString("utf8"));
    const catalogRecord = Object.values(catalog.workflows ?? {}).flat().find(record => record.id === publication.contractId);
    if (catalogRecord?.name !== publication.exportName || catalogRecord?.classification !== "explicit")
        throw new RangeError("publication catalog does not contain the explicit capability");
    const importMap = JSON.parse(byKind("import-map").bytes.toString("utf8"));
    if (importMap.format !== "AXCAPIMPORT1" || importMap.imports?.[publication.contractId]?.exportName !== publication.exportName
        || importMap.imports[publication.contractId].version !== publication.version
        || importMap.imports[publication.contractId].facade !== `validated/facades/${publication.domain}.mjs`)
        throw new RangeError("publication import map does not contain the approved identity");
    const allowlist = JSON.parse(byKind("allowlist").bytes.toString("utf8")), runtimeTarget = byKind("runtime").target;
    if (![...(allowlist.modules ?? []), ...(allowlist.tested_foundations_not_in_production ?? [])].includes(runtimeTarget))
        throw new RangeError("publication allowlist does not classify the runtime module");
    if (!byKind("facade").bytes.toString("utf8").includes(publication.exportName))
        throw new RangeError("publication facade does not export the approved function");
    const approval = JSON.parse(await readFile(join(candidate, "evidence", "approval.json"), "utf8")), manifestFile = byKind("manifest"),
    runtimeFile = byKind("runtime"), testFile = byKind("test"), benchmarkArtifact = evidence.artifacts.find(artifact => artifact.kind === "benchmark"),
    hotPath = state.initialRequest.performance.hotPath, benchmarkHash = benchmarkArtifact?.sha256 ?? null, transitionHash = createHash("sha256")
        .update(JSON
        .stringify(state.transitions.at(-1))).digest("hex"), evidenceTarget = manifestFile.target.replace(/capability\.json$/u, "evidence.json"),
        candidatePrefix = `experiments/candidates/${state.request.requestId}/`, evidenceDocument = approval.format === "AXCAPEVID2" ? {
        schema: "axiom.validated-capability-evidence/v2", contractId: publication.contractId,
        exportName: publication.exportName, version: publication.version,
        capabilityManifest: { path: manifestFile.target, sha256: manifestFile.sha256 },
        artifacts: [{ kind: "implementation", path: runtimeFile.target, sha256: runtimeFile.sha256 },
            { kind: "test", path: testFile.target, sha256: testFile.sha256 }],
        gates: evidence.gateReceipts.map(value => ({ gate: value.gate, status: evidence.gates[value.gate],
            receipt: { path: `${candidatePrefix}${value.path}`, sha256: value.sha256 } })),
        benchmark: { classification: evidence.benchmark.classification,
            receipt: evidence.benchmarkReceipt === null ? null : { path: `${candidatePrefix}${evidence.benchmarkReceipt.path}`,
                sha256: evidence.benchmarkReceipt.sha256 } },
        review: { kind: "candidate-approval", requestId: state.request.requestId, policyVersion: "AXCAP-POLICY-2",
            bundleHash: evidence.review.bundleHash, receipt: { path: `${candidatePrefix}${evidence.review.path}`,
                sha256: evidence.review.sha256 } }
    } : {
        schema: "axiom.validated-capability-evidence/v1", contractId: publication.contractId,
        exportName: publication.exportName, version: publication.version,
        capabilityManifest: { path: manifestFile.target, sha256: manifestFile.sha256 },
        artifacts: [{ kind: "implementation", path: runtimeFile.target, sha256: runtimeFile.sha256 },
            { kind: "test", path: testFile.target, sha256: testFile.sha256 }], gates: approval.gates,
        benchmark: { classification: hotPath ? "hot" : "not-sensitive", baselineHash: hotPath ? benchmarkHash : null,
            resultHash: hotPath ? benchmarkHash : null, regressionPercent: approval.benchmark.regressionPercent,
            tolerancePercent: approval.benchmark.tolerancePercent }, provenance: { kind: "candidate-approval",
            requestId: state.request.requestId, policyVersion: state.transitions.at(-1).policyVersion,
            approvalReceiptHash: transitionHash }
    }, evidenceBytes = Buffer.from(`${JSON.stringify(evidenceDocument, null, 2)}\n`);
    if (hotPath && benchmarkHash === null)
        throw new RangeError("published hot capability lacks benchmark artifact evidence");
    files.push(Object.freeze({ kind: "evidence", source: "generated/evidence.json", target: evidenceTarget,
        targetPath: join(root, evidenceTarget), sha256: createHash("sha256").update(evidenceBytes).digest("hex"), bytes: evidenceBytes }));
    const plans = [];
    for (const file of files) {
        const prior = await optionalBytes(file.targetPath);
        plans.push(Object.freeze({ prior, priorSha256: prior === null ? null : createHash("sha256").update(prior).digest("hex") }));
    }
    const journal = Object.freeze({ format: "AXCAPPUBLISHJOURNAL1", requestId: state.request.requestId,
        files: Object.freeze(files.map((file, index) => Object.freeze({ target: file.target, nextSha256: file.sha256,
            priorSha256: plans[index].priorSha256 }))) });
    await writeFile(join(root,
    ".axiom", "locks", "capability-publication.lock", "transaction.json"), `${JSON.stringify(journal, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    const transaction = [];
    try {
        for (const [index, file] of files.entries()) {
            await mkdir(dirname(file.targetPath), { recursive: true });
            const temporary = `${file.targetPath}.axiom-${state.request.requestId}-${index}.tmp`;
            const backup = `${file.targetPath}.axiom-${state.request.requestId}-${index}.bak`;
            await writeFile(temporary, file.bytes, { flag: "wx" });
            const prior = plans[index].prior;
            if (prior !== null)
                await rename(file.targetPath, backup);
            try {
                await rename(temporary, file.targetPath);
            }
            catch (error) {
                if (prior !== null)
                    await rename(backup, file.targetPath);
                throw error;
            }
            transaction.push({ target: file.targetPath, backup: prior === null ? null : backup, sha256: file.sha256 });
        }
        const approved = new Map();
        for (const match of registry.matchAll(/\|\s*(AX-(?:[A-Z]+-)+\d+)\s*\|\s*`(\w+)`\s*\|\s*APPROVED\s*\|/gu))
            approved.set(match[1], match[2]);
        const loaded = await loadValidatedCapabilityManifests(root, approved);
        if (!loaded.some(record => record.contractId === publication.contractId))
            throw new RangeError("published explicit capability cannot be reloaded");
        await loadValidatedCapabilityEvidence(root, loaded);
        const receipt = Object.freeze({
            format: "AXCAPPUBLISH1", requestId: state.request.requestId, contractId: publication.contractId,
            version: publication.version, publicationHash, artifactHash: evidence.artifactHash,
            files: Object.freeze(files.map(file => Object.freeze({ target: file.target, sha256: file.sha256 })))
        });
        await writeFile(join(root, "capability-requests",
        state.request.requestId, "publication-receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        for (const entry of transaction)
            if (entry.backup !== null)
                await rm(entry.backup, { force: true });
        return receipt;
    }
    catch (error) {
        for (const entry of [...transaction].reverse()) {
            await rm(entry.target, { force: true });
            if (entry.backup !== null)
                await rename(entry.backup, entry.target);
        }
        for (const [index, file] of files.entries())
            await rm(`${file.targetPath}.axiom-${state.request.requestId}-${index}.tmp`, { force: true });
        throw error;
    }
}
/** AX-TOOL-CAP-010 */
export async function publishApprovedCapability(workspace, requestIdValue) {
    if (typeof workspace !== "string" || !isAbsolute(workspace))
        throw new TypeError("capability publication workspace must be absolute");
    const root = resolve(workspace), lockParent = join(root, ".axiom", "locks"), lockPath = join(lockParent, "capability-publication.lock");
    await mkdir(lockParent, { recursive: true });
    try {
        await mkdir(lockPath);
    }
    catch (error) {
        if (error?.code === "EEXIST")
            throw new RangeError("another capability publication is active");
        throw error;
    }
    try {
        await writeFile(join(lockPath, "owner.json"), `${JSON.stringify({
            format: "AXCAPPUBLISHLOCK1", requestId: requestIdValue, startedAt: new Date().toISOString()
        }, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        return await publishApprovedCapabilityUnlocked(root, requestIdValue);
    }
    finally {
        await rm(lockPath, { recursive: true, force: true });
    }
}
/** AX-TOOL-CAP-018 */
export async function recoverCapabilityPublication(workspace, requestIdValue) {
    if (typeof workspace !== "string" || !isAbsolute(workspace))
        throw new TypeError("capability publication recovery workspace must be absolute");
    const root = resolve(workspace), lockPath = join(root, ".axiom", "locks", "capability-publication.lock"), owner = JSON
        .parse(await readFile(join(lockPath, "owner.json"), "utf8")), journal = JSON.parse(await readFile(join(lockPath, "transaction.json"), "utf8"));
    canonicalObject(owner, ["format", "requestId", "startedAt"], "capability publication lock owner");
    canonicalObject(journal, ["format", "requestId", "files"], "capability publication recovery journal");
    if (owner.format !== "AXCAPPUBLISHLOCK1" || journal.format !== "AXCAPPUBLISHJOURNAL1"
        || owner.requestId !== requestIdValue || journal.requestId !== requestIdValue
        || !Array.isArray(journal.files) || journal.files.length < REQUIRED_KINDS.size + 1 || journal.files.length > 256)
        throw new RangeError("capability publication recovery authority is invalid");
    const records = [];
    for (const [index, record] of journal.files.entries()) {
        canonicalObject(record, ["target", "nextSha256", "priorSha256"], `capability recovery file ${index}`);
        const target = contained(root, record.target, `capability recovery file ${index} target`);
        if (!/^[a-f0-9]{64}$/u.test(record.nextSha256)
            || record.priorSha256 !== null && !/^[a-f0-9]{64}$/u.test(record.priorSha256))
            throw new RangeError(`capability recovery file ${index} hashes are invalid`);
        records.push(Object.freeze({ ...record, targetPath: target.path }));
    }
    const receiptPath = join(root,
    "capability-requests", requestIdValue, "publication-receipt.json"), receipt = await optionalBytes(receiptPath), targetHash = async (path) => {
        const bytes = await optionalBytes(path);
        return bytes === null ? null : createHash("sha256").update(bytes).digest("hex");
    }, complete = receipt !== null && (await Promise.all(records.map(record => targetHash(record.targetPath))))
        .every((hash, index) => hash === records[index].nextSha256);
    if (complete) {
        for (const [index, record] of records.entries()) {
            await rm(`${record.targetPath}.axiom-${requestIdValue}-${index}.tmp`, { force: true });
            await rm(`${record.targetPath}.axiom-${requestIdValue}-${index}.bak`, { force: true });
        }
        await rm(lockPath, { recursive: true, force: true });
        return Object.freeze({ format: "AXCAPPUBLISHRECOVERY1", requestId: requestIdValue, outcome: "completed",
            fileCount: records.length });
    }
    for (const [index, record] of [...records.entries()].reverse()) {
        const temporary = `${record.targetPath}.axiom-${requestIdValue}-${index}.tmp`, backup = `${record.targetPath}.axiom-${requestIdValue}-${index}.bak`, backupBytes = await optionalBytes(backup), currentHash = await targetHash(record.targetPath);
        await rm(temporary, { force: true });
        if (backupBytes !== null) {
            if (createHash("sha256").update(backupBytes).digest("hex") !== record.priorSha256)
                throw new RangeError(`capability publication recovery backup ${index} is stale`);
            await rm(record.targetPath, { force: true });
            await rename(backup, record.targetPath);
        }
        else if (record.priorSha256 === null && currentHash === record.nextSha256)
            await rm(record.targetPath, { force: true });
        else if (currentHash !== null && currentHash !== record.priorSha256)
            throw new RangeError(`capability publication recovery target ${index} has foreign changes`);
    }
    await rm(lockPath, { recursive: true, force: true });
    return Object.freeze({ format: "AXCAPPUBLISHRECOVERY1", requestId: requestIdValue, outcome: "rolled-back",
        fileCount: records.length });
}
/** AX-TOOL-CAP-029 */
export async function createProjectCapabilityAdoptionAuthorization(workspace, requestIdValue, projectId) {
    if (typeof workspace !== "string" || !isAbsolute(workspace)
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(projectId))
        throw new TypeError("portable Project capability authorization inputs are invalid");
    const root = resolve(workspace), state = await readCapabilityRequestState(root, requestIdValue);
    if (state.request.status !== "approved" && state.request.status !== "adopted")
        throw new RangeError("only approved published capability evidence can be authorized for a Project");
    const publication = JSON.parse(await readFile(join(root, "capability-requests", state.request.requestId, "publication-receipt.json"), "utf8"));
    if (publication.format !== "AXCAPPUBLISH1" || publication.requestId !== state.request.requestId
        || !Array.isArray(publication.files) || publication.files.length < REQUIRED_KINDS.size + 1)
        throw new RangeError("capability publication receipt is invalid or incomplete");
    const files = [];
    for (const [index, file] of publication.files.entries()) {
        canonicalObject(file, ["target", "sha256"], `Project authorization file ${index}`);
        const target = contained(root, file.target, `Project authorization file ${index} target`);
        if (!/^[a-f0-9]{64}$/u.test(file.sha256)
            || createHash("sha256").update(await readFile(target.path)).digest("hex") !== file.sha256)
            throw new RangeError(`published capability file is stale: ${file.target}`);
        files.push(Object.freeze({ target: file.target, sha256: file.sha256 }));
    }
    const evidence = files.find(file => file.target.endsWith("/evidence.json"));
    if (evidence === undefined)
        throw new RangeError("published capability production evidence is missing");
    const externalLockHash = createHash("sha256").update(`${JSON.stringify({ format: "AXPROJECTCAPLOCKPROOF1", projectId,
        requestId: state.request.requestId, contractId: publication.contractId, version: publication.version,
        publicationHash: publication.publicationHash, artifactHash: publication.artifactHash,
        evidenceHash: evidence.sha256, files })}\n`).digest("hex");
    return Object.freeze({ format: "AXPROJECTCAPADOPT1", projectId, requestId: state.request.requestId,
        contractId: publication.contractId, version: publication.version, publicationHash: publication.publicationHash,
        artifactHash: publication.artifactHash, evidenceHash: evidence.sha256, externalLockHash });
}
/** AX-TOOL-CAP-011 */
export async function adoptPublishedCapability(workspace, requestIdValue, projectPathValue, actorValue, timestamp) {
    if (typeof workspace !== "string" || !isAbsolute(workspace) || typeof actorValue !== "string" || actorValue.length < 1)
        throw new TypeError("capability adoption inputs are invalid");
    const root = resolve(workspace), project = contained(root, projectPathValue, "project path");
    if (!/^games\/[a-z0-9][a-z0-9-]{0,63}$/u.test(project.normalized))
        throw new RangeError("capability adoption project must be games/<stable-slug>");
    const state = await readCapabilityRequestState(root, requestIdValue);
    if (state.request.status !== "approved")
        throw new RangeError("only an approved published capability can be adopted");
    const requestDirectory = join(root, "capability-requests", state.request.requestId);
    const publication = JSON.parse(await readFile(join(requestDirectory, "publication-receipt.json"), "utf8"));
    if (publication.format !== "AXCAPPUBLISH1" || publication.requestId !== state.request.requestId
        || !Array.isArray(publication.files) || publication.files.length < REQUIRED_KINDS.size)
        throw new RangeError("capability publication receipt is invalid");
    for (const [index, file] of publication.files.entries()) {
        canonicalObject(file, ["target", "sha256"], `published file ${index}`);
        const target = contained(root, file.target, `published file ${index} target`);
        if (!/^[a-f0-9]{64}$/u.test(file.sha256)
            || createHash("sha256").update(await readFile(target.path)).digest("hex") !== file.sha256)
            throw new RangeError(`published capability file is stale: ${file.target}`);
    }
    const lockPath = join(project.path, "axiom.capabilities.lock.json"), prior = await optionalBytes(lockPath);
    let lock = { format: "AXCAPLOCK1", axiomApiVersion: "AXIOM_API_1", capabilities: [] };
    if (prior !== null) {
        lock = JSON.parse(prior.toString("utf8"));
        canonicalObject(lock, ["format", "axiomApiVersion", "capabilities"], "project capability lock");
        if (lock.format !== "AXCAPLOCK1" || !Array.isArray(lock.capabilities))
            throw new RangeError("project capability lock is invalid");
    }
    const entry = Object.freeze({
        contractId: publication.contractId, version: publication.version, publicationHash: publication.publicationHash,
        artifactHash: publication.artifactHash,
        files: Object.freeze(publication.files.map(file => Object.freeze({ target: file.target, sha256: file.sha256 })))
    });
    const existing = lock.capabilities.find(value => value.contractId === entry.contractId);
    if (existing !== undefined && JSON.stringify(existing) !== JSON.stringify(entry))
        throw new RangeError(`project already pins a different ${entry.contractId} version or hash`);
    const capabilities = [...lock.capabilities.filter(value => value.contractId !== entry.contractId), entry]
        .sort((left, right) => left.contractId.localeCompare(right.contractId, "en"));
    const nextLock = Object.freeze({ format: "AXCAPLOCK1", axiomApiVersion: lock.axiomApiVersion,
        capabilities: Object.freeze(capabilities) });
    const lockText = `${JSON.stringify(nextLock, null, 2)}\n`, lockHash = createHash("sha256").update(lockText).digest("hex");
    const projectKey = createHash("sha256").update(project.normalized).digest("hex").slice(0, 16);
    const adoptionPath = join(requestDirectory, `adoption-${projectKey}.json`);
    const adoptionReceipt = Object.freeze({
        format: "AXCAPADOPT1", requestId: state.request.requestId, projectPath: project.normalized, contractId: entry.contractId,
        version: entry.version, publicationHash: entry.publicationHash, lockHash, actor: actorValue, timestamp
    });
    await mkdir(project.path, { recursive: true });
    const temporary = `${lockPath}.axiom-${state.request.requestId}.tmp`, backup = `${lockPath}.axiom-${state.request.requestId}.bak`;
    let lockPublished = false, receiptPublished = false;
    try {
        await writeFile(temporary, lockText, { encoding: "utf8", flag: "wx" });
        if (prior !== null)
            await rename(lockPath, backup);
        try {
            await rename(temporary, lockPath);
        }
        catch (error) {
            if (prior !== null)
                await rename(backup, lockPath);
            throw error;
        }
        lockPublished = true;
        await writeFile(adoptionPath, `${JSON.stringify(adoptionReceipt, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        receiptPublished = true;
        await publishCapabilityTransition(root, state.request.requestId, {
            sequence: state.transitions.length + 1, to: "adopted", actor: actorValue, timestamp,
            rationale: `Exact approved capability adopted by ${project.normalized}.`, artifactHash: entry.artifactHash,
            evidenceHashes: publication.files.map(file => file.sha256).sort(), policyVersion: "AXCAP-POLICY-1"
        });
        if (prior !== null)
            await rm(backup, { force: true });
        return adoptionReceipt;
    }
    catch (error) {
        if (receiptPublished)
            await rm(adoptionPath, { force: true });
        if (lockPublished) {
            await rm(lockPath, { force: true });
            if (prior !== null)
                await rename(backup, lockPath);
        }
        await rm(temporary, { force: true });
        throw error;
    }
}
/** AX-TOOL-CAP-016 */
export function validateCapabilityProjectLockV2(value) {
    const owned = JSON.parse(JSON.stringify(value));
    canonicalObject(owned, ["format", "projectId", "revision", "axiomApiVersion", "capabilities"], "project capability lock v2");
    if (owned.format !== "AXCAPLOCK2" || !/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(owned.projectId)
        || !Number.isSafeInteger(owned.revision) || owned.revision < 0 || owned.axiomApiVersion !== "AXIOM_API_1"
        || !Array.isArray(owned.capabilities) || owned.capabilities.length > 4096)
        throw new RangeError("project capability lock v2 values are invalid");
    const capabilities = [], ids = new Set();
    for (const [index, entry] of owned.capabilities.entries()) {
        canonicalObject(entry,
        ["contractId", "version", "publicationHash", "artifactHash", "evidenceHash", "files"], `project capability lock v2 entry ${index}`);
        if (!/^AX-(?:[A-Z]+-)+\d+$/u.test(entry.contractId) || !/^\d+\.\d+\.\d+$/u.test(entry.version) || ids.has(entry.contractId)
            || ![entry.publicationHash, entry.artifactHash, entry.evidenceHash].every(hash => /^[a-f0-9]{64}$/u.test(hash))
            || !Array.isArray(entry.files) || entry.files.length < 1 || entry.files.length > 256)
            throw new RangeError(`project capability lock v2 entry ${index} identity is invalid`);
        ids.add(entry.contractId);
        const files = [], targets = new Set();
        for (const [fileIndex, file] of entry.files.entries()) {
            canonicalObject(file, ["target", "sha256"], `project capability lock v2 entry ${index} file ${fileIndex}`);
            if (typeof file.target !== "string" || file.target.length < 1 || file.target.length > 512 || targets.has(file.target)
                || !/^[a-f0-9]{64}$/u.test(file.sha256))
                throw new RangeError(`project capability lock v2 entry ${index} file ${fileIndex} is invalid`);
            targets.add(file.target);
            files.push(Object.freeze({ target: file.target, sha256: file.sha256 }));
        }
        capabilities.push(Object.freeze({ contractId: entry.contractId, version: entry.version,
            publicationHash: entry.publicationHash, artifactHash: entry.artifactHash, evidenceHash: entry.evidenceHash,
            files: Object.freeze(files.sort((left, right) => left.target.localeCompare(right.target, "en"))) }));
    }
    capabilities.sort((left, right) => left.contractId.localeCompare(right.contractId, "en"));
    return Object.freeze({ format: "AXCAPLOCK2", projectId: owned.projectId, revision: owned.revision,
        axiomApiVersion: "AXIOM_API_1", capabilities: Object.freeze(capabilities) });
}
/** AX-TOOL-CAP-017 */
export async function adoptPublishedCapabilityV2(workspace, requestIdValue, projectPathValue, projectId, expectedRevision, actorValue, timestamp) {
    if (typeof workspace !== "string" || !isAbsolute(workspace) || typeof actorValue !== "string" || actorValue.length < 1
        || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
        throw new TypeError("capability v2 adoption inputs are invalid");
    const root = resolve(workspace), project = contained(root, projectPathValue, "project path");
    if (!/^games\/[a-z0-9][a-z0-9-]{0,63}$/u.test(project.normalized))
        throw new RangeError("capability v2 adoption project must be games/<stable-slug>");
    const state = await readCapabilityRequestState(root, requestIdValue);
    if (state.request.status !== "approved" && state.request.status !== "adopted")
        throw new RangeError("only an approved published capability can be adopted");
    const requestDirectory = join(root, "capability-requests",
    state.request.requestId), publication = JSON.parse(await readFile(join(requestDirectory, "publication-receipt.json"), "utf8"));
    if (publication.format !== "AXCAPPUBLISH1" || publication.requestId !== state.request.requestId
        || !Array.isArray(publication.files) || publication.files.length < REQUIRED_KINDS.size + 1)
        throw new RangeError("capability publication receipt is invalid or lacks production evidence");
    for (const [index, file] of publication.files.entries()) {
        canonicalObject(file, ["target", "sha256"], `published file ${index}`);
        const target = contained(root, file.target, `published file ${index} target`);
        if (!/^[a-f0-9]{64}$/u.test(file.sha256)
            || createHash("sha256").update(await readFile(target.path)).digest("hex") !== file.sha256)
            throw new RangeError(`published capability file is stale: ${file.target}`);
    }
    const evidenceFile = publication.files.find(file => file.target.endsWith("/evidence.json"));
    if (evidenceFile === undefined)
        throw new RangeError("published capability evidence is missing");
    const lockPath = join(project.path, "axiom.capabilities.lock.v2.json"), prior = await optionalBytes(lockPath);
    let lock = validateCapabilityProjectLockV2({ format: "AXCAPLOCK2", projectId, revision: 0,
        axiomApiVersion: "AXIOM_API_1", capabilities: [] });
    if (prior !== null)
        lock = validateCapabilityProjectLockV2(JSON.parse(prior.toString("utf8")));
    if (lock.projectId !== projectId || lock.revision !== expectedRevision)
        throw new RangeError("project capability lock v2 identity or revision is stale");
    const entry = Object.freeze({ contractId: publication.contractId, version: publication.version,
        publicationHash: publication.publicationHash, artifactHash: publication.artifactHash,
        evidenceHash: evidenceFile.sha256,
        files: Object.freeze(publication.files.map(file => Object.freeze({ target: file.target, sha256: file.sha256 }))) });
    const existing = lock.capabilities.find(value => value.contractId === entry.contractId);
    if (existing !== undefined && JSON.stringify(existing) !== JSON.stringify(validateCapabilityProjectLockV2({ ...lock,
        capabilities: [entry] }).capabilities[0]))
        throw new RangeError(`project already pins a different ${entry.contractId} version or hash`);
    const next = validateCapabilityProjectLockV2({ ...lock, revision: lock.revision + (existing === undefined ? 1 : 0),
        capabilities: existing === undefined ? [...lock.capabilities, entry] : lock.capabilities }), lockText = `${JSON.stringify(next, null, 2)}\n`, lockHash = createHash("sha256").update(lockText).digest("hex"), projectKey = createHash("sha256").update(`${project.normalized}\0${projectId}`).digest("hex").slice(0, 24), adoptionPath = join(requestDirectory, `adoption-v2-${projectKey}.json`), receipt = Object.freeze({
        format: "AXCAPADOPTV2", requestId: state.request.requestId, projectPath: project.normalized, projectId,
        contractId: entry.contractId, version: entry.version, publicationHash: entry.publicationHash,
        evidenceHash: entry.evidenceHash, priorRevision: lock.revision, resultRevision: next.revision,
        lockHash, actor: actorValue, timestamp
    });
    const existingReceipt = await optionalBytes(adoptionPath);
    if (existingReceipt !== null) {
        const stored = JSON.parse(existingReceipt.toString("utf8"));
        if (stored.format === "AXCAPADOPTV2" && stored.requestId === receipt.requestId && stored.projectPath === receipt.projectPath
            && stored.projectId === receipt.projectId && stored.contractId === receipt.contractId && stored.version === receipt.version
            && stored.publicationHash === receipt.publicationHash && stored.evidenceHash === receipt.evidenceHash
            && stored.resultRevision === lock.revision && stored.lockHash === lockHash)
            return Object.freeze(stored);
        throw new RangeError("project capability v2 adoption receipt already exists with different evidence");
    }
    await mkdir(project.path, { recursive: true });
    const temporary = `${lockPath}.axiom-${state.request.requestId}.tmp`, backup = `${lockPath}.axiom-${state.request.requestId}.bak`;
    let lockPublished = false, receiptPublished = false;
    try {
        await writeFile(temporary, lockText, { encoding: "utf8", flag: "wx" });
        if (prior !== null)
            await rename(lockPath, backup);
        try {
            await rename(temporary, lockPath);
        }
        catch (error) {
            if (prior !== null)
                await rename(backup, lockPath);
            throw error;
        }
        lockPublished = true;
        await writeFile(adoptionPath, `${JSON.stringify(receipt, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        receiptPublished = true;
        if (state.request.status === "approved")
            await publishCapabilityTransition(root, state.request.requestId, {
                sequence: state.transitions.length + 1, to: "adopted", actor: actorValue, timestamp,
                rationale: `Exact approved capability adopted by ${project.normalized}.`, artifactHash: entry.artifactHash,
                evidenceHashes: publication.files.map(file => file.sha256).sort(), policyVersion: "AXCAP-POLICY-1"
            });
        if (prior !== null)
            await rm(backup, { force: true });
        return receipt;
    }
    catch (error) {
        if (receiptPublished)
            await rm(adoptionPath, { force: true });
        if (lockPublished) {
            await rm(lockPath, { force: true });
            if (prior !== null)
                await rename(backup, lockPath);
        }
        await rm(temporary, { force: true });
        throw error;
    }
}
