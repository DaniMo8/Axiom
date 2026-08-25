import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { copyFile, mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";

const digest = value => createHash("sha256").update(value).digest("hex");
const canonical = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const execute = promisify(execFile), tool = join(import.meta.dirname, "..", "tools", "explicit-evidence-refresh.mjs");
async function prepare(value, ids = value.ids) {
    const result = await execute(process.execPath, [tool, ...ids, "--before-root", value.before, "--workspace", value.root]);
    const reference = JSON.parse(result.stdout), bytes = await readFile(join(value.root, reference.path));
    return { candidate: JSON.parse(bytes), bytes, candidateSha256: reference.sha256 };
}
async function fixture({ secondSource = false, classification = "explicit" } = {}) {
    const root = await mkdtemp(join(tmpdir(), "axiom-refresh-")), before = join(root, "before"),
    source = "src/example.ts", sourceBytes = Buffer.from("/** AX-TST-001 */\nexport function example(value: number) { return value + 1; }\n"),
    testPath = "tests/example.test.ts", testBytes = Buffer.from("void 0;\n"), ids = secondSource ? ["AX-TST-001", "AX-TST-002"] : ["AX-TST-001"];
    const entries = [];
    for (const [index, id] of ids.entries()) {
        const capability = `example-${index}`, itemSource = index === 1 ? "src/other.ts" : source,
        manifestPath = `validated/game/${capability}/${id}/capability.json`, evidencePath = manifestPath.replace("capability.json", "evidence.json"),
        manifest = { schema: "axiom.validated-capability/v1", contractId: id, exportName: index ? "other" : "example", version: "1.0.0",
            status: "approved", workflow: "game", capability, boundary: "query", source: itemSource,
            facade: "validated/facades/game.mjs", signature: "stable", ownership: "stable", allocations: "stable", complexity: "stable",
            determinism: "stable", dependencies: [], compatibility: [], errors: [], performance: { class: "not-sensitive", budget: "stable" },
            evidence: [{ path: itemSource, sha256: digest(index ? Buffer.from("/** AX-TST-002 */\nexport function other() { return 1; }\n") : sourceBytes) },
                { path: testPath, sha256: digest(testBytes) }], deprecation: null };
        const implementation = index ? Buffer.from("/** AX-TST-002 */\nexport function other() { return 1; }\n") : sourceBytes;
        for (const base of [root, before]) {
            await mkdir(dirname(join(base, itemSource)), { recursive: true }); await writeFile(join(base, itemSource), implementation);
            await mkdir(dirname(join(base, testPath)), { recursive: true }); await writeFile(join(base, testPath), testBytes);
        }
        await mkdir(dirname(join(root, manifestPath)), { recursive: true });
        await writeFile(join(root, manifestPath), `${JSON.stringify(manifest, null, 2)}\n`);
        await writeFile(join(root, evidencePath), `${JSON.stringify({ schema: "axiom.validated-capability-evidence/v2", contractId: id,
            exportName: manifest.exportName, version: "1.0.0" }, null, 2)}\n`);
        entries.push({ id, name: manifest.exportName, workflow: "game", capability, classification, version: "1.0.0", boundary: "query",
            source: itemSource, facade: "validated/facades/game.mjs", dependencies: [] });
    }
    const catalog = { workflows: { game: entries, scene: [], asset: [], data: [] } };
    await mkdir(join(root, "Documentation"), { recursive: true });
    await writeFile(join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), `${JSON.stringify(catalog, null, 2)}\n`);
    await mkdir(join(root, "validated", "facades"), { recursive: true });
    await writeFile(join(root, "validated", "facades", "game.mjs"), "export { example } from \"../../src/example.ts\";\n");
    await writeFile(join(root, "validated", "import-map.json"), `${JSON.stringify({ imports: {} }, null, 2)}\n`);
    await writeFile(join(root, "production-modules.json"), `${JSON.stringify({ modules: [source] }, null, 2)}\n`);
    await writeFile(join(root, "Documentation", "APPROVED_FUNCTIONS.md"), ids.map(id => `| ${id} | approved |`).join("\n"));
    return { root, before, ids, source, sourceBytes };
}

async function recoveryAudit(value, changed, overrides = {}) {
    const normalizeRow = (row, availability) => ({ path: row.path, kind: row.kind,
        priorEvidenceSha256: row.beforeSha256 ?? row.priorEvidenceSha256,
        incidentFormattedSha256: row.afterSha256 ?? row.incidentFormattedSha256,
        finalCurrentSha256: row.afterSha256 ?? row.finalCurrentSha256, availability, contractIds: row.contractIds,
        ...(row.recoveredPath === undefined ? {} : { recoveredPath: row.recoveredPath,
            recoveredSha256: row.recoveredSha256 }) });
    changed = changed.map(row => normalizeRow(row, "unavailable-prior"));
    if (overrides.recovered !== undefined)
        overrides.recovered = overrides.recovered.map(row => normalizeRow(row, "known-recovered"));
    const authorityRows = [...(overrides.recovered ?? []), ...changed];
    if (authorityRows.length === 0) authorityRows.push({ path: value.source, availability: "unavailable-prior",
        priorEvidenceSha256: digest(value.sourceBytes), incidentFormattedSha256: digest(value.sourceBytes),
        finalCurrentSha256: digest(value.sourceBytes) });
    const directory = join(value.root, "Documentation", "CapabilityEvidenceRecovery"), path = join(directory, "incident.json"),
    inventoryBytes = "inventory\n", excludedBytes = "excluded\n", inputBytes = "input\n", toolBytes = "search-tool\n",
    stdoutBytes = "searched\n", stderrBytes = "", actor = { actorId: "local-development:recovery-auditor",
        role: "recovery-auditor", assurance: "unauthenticated", session: "local-development", authentication: "none" },
    execution = { operationId: "OP-1", argv: ["--workspace", value.root, "--input", "input.json"], cwd: value.root,
        environment: { nodeVersion: process.version, platform: process.platform, arch: process.arch }, actor },
    search = { format: "AXCAPEVIDSEARCH2", incidentId: "INC-1",
        input: { path: "Documentation/CapabilityEvidenceRecovery/input.txt", bytes: inputBytes.length, sha256: digest(inputBytes) },
        roots: ["."], exclusions: [{ path: "node_modules", reason: "third-party policy", inventory: {
            path: "Documentation/CapabilityEvidenceRecovery/excluded.txt", sha256: digest(excludedBytes), fileCount: 2,
            totalBytes: excludedBytes.length } }], inventory: { path: "Documentation/CapabilityEvidenceRecovery/inventory.txt",
            sha256: digest(inventoryBytes), fileCount: 10, totalBytes: inventoryBytes.length },
        queries: authorityRows.map(row => ({ path: row.path, availability: row.availability,
            hashes: { prior: row.priorEvidenceSha256, incidentFormatted: row.incidentFormattedSha256,
                finalCurrent: row.finalCurrentSha256, recovered: row.recoveredSha256 ?? null },
            ...(row.recoveredPath === undefined ? {} : { recoveredPath: row.recoveredPath }) })),
        tool: { name: "bounded-search", version: "2.0.0",
            path: "Documentation/CapabilityEvidenceRecovery/search-tool.txt", bytes: toolBytes.length, sha256: digest(toolBytes) },
        git: { available: false, attempts: ["git-object-authority-unavailable"] }, execution },
    searchBytes = `${JSON.stringify(search, null, 2)}\n`, searchHash = digest(searchBytes), runner = {
        format: "AXCAPEVIDSEARCHRUN2", operationId: "OP-1", incidentId: "INC-1", input: search.input,
        searchManifestSha256: searchHash, execution, startedAt: "2026-08-24T00:00:00Z",
        finishedAt: "2026-08-24T00:01:00Z", tool: search.tool,
        mutationDetection: { method: "single-open-handle-read-v1", checkedSearchFileCount: 10, inReadMutationCount: 0 }, exitCode: 0,
        stdout: { path: "Documentation/CapabilityEvidenceRecovery/stdout.txt", sha256: digest(stdoutBytes) },
        stderr: { path: "Documentation/CapabilityEvidenceRecovery/stderr.txt", sha256: digest(stderrBytes) },
        result: { searchedFileCount: 10, matchCount: 0, recoveredCount: 0, inventorySha256: search.inventory.sha256,
            queriesSha256: digest(`${JSON.stringify(search.queries, null, 2)}\n`),
            rootsSha256: digest(`${JSON.stringify(search.roots, null, 2)}\n`) } },
    runnerBytes = `${JSON.stringify(runner, null, 2)}\n`,
    assertionTemplate = { format: "AXCAPASSERTMAP1", status: "independently-reviewed", capabilities: value.ids.map(contractId => ({
        contractId, assertions: [{ scope: "function", assertionId: `${contractId}-BEHAVIOR-001`, declarationSha256: "d".repeat(64),
            testPath: "tests/example.test.ts", testSha256: digest("void 0;\n"), testName: "example behavior", locator: "line:1",
            gates: ["contract", "determinism"] }] })), moduleAssertions: [], globalAssertions: [], waivers: [] },
    assertionReview = { format: "AXCAPASSERTREVIEW1", decision: "approved",
        assertionMapTemplateSha256: digest(`${JSON.stringify(assertionTemplate, null, 2)}\n`) },
    assertionReviewBytes = `${JSON.stringify(assertionReview, null, 2)}\n`, assertionMap = { ...assertionTemplate,
        review: { path: "Documentation/CapabilityEvidenceRecovery/assertion-review.json", sha256: digest(assertionReviewBytes) } },
    assertionBytes = `${JSON.stringify(assertionMap, null, 2)}\n`, audit = {
        format: "AXCAPEVIDRECOVERY1", incidentId: "INC-1", timestamp: "2026-08-24T00:00:00Z", cause: "formatter",
        searchedFileCount: 10, gitAvailable: false,
        searchManifest: { path: "Documentation/CapabilityEvidenceRecovery/search.json", sha256: searchHash },
        runnerReceipt: { path: "Documentation/CapabilityEvidenceRecovery/search-run.json", sha256: digest(runnerBytes) },
        assertionMap: { path: "Documentation/CapabilityEvidenceRecovery/assertions.json", sha256: digest(assertionBytes) },
        recovered: [], irrecoverable: changed, audits: [{ actorId: "reviewer",
            scope: "workspace", result: "no bytes" }], decision: "require-full-revalidation", eligibility: "eligible", ...overrides
    };
    await mkdir(directory, { recursive: true }); await writeFile(join(directory, "search.json"), searchBytes);
    await writeFile(join(directory, "search-run.json"), runnerBytes); await writeFile(join(directory, "assertions.json"), assertionBytes);
    await writeFile(join(directory, "assertion-review.json"), assertionReviewBytes);
    await writeFile(join(directory, "input.txt"), inputBytes); await writeFile(join(directory, "excluded.txt"), excludedBytes);
    await writeFile(join(directory, "inventory.txt"), inventoryBytes); await writeFile(join(directory, "stdout.txt"), stdoutBytes);
    await writeFile(join(directory, "stderr.txt"), stderrBytes); await writeFile(join(directory, "search-tool.txt"), toolBytes);
    await writeFile(path, `${JSON.stringify(audit, null, 2)}\n`);
    return "Documentation/CapabilityEvidenceRecovery/incident.json";
}
async function revalidate(value, audit) {
    return execute(process.execPath, [tool, ...value.ids, "--revalidate", "--recovery-audit", audit, "--workspace", value.root]);
}

test("AXCAPREFRESHCAND1 binds immutable exact before/after authority for formatting only", async () => {
    const value = await fixture();
    await writeFile(join(value.root, value.source), Buffer.from("/** AX-TST-001 */\nexport function example( value:number ){return value+1;}\n"));
    const result = await prepare(value);
    assert.equal(result.candidate.format, "AXCAPREFRESHCAND1");
    assert.equal(result.candidate.semanticGuard.status, "unchanged");
    assert.notEqual(result.candidate.artifacts[0].beforeSha256, result.candidate.artifacts[0].afterSha256);
    assert.equal(result.candidate.artifacts[0].beforeSemanticSha256, result.candidate.artifacts[0].afterSemanticSha256);
    assert.equal(digest(result.bytes), result.candidateSha256);
    assert.deepEqual(result.candidate.capabilities[0].focusedTests, ["tests/example.test.ts"]);
});

test("refresh preparation rejects semantic, legacy, unknown, and mixed-source subjects", async () => {
    const changed = await fixture();
    await writeFile(join(changed.root, changed.source), Buffer.from("/** AX-TST-001 */\nexport function example(value: number) { return value + 2; }\n"));
    await assert.rejects(() => prepare(changed), /semantic change/u);
    const legacy = await fixture({ classification: "legacy-inferred" });
    await assert.rejects(() => prepare(legacy), /explicit capability/u);
    await assert.rejects(() => prepare(legacy, ["AX-TST-999"]), /explicit capability/u);
    const mixed = await fixture({ secondSource: true });
    await assert.rejects(() => prepare(mixed), /one source module/u);
});

test("AXCAPREVALIDATECAND1 honestly binds loss and current frozen identities without semantic-equality claim", async () => {
    const value = await fixture(), after = Buffer.from("/** AX-TST-001 */\nexport function example(value:number){ return value + 2; }\n");
    await writeFile(join(value.root, value.source), after);
    const audit = await recoveryAudit(value, [{ path: value.source, kind: "implementation", beforeSha256: digest(value.sourceBytes),
        afterSha256: digest(after), contractIds: value.ids }]), result = await revalidate(value, audit), reference = JSON.parse(result.stdout),
    candidate = JSON.parse(await readFile(join(value.root, reference.path), "utf8"));
    assert.equal(candidate.format, "AXCAPREVALIDATECAND1");
    assert.equal(candidate.reason, "unrecoverable-before");
    assert.equal(candidate.semanticEquality, "not-established");
    assert.equal(candidate.requiredDecision, "semantic-patch-release");
    assert.equal(candidate.status, "evidence-unverifiable");
    assert.equal(candidate.releaseSetPolicy, "aggregate-all-affected-batches");
    assert.equal(candidate.capabilities[0].proposedVersion, "1.0.1");
});

test("global recovery audits may contain unrelated irrecoverable rows", async () => {
    const value = await fixture(), after = Buffer.from("/** AX-TST-001 */\nexport function example(){ return 3; }\n");
    await writeFile(join(value.root, value.source), after);
    const audit = await recoveryAudit(value, [{ path: value.source, kind: "implementation", beforeSha256: digest(value.sourceBytes),
        afterSha256: digest(after), contractIds: value.ids }, { path: "src/unrelated.ts", kind: "implementation",
        beforeSha256: "a".repeat(64), afterSha256: "b".repeat(64), contractIds: ["AX-OTHER-001"] }]);
    const result = await revalidate(value, audit), reference = JSON.parse(result.stdout), candidate = JSON.parse(await readFile(join(value.root,
        reference.path), "utf8"));
    assert.deepEqual(candidate.batch.contractIds, value.ids);
    assert.equal(candidate.artifacts.some(item => item.path === "src/unrelated.ts"), false);
});

test("gate runner derives workflow from catalog grouping rather than contract prefix", async () => {
    const source = await readFile(join(import.meta.dirname, "..", "tools", "run-explicit-evidence-revalidation-gates.mjs"), "utf8");
    assert.match(source, /Object\.entries\(catalog\.workflows\)/u);
    assert.match(source, /workflow: grouped\[0\]/u);
    assert.doesNotMatch(source, /contractIds\[0\].*split/u);
});

test("public API model retains complete normalized declarations without greedy body elision", async () => {
    const source = await readFile(join(import.meta.dirname, "..", "tools", "explicit-evidence-refresh.mjs"), "utf8");
    assert.match(source, /printNode\(ts\.EmitHint\.Unspecified, statement, source\)/u);
    assert.equal(source.includes('replace(/\\{[\\s\\S]*\\}$/u, "{…}")'), false);
});

test("revalidation rejects shallow search authority and missing assertion mappings", async () => {
    const value = await fixture(), after = Buffer.from("/** AX-TST-001 */\nexport function example(){ return 4; }\n");
    await writeFile(join(value.root, value.source), after);
    const row = { path: value.source, kind: "implementation", beforeSha256: digest(value.sourceBytes), afterSha256: digest(after),
        contractIds: value.ids }, auditPath = await recoveryAudit(value, [row]), directory = join(value.root, "Documentation", "CapabilityEvidenceRecovery"),
    searchPath = join(directory, "search.json"), runnerPath = join(directory, "search-run.json"), incidentPath = join(value.root, auditPath),
    search = JSON.parse(await readFile(searchPath));
    search.roots = []; const searchBytes = `${JSON.stringify(search, null, 2)}\n`; await writeFile(searchPath, searchBytes);
    const runner = JSON.parse(await readFile(runnerPath)); runner.searchManifestSha256 = digest(searchBytes);
    const runnerBytes = `${JSON.stringify(runner, null, 2)}\n`; await writeFile(runnerPath, runnerBytes);
    const incident = JSON.parse(await readFile(incidentPath)); incident.searchManifest.sha256 = digest(searchBytes);
    incident.runnerReceipt.sha256 = digest(runnerBytes); await writeFile(incidentPath, `${JSON.stringify(incident, null, 2)}\n`);
    await assert.rejects(() => revalidate(value, auditPath), /search authority/u);
    const value2 = await fixture(), audit2 = await recoveryAudit(value2, []), assertionPath = join(value2.root, "Documentation",
        "CapabilityEvidenceRecovery", "assertions.json"), assertion = { format: "AXCAPASSERTMAP1", capabilities: [] },
    assertionBytes = `${JSON.stringify(assertion, null, 2)}\n`; await writeFile(assertionPath, assertionBytes);
    const incident2Path = join(value2.root, audit2), incident2 = JSON.parse(await readFile(incident2Path));
    incident2.assertionMap.sha256 = digest(assertionBytes); await writeFile(incident2Path, `${JSON.stringify(incident2, null, 2)}\n`);
    await assert.rejects(() => revalidate(value2, audit2), /assertion map|assertion mapping/u);
});

test("v2 recovery attestation rejects exclusion, invocation, mutation, and actor tampering", async () => {
    const cases = [
        {
            mutate({ search }) { search.exclusions[0].inventory.sha256 = "c".repeat(64); },
            expected: /excluded-tree inventory 0 is stale/u
        },
        {
            mutate({ search }) { search.exclusions[0].reason = ""; },
            expected: /search exclusion authority/u
        },
        {
            mutate({ runner }) { runner.execution.argv.push("--unrecorded"); },
            expected: /search authority/u
        },
        {
            mutate({ runner }) { runner.mutationDetection.inReadMutationCount = 1; },
            expected: /search authority/u
        },
        {
            mutate({ search, runner }) {
                search.execution.actor.assurance = "authenticated";
                search.execution.actor.authentication = "session";
                runner.execution = search.execution;
            },
            expected: /search authority/u
        }
    ];
    for (const item of cases) {
        const value = await fixture(), after = Buffer.from("/** AX-TST-001 */\nexport function example(){ return 9; }\n");
        await writeFile(join(value.root, value.source), after);
        const row = { path: value.source, kind: "implementation", beforeSha256: digest(value.sourceBytes),
            afterSha256: digest(after), contractIds: value.ids }, auditPath = await recoveryAudit(value, [row]),
        directory = join(value.root, "Documentation", "CapabilityEvidenceRecovery"),
        searchPath = join(directory, "search.json"), runnerPath = join(directory, "search-run.json"),
        incidentPath = join(value.root, auditPath), search = JSON.parse(await readFile(searchPath)),
        runner = JSON.parse(await readFile(runnerPath));
        item.mutate({ search, runner });
        const searchBytes = `${JSON.stringify(search, null, 2)}\n`;
        runner.searchManifestSha256 = digest(searchBytes);
        const runnerBytes = `${JSON.stringify(runner, null, 2)}\n`, incident = JSON.parse(await readFile(incidentPath));
        incident.searchManifest.sha256 = digest(searchBytes);
        incident.runnerReceipt.sha256 = digest(runnerBytes);
        await writeFile(searchPath, searchBytes);
        await writeFile(runnerPath, runnerBytes);
        await writeFile(incidentPath, `${JSON.stringify(incident, null, 2)}\n`);
        await assert.rejects(() => revalidate(value, auditPath), item.expected);
    }
});

test("real formatter recovery audit binds canonical search authority and a review-pending assertion draft", async () => {
    const workspace = join(import.meta.dirname, ".."), auditPath = join(workspace, "Documentation", "CapabilityEvidenceRecovery",
        "2026-08-24-formatter.json"), bytes = await readFile(auditPath), audit = JSON.parse(bytes);
    assert.equal(`${JSON.stringify(audit, null, 2)}\n`, bytes.toString("utf8"));
    assert.ok(audit.searchedFileCount > 0);
    assert.equal(audit.eligibility, "ineligible-pending-assertion-review-and-accessibility-waivers");
    for (const reference of [audit.searchManifest, audit.runnerReceipt, audit.assertionMap])
        assert.equal(digest(await readFile(join(workspace, reference.path))), reference.sha256);
    const search = JSON.parse(await readFile(join(workspace, audit.searchManifest.path), "utf8"));
    const receipt = JSON.parse(await readFile(join(workspace, audit.runnerReceipt.path), "utf8"));
    assert.equal(search.format, "AXCAPEVIDSEARCH2");
    assert.equal(receipt.format, "AXCAPEVIDSEARCHRUN2");
    assert.equal(receipt.execution.actor.assurance, "unauthenticated");
    for (const row of [...audit.recovered, ...audit.irrecoverable]) {
        const query = search.queries.find(value => value.path === row.path);
        assert.equal(row.priorEvidenceSha256, query.hashes.prior);
        assert.equal(row.incidentFormattedSha256, query.hashes.incidentFormatted);
        assert.equal(row.finalCurrentSha256, query.hashes.finalCurrent);
        assert.equal(row.availability, query.availability);
    }
    const assertions = JSON.parse(await readFile(join(workspace, audit.assertionMap.path), "utf8"));
    assert.equal(assertions.format, "AXCAPASSERTMAP1");
    assert.equal(assertions.status, "review-pending");
    assert.equal(assertions.capabilities.length, 15);
    for (const reference of Object.values(assertions.authority))
        assert.equal(digest(await readFile(join(workspace, reference.path))), reference.sha256);
    assert.deepEqual(assertions.gateDimensions.securityLicense.license.applicableContractIds, ["AX-AST-135", "AX-AST-136"]);
    assert.match(assertions.gateDimensions.securityLicense.license.applicability, /every other.+security-only/u);
    for (const capability of assertions.capabilities) for (const assertion of capability.assertions) {
        assert.equal(assertion.scope, "function");
        assert.match(assertion.assertionId, new RegExp(`^${capability.contractId}-`, "u"));
        assert.match(assertion.declarationSha256, /^[a-f0-9]{64}$/u);
        assert.match(assertion.locator, /^line:\d+$/u);
        const testSource = await readFile(join(workspace, assertion.testPath), "utf8");
        assert.equal(digest(testSource), assertion.testSha256);
        assert.ok(testSource.includes(assertion.testName));
        assert.ok(assertion.gates.length > 0 && !assertion.gates.includes("accessibility"));
        assert.ok(!assertion.gates.includes("compatibility"));
    }
    const assertionAt = (contractId, locator) => assertions.capabilities.find(value => value.contractId === contractId)
        .assertions.find(value => value.locator === locator);
    for (const assertion of [assertionAt("AX-ADB-068", "line:23"), assertionAt("AX-WLD-068", "line:47")]) {
        assert.ok(!assertion.gates.includes("failureRollback"));
        assert.ok(!assertion.gates.includes("securityLicense"));
    }
    assert.equal(assertions.moduleAssertions.length, 6);
    for (const assertion of assertions.moduleAssertions) {
        assert.equal(assertion.scope, "module"); assert.match(assertion.declarationSha256, /^[a-f0-9]{64}$/u);
        assert.equal(digest(await readFile(join(workspace, assertion.modulePath))), assertion.declarationSha256);
        const testSource = await readFile(join(workspace, assertion.testPath), "utf8");
        assert.equal(digest(testSource), assertion.testSha256); assert.ok(testSource.includes(assertion.testName));
        assert.deepEqual(assertion.gates, ["compatibility", "playIsolation"]);
        assert.ok(assertion.contractIds.length > 0);
    }
    assert.deepEqual(assertions.globalAssertions, [], "governance requires fresh release-bound receipts, not synthetic assertions");
    assert.deepEqual(assertions.waivers, [{ scope: "waiver", gate: "accessibility", status: "waiver-required",
        subject: "all-headless-affected-capabilities", receipt: null }]);
    assert.equal(assertions.review, null);
});

test("a temporary reviewed copy of the real audit reaches candidate subject validation", async () => {
    const workspace = join(import.meta.dirname, ".."), value = await fixture();
    const auditSource = join(workspace, "Documentation", "CapabilityEvidenceRecovery", "2026-08-24-formatter.json");
    const audit = JSON.parse(await readFile(auditSource));
    const copy = async relativePath => {
        const target = join(value.root, relativePath);
        await mkdir(dirname(target), { recursive: true });
        await copyFile(join(workspace, relativePath), target);
    };
    await copy(audit.searchManifest.path);
    await copy(audit.runnerReceipt.path);
    const search = JSON.parse(await readFile(join(workspace, audit.searchManifest.path)));
    const receipt = JSON.parse(await readFile(join(workspace, audit.runnerReceipt.path)));
    for (const reference of [search.input, search.inventory, search.tool, receipt.stdout, receipt.stderr,
        ...search.exclusions.map(item => item.inventory)]) await copy(reference.path);
    for (const row of [...audit.recovered, ...audit.irrecoverable]) await copy(row.path);
    for (const row of audit.recovered) await copy(row.recoveredPath);
    const assertions = JSON.parse(await readFile(join(workspace, audit.assertionMap.path)));
    for (const reference of Object.values(assertions.authority)) await copy(reference.path);
    assertions.status = "independently-reviewed";
    const assertionTemplate = { ...assertions };
    delete assertionTemplate.review;
    const review = { format: "AXCAPASSERTREVIEW1", decision: "approved",
        assertionMapTemplateSha256: digest(canonical(assertionTemplate)) };
    const reviewPath = "Documentation/CapabilityEvidenceRecovery/temporary-real-review.json";
    const reviewBytes = canonical(review);
    await mkdir(dirname(join(value.root, reviewPath)), { recursive: true });
    await writeFile(join(value.root, reviewPath), reviewBytes);
    assertions.review = { path: reviewPath, sha256: digest(reviewBytes) };
    const assertionsPath = "Documentation/CapabilityEvidenceRecovery/temporary-real-assertions.json";
    const assertionsBytes = canonical(assertions);
    await writeFile(join(value.root, assertionsPath), assertionsBytes);
    audit.assertionMap = { path: assertionsPath, sha256: digest(assertionsBytes) };
    audit.eligibility = "eligible";
    const auditPath = "Documentation/CapabilityEvidenceRecovery/temporary-real-audit.json";
    await writeFile(join(value.root, auditPath), canonical(audit));
    await assert.rejects(execute(process.execPath, [tool, "AX-TST-999", "--revalidate", "--recovery-audit", auditPath,
        "--workspace", value.root]), /explicit capability/u);
});

test("revalidation rejects missing audits, recoverable artifacts, identity drift, legacy, and mixed source", async () => {
    const value = await fixture(), after = Buffer.from("/** AX-TST-001 */\nexport function example(){ return 2; }\n");
    await writeFile(join(value.root, value.source), after);
    await assert.rejects(() => revalidate(value, join(value.root, "missing.json")));
    const row = { path: value.source, kind: "implementation", beforeSha256: digest(value.sourceBytes), afterSha256: digest(after),
        contractIds: value.ids }, recoverable = await recoveryAudit(value, [], { recovered: [{ ...row,
            recoveredPath: "missing.ts", recoveredSha256: row.beforeSha256 }] });
    await assert.rejects(() => revalidate(value, recoverable), /ENOENT|recovered bytes|recoverable/u);
    const drift = await fixture();
    const catalogPath = join(drift.root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), catalog = JSON.parse(await readFile(catalogPath));
    catalog.workflows.game[0].version = "2.0.0"; await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
    const driftAudit = await recoveryAudit(drift, []);
    await assert.rejects(() => revalidate(drift, driftAudit), /identity drifted/u);
    const legacy = await fixture({ classification: "legacy-inferred" }), legacyAudit = await recoveryAudit(legacy, []);
    await assert.rejects(() => revalidate(legacy, legacyAudit), /explicit capability/u);
    const mixed = await fixture({ secondSource: true }), mixedAudit = await recoveryAudit(mixed, []);
    await assert.rejects(() => revalidate(mixed, mixedAudit), /one source module/u);
});
