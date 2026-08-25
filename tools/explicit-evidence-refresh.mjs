import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ID = /^AX-(?:[A-Z]+-)+\d+$/u, HASH = /^[a-f0-9]{64}$/u;
const hash = value => createHash("sha256").update(value).digest("hex");
const canonical = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
function exact(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new RangeError(`${label} fields are not canonical`);
}
function deepFreeze(value) {
    if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
        for (const child of Object.values(value)) deepFreeze(child);
        Object.freeze(value);
    }
    return value;
}

function pathIn(root, value, label) {
    if (typeof value !== "string" || value.length < 1 || value.length > 512 || isAbsolute(value)
        || value.includes("\\") || value.split("/").includes(".."))
        throw new RangeError(`${label} is invalid`);
    const path = resolve(root, value), relation = relative(root, path);
    if (relation === "" || relation === ".." || relation.startsWith(`..${sep}`) || isAbsolute(relation))
        throw new RangeError(`${label} escapes its root`);
    return path;
}

function semanticBytes(path, bytes) {
    const text = bytes.toString("utf8");
    if (/\.(?:ts|mts|cts|js|mjs|cjs)$/u.test(path)) {
        const kind = /\.[cm]?ts$/u.test(path) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
        const source = ts.createSourceFile(path, text, ts.ScriptTarget.ESNext, true, kind);
        if (source.parseDiagnostics.length > 0)
            throw new RangeError(`refresh artifact does not parse: ${path}`);
        return Buffer.from(ts.createPrinter({ removeComments: false }).printFile(source));
    }
    if (/\.json$/u.test(path))
        return canonical(JSON.parse(text));
    return Buffer.from(text.replaceAll("\r\n", "\n"));
}

function semanticIdentity(manifest) {
    const { evidence: _evidence, ...identity } = manifest;
    return identity;
}

function publicIdentity(path, bytes) {
    const source = ts.createSourceFile(path, bytes.toString("utf8"), ts.ScriptTarget.ESNext, true, ts.ScriptKind.TS), output = [];
    if (source.parseDiagnostics.length > 0) throw new RangeError(`revalidation source does not parse: ${path}`);
    for (const statement of source.statements) {
        if (!statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
        const name = statement.name?.getText(source) ?? null, kind = ts.SyntaxKind[statement.kind], declaration = ts.createPrinter({
            removeComments: false }).printNode(ts.EmitHint.Unspecified, statement, source);
        output.push({ kind, name, declaration });
    }
    const text = bytes.toString("utf8"), annotations = [...text.matchAll(/\/\*\*\s+(AX-(?:[A-Z]+-)+\d+)\s+\*\//gu)].map(match => match[1]).sort(),
    imports = source.statements.filter(ts.isImportDeclaration).map(statement => statement.moduleSpecifier.getText(source)).sort();
    return { apiModelSha256: hash(canonical(output)), annotations, imports,
        exports: output.map(value => `${value.kind}:${value.name ?? "anonymous"}`).sort() };
}

async function prepareExplicitEvidenceRevalidationCandidate(workspace, contractIds, auditValue) {
    const root = resolve(workspace), ids = [...contractIds].sort(), auditPath = pathIn(root, auditValue, "recovery audit"),
    auditBytes = await readFile(auditPath), audit = JSON.parse(auditBytes.toString("utf8")), auditKeys = ["format", "incidentId", "timestamp",
        "cause", "searchedFileCount", "gitAvailable", "searchManifest", "runnerReceipt", "assertionMap", "recovered", "irrecoverable",
        "audits", "decision", "eligibility"];
    if (canonical(audit).toString("utf8") !== auditBytes.toString("utf8") || Object.keys(audit).sort().join("|") !== auditKeys.sort().join("|")
        || audit.format !== "AXCAPEVIDRECOVERY1" || audit.decision !== "require-full-revalidation" || audit.eligibility !== "eligible"
        || audit.gitAvailable !== false
        || !Number.isSafeInteger(audit.searchedFileCount) || audit.searchedFileCount < 1 || !Array.isArray(audit.recovered)
        || !Array.isArray(audit.irrecoverable) || !Array.isArray(audit.audits) || audit.audits.length < 1)
        throw new RangeError("explicit evidence recovery audit is missing or invalid");
    const searchManifest = await boundAuditReference(root, audit.searchManifest, "recovery search manifest"),
    runnerReceipt = await boundAuditReference(root, audit.runnerReceipt, "recovery runner receipt"),
    assertionMap = await boundAuditReference(root, audit.assertionMap, "function assertion map");
    exact(searchManifest.value, ["format", "incidentId", "input", "roots", "exclusions", "inventory", "queries", "tool", "git",
        "execution"], "search manifest");
    exact(searchManifest.value.input, ["path", "bytes", "sha256"], "search input");
    exact(searchManifest.value.inventory, ["path", "sha256", "fileCount", "totalBytes"], "search inventory");
    exact(searchManifest.value.tool, ["name", "version", "path", "bytes", "sha256"], "search tool");
    exact(searchManifest.value.git, ["available", "attempts"], "search git authority");
    exact(searchManifest.value.execution, ["operationId", "argv", "cwd", "environment", "actor"], "search execution");
    exact(searchManifest.value.execution.environment, ["nodeVersion", "platform", "arch"], "search environment");
    exact(searchManifest.value.execution.actor, ["actorId", "role", "assurance", "session", "authentication"], "search actor");
    exact(runnerReceipt.value, ["format", "operationId", "incidentId", "input", "searchManifestSha256", "execution", "startedAt",
        "finishedAt", "tool", "mutationDetection", "exitCode", "stdout", "stderr", "result"], "search runner receipt");
    exact(runnerReceipt.value.mutationDetection, ["method", "checkedSearchFileCount", "inReadMutationCount"], "mutation detection");
    exact(runnerReceipt.value.result, ["searchedFileCount", "matchCount", "recoveredCount", "inventorySha256", "queriesSha256",
        "rootsSha256"], "search result");
    if (searchManifest.value.format !== "AXCAPEVIDSEARCH2" || runnerReceipt.value.format !== "AXCAPEVIDSEARCHRUN2"
        || runnerReceipt.value.searchManifestSha256 !== audit.searchManifest.sha256 || runnerReceipt.value.exitCode !== 0
        || searchManifest.value.git.available !== false || searchManifest.value.inventory.fileCount !== audit.searchedFileCount
        || runnerReceipt.value.result.searchedFileCount !== audit.searchedFileCount || !Array.isArray(searchManifest.value.roots)
        || searchManifest.value.roots.length < 1 || !Array.isArray(searchManifest.value.exclusions)
        || !Array.isArray(searchManifest.value.queries) || searchManifest.value.queries.length < 1
        || !Array.isArray(searchManifest.value.git.attempts) || searchManifest.value.git.attempts.length < 1
        || runnerReceipt.value.mutationDetection.method !== "single-open-handle-read-v1"
        || runnerReceipt.value.mutationDetection.checkedSearchFileCount !== audit.searchedFileCount
        || runnerReceipt.value.mutationDetection.inReadMutationCount !== 0
        || runnerReceipt.value.result.inventorySha256 !== searchManifest.value.inventory.sha256
        || runnerReceipt.value.result.queriesSha256 !== hash(canonical(searchManifest.value.queries))
        || runnerReceipt.value.result.rootsSha256 !== hash(canonical(searchManifest.value.roots))
        || JSON.stringify(runnerReceipt.value.input) !== JSON.stringify(searchManifest.value.input)
        || JSON.stringify(runnerReceipt.value.execution) !== JSON.stringify(searchManifest.value.execution)
        || runnerReceipt.value.operationId !== searchManifest.value.execution.operationId
        || searchManifest.value.execution.actor.assurance !== "unauthenticated"
        || searchManifest.value.execution.actor.authentication !== "none"
        || searchManifest.value.execution.actor.session !== "local-development"
        || searchManifest.value.execution.actor.role !== "recovery-auditor")
        throw new RangeError("recovery search authority is invalid");
    for (const exclusion of searchManifest.value.exclusions) {
        exact(exclusion, ["path", "reason", "inventory"], "search exclusion");
        exact(exclusion.inventory, ["path", "sha256", "fileCount", "totalBytes"], "excluded-tree inventory");
        if (typeof exclusion.reason !== "string" || exclusion.reason.length < 1 || !Number.isSafeInteger(exclusion.inventory.fileCount)
            || exclusion.inventory.fileCount < 0 || !Number.isSafeInteger(exclusion.inventory.totalBytes)
            || exclusion.inventory.totalBytes < 0) throw new RangeError("search exclusion authority is invalid");
    }
    const assertionMapKeys = ["format", "status", "capabilities", "moduleAssertions", "globalAssertions", "waivers", "review"];
    if (assertionMap.value.authority !== undefined) assertionMapKeys.push("authority", "gateDimensions");
    exact(assertionMap.value, assertionMapKeys, "function assertion map");
    if (assertionMap.value.format !== "AXCAPASSERTMAP1" || assertionMap.value.status !== "independently-reviewed"
        || !Array.isArray(assertionMap.value.capabilities) || !Array.isArray(assertionMap.value.moduleAssertions)
        || !Array.isArray(assertionMap.value.globalAssertions) || !Array.isArray(assertionMap.value.waivers))
        throw new RangeError("function-specific assertion authority is invalid");
    const assertionReview = await boundAuditReference(root, assertionMap.value.review, "assertion-map review");
    if (assertionMap.value.authority !== undefined) {
        exact(assertionMap.value.authority, ["template", "generator"], "assertion-map authority");
        for (const [name, reference] of Object.entries(assertionMap.value.authority)) {
            exact(reference, ["path", "sha256"], `assertion-map ${name} authority`);
            const bytes = await readFile(pathIn(root, reference.path, `assertion-map ${name} authority`));
            if (!HASH.test(reference.sha256) || hash(bytes) !== reference.sha256)
                throw new RangeError(`assertion-map ${name} authority is stale`);
        }
    }
    const { review: _assertionReview, ...assertionTemplate } = assertionMap.value;
    if (assertionReview.value.format !== "AXCAPASSERTREVIEW1" || assertionReview.value.decision !== "approved"
        || assertionReview.value.assertionMapTemplateSha256 !== hash(canonical(assertionTemplate)))
        throw new RangeError("assertion-map independent review is invalid");
    for (const auditEntry of audit.audits) {
        exact(auditEntry, ["actorId", "scope", "result"], "recovery audit actor");
        if (![auditEntry.actorId, auditEntry.scope, auditEntry.result].every(item => typeof item === "string" && item.length > 0 && item.length <= 512))
            throw new RangeError("recovery audit actor authority is invalid");
    }
    for (const [reference, label] of [[searchManifest.value.input, "search input"], [searchManifest.value.inventory, "search inventory"],
        ...searchManifest.value.exclusions.map((value, index) => [value.inventory, `excluded-tree inventory ${index}`]),
        [searchManifest.value.tool, "search tool"],
        [runnerReceipt.value.stdout, "search stdout"], [runnerReceipt.value.stderr, "search stderr"]]) {
        const bytes = await readFile(pathIn(root, reference.path, label));
        if (!HASH.test(reference.sha256) || hash(bytes) !== reference.sha256
            || (reference.bytes !== undefined && reference.bytes !== bytes.length)) throw new RangeError(`${label} is stale`);
    }
    if (JSON.stringify(runnerReceipt.value.tool) !== JSON.stringify(searchManifest.value.tool))
        throw new RangeError("search runner tool identity is stale");
    const rowKeys = ["path", "kind", "priorEvidenceSha256", "incidentFormattedSha256", "finalCurrentSha256", "availability",
        "contractIds"];
    const searchQueries = new Map(searchManifest.value.queries.map(query => [query.path, query]));
    for (const [kind, rows] of [["recovered", audit.recovered], ["irrecoverable", audit.irrecoverable]]) for (const row of rows) {
        exact(row, kind === "recovered" ? [...rowKeys, "recoveredPath", "recoveredSha256"] : rowKeys, `${kind} recovery row`);
        if (!HASH.test(row.priorEvidenceSha256) || !HASH.test(row.incidentFormattedSha256) || !HASH.test(row.finalCurrentSha256)
            || !["known-recovered", "unavailable-prior"].includes(row.availability) || !Array.isArray(row.contractIds)
            || row.contractIds.length < 1 || row.contractIds.some(id => !ID.test(id))) throw new RangeError(`${kind} recovery row is invalid`);
        if ((kind === "recovered") !== (row.availability === "known-recovered"))
            throw new RangeError(`${kind} recovery availability is invalid`);
        const query = searchQueries.get(row.path);
        if (query === undefined || query.availability !== row.availability || query.hashes?.prior !== row.priorEvidenceSha256
            || query.hashes.incidentFormatted !== row.incidentFormattedSha256 || query.hashes.finalCurrent !== row.finalCurrentSha256
            || (query.hashes.recovered ?? null) !== (row.recoveredSha256 ?? null)
            || (query.recoveredPath ?? null) !== (row.recoveredPath ?? null))
            throw new RangeError(`${kind} recovery row is not bound to the search query`);
        pathIn(root, row.path, `${kind} artifact path`);
        if (kind === "recovered" && (row.recoveredSha256 !== row.priorEvidenceSha256
            || hash(await readFile(pathIn(root, row.recoveredPath, "recovered bytes"))) !== row.recoveredSha256))
            throw new RangeError("documented recovered bytes are stale");
    }
    if (contractIds.length < 1 || contractIds.length > 12 || contractIds.some(id => !ID.test(id)) || new Set(contractIds).size !== contractIds.length)
        throw new TypeError("explicit evidence revalidation IDs are invalid");
    const catalogPath = resolve(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), catalogBytes = await readFile(catalogPath),
        catalog = JSON.parse(catalogBytes.toString("utf8")), indexed = new Map(Object.entries(catalog.workflows ?? {}).flatMap(([workflow, records]) =>
            records.map(value => [value.id, Object.freeze({ ...value, workflow })]))),
        selected = ids.map(id => indexed.get(id));
    if (selected.some(record => record === undefined || record.classification !== "explicit"))
        throw new RangeError("every revalidation subject must be an explicit capability");
    if (new Set(selected.map(record => record.source)).size !== 1)
        throw new RangeError("an evidence revalidation batch must contain one source module");
    const sourceConsumers = [...indexed.values()].filter(record => record.classification === "explicit"
        && record.source === selected[0].source).map(record => record.id).sort();
    if (JSON.stringify(sourceConsumers) !== JSON.stringify(ids))
        throw new RangeError("revalidation batch omits an explicit shared-source consumer");
    for (const row of audit.irrecoverable) {
        const consumers = [...new Set(row.contractIds)].sort();
        if (consumers.some(id => ids.includes(id)) && consumers.some(id => !ids.includes(id)))
            throw new RangeError(`revalidation batch omits a shared changed-artifact consumer: ${row.path}`);
    }
    const facadePaths = new Set(), capabilities = [], artifacts = new Map(), irrecoverable = new Map(audit.irrecoverable.map(row => [row?.path, row]));
    for (const recovered of audit.recovered)
        if (typeof recovered?.path === "string" && irrecoverable.has(recovered.path))
            throw new RangeError(`revalidation artifact was recoverable: ${recovered.path}`);
    for (const record of selected) {
        const manifestPath = `validated/${record.workflow}/${record.capability}/${record.id}/capability.json`, manifestBytes = await readFile(pathIn(root,
            manifestPath, "manifest path")), manifest = JSON.parse(manifestBytes.toString("utf8")), evidencePath = manifestPath.replace(/capability\.json$/u,
            "evidence.json"), evidenceBytes = await readFile(pathIn(root, evidencePath, "evidence path")),
        evidence = JSON.parse(evidenceBytes.toString("utf8"));
        if (manifest.contractId !== record.id || manifest.exportName !== record.name || manifest.version !== record.version
            || manifest.workflow !== record.workflow || manifest.capability !== record.capability || manifest.boundary !== record.boundary
            || manifest.source !== record.source || manifest.facade !== record.facade
            || JSON.stringify(manifest.dependencies) !== JSON.stringify(record.dependencies) || evidence.contractId !== record.id
            || evidence.exportName !== record.name || evidence.version !== record.version)
            throw new RangeError(`${record.id} revalidation identity drifted`);
        facadePaths.add(manifest.facade); const owned = [];
        for (const item of manifest.evidence) {
            const after = await readFile(pathIn(root, item.path, "artifact path")), afterSha256 = hash(after), changed = afterSha256 !== item.sha256;
            if (changed) {
                const row = irrecoverable.get(item.path);
                if (row === undefined || row.priorEvidenceSha256 !== item.sha256 || row.finalCurrentSha256 !== afterSha256
                    || !Array.isArray(row.contractIds) || !row.contractIds.includes(record.id))
                    throw new RangeError(`${record.id} changed artifact lacks exact irrecoverable audit: ${item.path}`);
            }
            const binding = Object.freeze({ path: item.path, priorEvidenceSha256: item.sha256, afterSha256,
                recovery: changed ? "unrecoverable" : "unchanged" });
            artifacts.set(item.path, binding); owned.push(binding);
        }
        const focusedTests = owned.filter(value => value.path.startsWith("tests/")).map(value => value.path).sort(),
        assertionAuthority = assertionMap.value.capabilities.find(value => value.contractId === record.id);
        if (focusedTests.length < 1) throw new RangeError(`${record.id} revalidation lacks focused tests`);
        if (assertionAuthority === undefined) throw new RangeError(`${record.id} lacks explicit function-specific assertion mapping`);
        exact(assertionAuthority, ["contractId", "assertions"], `${record.id} assertion authority`);
        if (!Array.isArray(assertionAuthority.assertions) || assertionAuthority.assertions.length < 1
            || assertionAuthority.assertions.some(assertion => {
                exact(assertion, ["scope", "assertionId", "declarationSha256", "testPath", "testSha256", "testName", "locator", "gates"],
                    `${record.id} assertion`);
                return typeof assertion.assertionId !== "string" || !focusedTests.includes(assertion.testPath)
                    || typeof assertion.testName !== "string" || assertion.testName.length < 1 || !/^line:\d+$/u.test(assertion.locator)
                    || assertion.scope !== "function" || !HASH.test(assertion.declarationSha256) || !HASH.test(assertion.testSha256)
                    || !Array.isArray(assertion.gates) || assertion.gates.length < 1 || assertion.gates.includes("accessibility");
            }))
            throw new RangeError(`${record.id} lacks explicit function-specific assertion mapping`);
        const sourceBytes = await readFile(pathIn(root, manifest.source, "source path"));
        const versionParts = manifest.version.split(".").map(Number);
        if (versionParts.length !== 3 || versionParts.some(value => !Number.isSafeInteger(value) || value < 0)
            || versionParts[2] >= 2147483647) throw new RangeError(`${record.id} cannot allocate an exact semantic patch`);
        const proposedVersion = `${versionParts[0]}.${versionParts[1]}.${versionParts[2] + 1}`,
        dependencyReleaseGraph = await Promise.all(manifest.dependencies.map(async contractId => {
            const dependency = indexed.get(contractId);
            if (dependency === undefined || dependency.classification !== "explicit")
                throw new RangeError(`${record.id} dependency release is unavailable: ${contractId}`);
            const dependencyEvidence = `validated/${dependency.workflow}/${dependency.capability}/${contractId}/evidence.json`;
            return { contractId, version: dependency.version, evidenceHash: hash(await readFile(pathIn(root, dependencyEvidence,
                "dependency evidence"))) };
        }));
        capabilities.push({ contractId: record.id, priorVersion: manifest.version, proposedVersion,
            identitySha256: hash(canonical(semanticIdentity(manifest))),
            publicIdentity: publicIdentity(manifest.source, sourceBytes), manifest: { path: manifestPath, sha256: hash(manifestBytes) },
            evidence: { path: evidencePath, sha256: hash(evidenceBytes) }, focusedTests,
            dependencyReleaseGraph, priorApiAuthority: "unavailable",
            functionSpecificTests: assertionAuthority.assertions, requiredGates: ["accessibility", "compatibility", "contract", "determinism",
                "failureRollback", "governance", "playIsolation", "securityLicense", "standalone"], artifacts: owned });
    }
    const facade = [];
    for (const path of [...facadePaths].sort()) facade.push({ path, sha256: hash(await readFile(pathIn(root, path, "facade path"))) });
    const importMapPath = "validated/import-map.json", importMapBytes = await readFile(pathIn(root, importMapPath, "import map path")),
    registryPath = "Documentation/APPROVED_FUNCTIONS.md", registryBytes = await readFile(pathIn(root, registryPath, "registry path")),
    allowlistPath = "production-modules.json", allowlistBytes = await readFile(pathIn(root, allowlistPath, "allowlist path")), body = {
        format: "AXCAPREVALIDATECAND1", status: "evidence-unverifiable", reason: "unrecoverable-before", risk: "unrecoverable-before",
        batch: { contractIds: ids, source: selected[0].source },
        recoveryAudit: { path: relative(root, auditPath).replaceAll("\\", "/"), sha256: hash(auditBytes) },
        assertionMap: audit.assertionMap,
        catalog: { path: "Documentation/VALIDATED_FUNCTION_CATALOG.json", sha256: hash(catalogBytes) }, facade,
        registry: { path: registryPath, sha256: hash(registryBytes) }, allowlist: { path: allowlistPath, sha256: hash(allowlistBytes) },
        importMap: { path: importMapPath, sha256: hash(importMapBytes) }, capabilities,
        artifacts: [...artifacts.values()].sort((a, b) => a.path.localeCompare(b.path)), semanticEquality: "not-established",
        accessibilityPolicy: "fresh-execution-or-signed-waiver", releaseSetPolicy: "aggregate-all-affected-batches",
        projectInventoryPolicy: "read-only", requiredDecision: "semantic-patch-release" };
    const bytes = canonical(body); return { bytes, candidateSha256: hash(bytes) };
}

async function boundAuditReference(root, reference, label) {
    exact(reference, ["path", "sha256"], label); const path = pathIn(root, reference.path, label), bytes = await readFile(path);
    if (!HASH.test(reference.sha256) || hash(bytes) !== reference.sha256 || canonical(JSON.parse(bytes)).toString("utf8") !== bytes.toString("utf8"))
        throw new RangeError(`${label} is stale or noncanonical`);
    return { value: JSON.parse(bytes), bytes };
}

async function prepareExplicitEvidenceRefreshCandidate(workspace, contractIds, beforeRoot) {
    if (typeof workspace !== "string" || !isAbsolute(workspace) || !Array.isArray(contractIds)
        || contractIds.length < 1 || contractIds.length > 12 || contractIds.some(id => !ID.test(id))
        || new Set(contractIds).size !== contractIds.length || typeof beforeRoot !== "string" || !isAbsolute(beforeRoot))
        throw new TypeError("explicit evidence refresh inputs are invalid");
    const root = resolve(workspace), ids = [...contractIds].sort(), catalogPath = resolve(root,
        "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), catalogBytes = await readFile(catalogPath),
        catalog = JSON.parse(catalogBytes.toString("utf8")), indexed = new Map(Object.values(catalog.workflows ?? {})
            .flat().map(record => [record.id, record])), selected = ids.map(id => indexed.get(id));
    if (selected.some(record => record === undefined || record.classification !== "explicit"))
        throw new RangeError("every refresh subject must be an explicit capability");
    if (new Set(selected.map(record => record.source)).size !== 1)
        throw new RangeError("an evidence refresh batch must contain one source module");
    const capabilities = [], allArtifacts = new Map();
    for (const record of selected) {
        const manifestPath = `validated/${record.workflow}/${record.capability}/${record.id}/capability.json`,
        manifestBytes = await readFile(pathIn(root, manifestPath, "manifest path")), manifest = JSON.parse(manifestBytes.toString("utf8")),
        evidencePath = manifestPath.replace(/capability\.json$/u, "evidence.json"), evidenceBytes = await readFile(pathIn(root,
            evidencePath, "evidence path")), evidence = JSON.parse(evidenceBytes.toString("utf8"));
        if (manifest.contractId !== record.id || manifest.exportName !== record.name || manifest.version !== record.version
            || manifest.workflow !== record.workflow || manifest.capability !== record.capability || manifest.boundary !== record.boundary
            || manifest.source !== record.source || manifest.facade !== record.facade
            || JSON.stringify(manifest.dependencies) !== JSON.stringify(record.dependencies)
            || evidence.contractId !== record.id || evidence.exportName !== record.name || evidence.version !== record.version)
            throw new RangeError(`${record.id} manifest, evidence, or catalog semantics disagree`);
        const artifacts = [];
        for (const item of manifest.evidence) {
            if (!HASH.test(item.sha256)) throw new RangeError(`${record.id} has an invalid prior artifact hash`);
            const after = await readFile(pathIn(root, item.path, "artifact path")), afterSha256 = hash(after);
            let before = after;
            if (afterSha256 !== item.sha256)
                before = await readFile(pathIn(resolve(beforeRoot), item.path, "before artifact path"));
            if (hash(before) !== item.sha256)
                throw new RangeError(`${record.id} before artifact is absent or stale: ${item.path}`);
            const beforeSemanticSha256 = hash(semanticBytes(item.path, before)), afterSemanticSha256 = hash(semanticBytes(item.path, after));
            if (beforeSemanticSha256 !== afterSemanticSha256)
                throw new RangeError(`${record.id} semantic change is not eligible for evidence refresh: ${item.path}`);
            const binding = Object.freeze({ path: item.path, beforeSha256: item.sha256, afterSha256,
                beforeSemanticSha256, afterSemanticSha256 });
            const prior = allArtifacts.get(item.path);
            if (prior !== undefined && JSON.stringify(prior) !== JSON.stringify(binding))
                throw new RangeError(`shared refresh artifact has conflicting bindings: ${item.path}`);
            allArtifacts.set(item.path, binding); artifacts.push(binding);
        }
        const focusedTests = artifacts.filter(value => value.path.startsWith("tests/")).map(value => value.path).sort();
        if (focusedTests.length < 1)
            throw new RangeError(`${record.id} refresh lacks focused tests`);
        capabilities.push(Object.freeze({ contractId: record.id, manifest: Object.freeze({ path: manifestPath,
                beforeSha256: hash(manifestBytes), afterSha256: hash(manifestBytes) }), evidence: Object.freeze({ path: evidencePath,
                beforeSha256: hash(evidenceBytes), afterSha256: hash(evidenceBytes) }),
            identitySha256: hash(canonical(semanticIdentity(manifest))), focusedTests: Object.freeze(focusedTests), artifacts: Object.freeze(artifacts) }));
    }
    const body = { format: "AXCAPREFRESHCAND1", batch: { contractIds: ids, source: selected[0].source },
        catalog: { path: "Documentation/VALIDATED_FUNCTION_CATALOG.json", beforeSha256: hash(catalogBytes), afterSha256: hash(catalogBytes) },
        capabilities, artifacts: [...allArtifacts.values()].sort((a, b) => a.path.localeCompare(b.path)),
        semanticGuard: { algorithm: "typescript-printer-v1/json-canonical-v1/text-lf-v1", status: "unchanged" } };
    const bytes = canonical(body), candidateSha256 = hash(bytes);
    return Object.freeze({ candidate: deepFreeze(JSON.parse(bytes.toString("utf8"))), bytes: Uint8Array.from(bytes), candidateSha256 });
}

async function writeExplicitEvidenceRefreshCandidate(workspace, contractIds, beforeRoot) {
    const prepared = await prepareExplicitEvidenceRefreshCandidate(workspace, contractIds, beforeRoot), batchId = [...contractIds].sort().join("_"),
    target = resolve(workspace, "Documentation", "CapabilityEvidenceRefreshCandidates", `${batchId}.${prepared.candidateSha256}.json`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, prepared.bytes, { flag: "wx" });
    return Object.freeze({ path: relative(workspace, target).replaceAll("\\", "/"), sha256: prepared.candidateSha256 });
}

const arguments_ = process.argv.slice(2), beforeMarker = arguments_.indexOf("--before-root"), workspaceMarker = arguments_.indexOf("--workspace"),
auditMarker = arguments_.indexOf("--recovery-audit"), revalidate = arguments_.includes("--revalidate"),
workspace = workspaceMarker < 0 ? resolve(fileURLToPath(new URL("..", import.meta.url))) : resolve(arguments_[workspaceMarker + 1] ?? ""),
before = beforeMarker < 0 ? null : arguments_[beforeMarker + 1], excluded = new Set();
for (const marker of [beforeMarker, workspaceMarker, auditMarker]) if (marker >= 0) { excluded.add(marker); excluded.add(marker + 1); }
if (revalidate) excluded.add(arguments_.indexOf("--revalidate"));
const ids = arguments_.filter((_value, index) => !excluded.has(index));
if (revalidate) {
    if (auditMarker < 0 || arguments_[auditMarker + 1] === undefined) throw new RangeError("Revalidation requires --recovery-audit");
    const prepared = await prepareExplicitEvidenceRevalidationCandidate(workspace, ids, arguments_[auditMarker + 1]), batchId = [...ids].sort().join("_"),
    target = resolve(workspace, "Documentation", "CapabilityEvidenceRefreshCandidates", `${batchId}.${prepared.candidateSha256}.json`);
    await mkdir(dirname(target), { recursive: true }); await writeFile(target, prepared.bytes, { flag: "wx" });
    console.log(JSON.stringify({ path: relative(workspace, target).replaceAll("\\", "/"), sha256: prepared.candidateSha256 }, null, 2));
}
else if (before === null || before === undefined || beforeMarker < 0 || workspaceMarker >= 0 && workspaceMarker + 1 >= arguments_.length)
    throw new RangeError("Usage: <ID> [ID...] --before-root <snapshot-directory> [--workspace <workspace>]");
else console.log(JSON.stringify(await writeExplicitEvidenceRefreshCandidate(workspace, ids, resolve(workspace, before)), null, 2));
