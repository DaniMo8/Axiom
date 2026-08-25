import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { approveCapabilityCandidate, publishCapabilityRequest,
publishCapabilityTransition, scaffoldCapabilityCandidate, verifyCapabilityCandidateEvidence } from "../tools/capability-request.mjs";
import { adoptPublishedCapability, adoptPublishedCapabilityV2, prepareCapabilityPublication, publishApprovedCapability, recoverCapabilityPublication,
validateCapabilityProjectLockV2, createProjectCapabilityAdoptionAuthorization } from "../tools/capability-publication.mjs";
const digest = value => createHash("sha256").update(value).digest("hex");
function request() {
    return {
        format: "AXCAPREQ1", requestId: "AX-REQ-20260823-PUBLISH", status: "requested", domain: "scene", capability: "selection.new-query",
        requestedBy: { agent: "game-builder", projectId: "project:test", gameId: "game:test" }, problem: "The game needs a new query.",
        gameEvidence: ["scene:test cannot resolve the requested selection"], catalogSearches: ["selection query"],
        compositionAttempts: [{ capabilityIds: [], blockingConstraints: ["no-approved-match"],
                rationale: "The isolated publication fixture has no approved composition candidate." }],
        contract: { signature: "newCapability(): number", failurePolicy: "Reject malformed input.", determinism: "Always returns one." },
        effects: ["read:scene"], performance: { hotPath: true, budget: "p95 <= 1 ms", allocationPolicy: "No allocation." },
        compatibility: ["AXIOM_API_1"], fallback: "Keep the action pending.", dependencies: [],
        plannedEvidence: ["contract", "benchmark"], provenance: { author: "game-builder", license: "project-owned" }
    };
}
async function approvedFixture(evidenceVersion = 1, prepareOnlyExperimental = false) {
    const root = await mkdtemp(join(tmpdir(), "axiom-publication-")), value = request();
    await publishCapabilityRequest(root, value, "2026-08-23T04:00:00Z");
    await scaffoldCapabilityCandidate(root, value.requestId, "2026-08-23T04:00:01Z");
    const stages = prepareOnlyExperimental ? ["researched", "contracted", "experimental"]
        : ["researched", "contracted", "experimental", "verified"];
    for (const [index, to] of stages.entries()) {
        await publishCapabilityTransition(root, value.requestId, {
            sequence: index + 1, to, actor: "capability-worker", timestamp: `2026-08-23T04:0${index + 1}:00Z`,
            rationale: `${to} complete.`, artifactHash: String(index + 1).repeat(64), evidenceHashes: ["e".repeat(64)],
            policyVersion: "AXCAP-POLICY-1"
        });
    }
    const candidate = join(root, "experiments", "candidates", value.requestId), candidateDirectory = join(candidate, "candidate");
    await mkdir(candidateDirectory, { recursive: true });
    const runtime = "/** AX-NEW-001 */\nexport function newCapability() { return 1; }\n", evidenceTest = "publication test evidence\n";
    const manifest = `${JSON.stringify({
        schema: "axiom.validated-capability/v1", contractId: "AX-NEW-001", exportName: "newCapability", version: "1.0.0",
        status: "approved", workflow: "scene", capability: "selection", boundary: "query", source: "src/scene/new-capability.ts",
        facade: "validated/facades/scene.mjs", signature: "newCapability(): number", ownership: "No retained inputs.",
        allocations: "No allocation.", complexity: "O(1).", determinism: "Always returns one.", dependencies: [],
        compatibility: ["AXIOM_API_1"], errors: [], performance: { class: "hot-frame", budget: "p95 <= 1 ms" },
        evidence: [{ path: "src/scene/new-capability.ts", sha256: digest(runtime) },
            { path: "tests/new-capability.test.mjs", sha256: digest(evidenceTest) }], deprecation: null
    }, null, 2)}\n`;
    await writeFile(join(candidateDirectory, "runtime.ts"), runtime);
    await writeFile(join(candidateDirectory, "test.mjs"), evidenceTest);
    await writeFile(join(candidateDirectory, "manifest.json"), manifest);
    await writeFile(join(candidate, "publication-input.json"), `${JSON.stringify({
        format: "AXCAPPUBINPUT1",
        runtime: { source: "candidate/runtime.ts", target: "src/scene/new-capability.ts" },
        test: { source: "candidate/test.mjs", target: "tests/new-capability.test.mjs" },
        manifest: { source: "candidate/manifest.json", target: "validated/scene/selection/AX-NEW-001/capability.json" }
    }, null, 2)}\n`);
    await mkdir(join(root, "Documentation"), { recursive: true });
    await writeFile(join(root, "Documentation", "APPROVED_FUNCTIONS.md"), "# Approved\n\n| ID | Function | Status | Evidence |\n|---|---|---|---|\n");
    await writeFile(join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), `${JSON.stringify({
        schema: "axiom.validated-functions/v1", generatedFrom: ["Documentation/APPROVED_FUNCTIONS.md", "validated/**/capability.json"],
        explicitManifestCount: 0, workflowOrder: ["game", "scene", "asset", "data"],
        counts: { game: 0, scene: 0, asset: 0, data: 0 }, workflows: { game: [], scene: [], asset: [], data: [] }
    }, null, 2)}\n`);
    await writeFile(join(root, "production-modules.json"), `${JSON.stringify({
        modules: [], tested_foundations_not_in_production: []
    }, null, 2)}\n`);
    const preparation = await prepareCapabilityPublication(root, value.requestId);
    if (prepareOnlyExperimental)
        return { root, requestId: value.requestId, runtime, preparation };
    const publicationText = await readFile(join(candidate, "publication.json"), "utf8");
    const contract = "contract passed\n", benchmark = "benchmark passed\n";
    await writeFile(join(candidate, "evidence", "contract.txt"), contract);
    await writeFile(join(candidate, "evidence", "benchmark.txt"), benchmark);
    const creation = JSON.parse(await readFile(join(root, "capability-requests", value.requestId, "0001-request-created.json"), "utf8"));
    let approval = {
        format: "AXCAPEVID1", requestId: value.requestId, contractId: "AX-NEW-001", exportName: "newCapability", version: "1.0.0",
        requestHash: creation.requestHash,
        gates: { governance: "passed", contract: "passed", failureRollback: "passed", determinism: "passed", playIsolation: "passed",
            standalone: "passed", compatibility: "passed", accessibility: "not-applicable", securityLicense: "passed" },
        artifacts: [{ kind: "publication", path: "publication.json", sha256: digest(publicationText) },
            { kind: "contract", path: "evidence/contract.txt", sha256: digest(contract) },
            { kind: "benchmark", path: "evidence/benchmark.txt", sha256: digest(benchmark) }],
        benchmark: { regressionPercent: 0, tolerancePercent: 5, baselineChangeReceiptHash: null }
    };
    if (evidenceVersion === 2) {
        const descriptorBytes = await readFile(join(candidate, "candidate.json")), descriptorHash
        = digest(descriptorBytes), prefix = `experiments/candidates/${value.requestId}/`, gateNames = ["accessibility", "compatibility", "contract",
            "determinism", "failureRollback", "governance", "playIsolation", "securityLicense", "standalone"], gates = [];
        await mkdir(join(candidate, "evidence", "gates"), { recursive: true });
        for (const gate of gateNames) {
            let receipt;
            if (gate === "accessibility")
                receipt = { format: "AXCAPGATEWAIVER1", gate, status: "not-applicable",
                    subject: { kind: "capability-request", subjectId: value.requestId, subjectSha256: descriptorHash,
                        contractIds: ["AX-NEW-001"] } };
            else {
                const stdout
                = `${gate} passed\n`, stderr = "", stdoutPath = `evidence/gates/${gate}.stdout.txt`, stderrPath = `evidence/gates/${gate}.stderr.txt`;
                await writeFile(join(candidate, stdoutPath), stdout);
                await writeFile(join(candidate, stderrPath), stderr);
                const subject = { kind: "capability-request", subjectId: value.requestId, subjectSha256: descriptorHash,
                    contractIds: ["AX-NEW-001"] }, invocation = { runner: "node-test", argv: ["candidate/test.mjs"], cwd: ".",
                    timeoutMs: 120000 }, environment = { runtime: "node", dependencyLockSha256: "d".repeat(64) }, inputs = [
                    { kind: "implementation", path: "candidate/runtime.ts", sha256: digest(runtime) },
                    { kind: "test", path: "candidate/test.mjs", sha256: digest(evidenceTest) }
                ], outputs = {
                    stdoutSha256: digest(stdout), stderrSha256: digest(stderr), artifacts: [
                        { kind: "stdout", path: stdoutPath, sha256: digest(stdout) },
                        { kind: "stderr", path: stderrPath, sha256: digest(stderr) }
                    ]
                }, executionKey = digest(JSON.stringify({ subject, invocation, environment, inputs }));
                receipt = { format: "AXCAPGATEEXEC1", gate, rationale: `${gate} candidate evidence passed in the isolated fixture.`,
                    subject, invocation, environment, inputs, outputs, result: { status: "passed", exitCode: 0,
                        startedAt: "2026-08-23T04:04:00Z", finishedAt: "2026-08-23T04:04:01Z" }, executionKey,
                    resultHash: digest(JSON.stringify({ executionKey, outputs, status: "passed", exitCode: 0 })) };
            }
            const receiptPath = `evidence/gates/${gate}.json`, receiptBytes = `${JSON.stringify(receipt, null, 2)}\n`;
            await writeFile(join(candidate, receiptPath), receiptBytes);
            gates.push({ gate,
                status: gate === "accessibility" ? "not-applicable" : "passed", receipt: { path: receiptPath, sha256: digest(receiptBytes) } });
        }
        const baseline = "100\n", result = "102\n", benchmarkStdout = "benchmark passed\n";
        await writeFile(join(candidate, "evidence", "baseline.txt"), baseline);
        await writeFile(join(candidate, "evidence", "result.txt"), result);
        await writeFile(join(candidate, "evidence", "benchmark.stdout.txt"), benchmarkStdout);
        const benchmarkReceipt = { format: "AXCAPBENCH1", subject: { kind: "capability-request", requestId: value.requestId,
                contractId: "AX-NEW-001", publicationSha256: digest(publicationText) }, metric: { name: "latency", unit: "us",
                warmupCount: 10, sampleCount: 30 }, execution: { runner: "node-benchmark", argv: ["candidate/benchmark.mjs"],
                environment: { runtime: "node" }, stdout: { path: `${prefix}evidence/benchmark.stdout.txt`, sha256: digest(benchmarkStdout) } },
            baseline: { path: `${prefix}evidence/baseline.txt`, sha256: digest(baseline) },
            result: { path: `${prefix}evidence/result.txt`, sha256: digest(result) },
            decision: { regressionPercent: 2,
                tolerancePercent: 5, status: "passed" }, authorization: null }, benchmarkReceiptBytes = `${JSON.stringify(benchmarkReceipt, null, 2)}\n`;
        await writeFile(join(candidate, "evidence", "benchmark-receipt.json"), benchmarkReceiptBytes);
        const authorization = { format: "AXCAPCANDAUTH1", decision: "approved", reviewerIndependence: "passed",
            reviewer:
            { actorId: "independent-approver" }, producerActorId: "game-builder" }, authorizationBytes = `${JSON.stringify(authorization, null, 2)}\n`;
        await writeFile(join(candidate, "evidence", "authorization.json"), authorizationBytes);
        const stagedManifestHash = digest(manifest), bundle = { format: "AXCAPCANDBUNDLE1", requestId: value.requestId,
            manifests: [{ contractId: "AX-NEW-001", sha256: stagedManifestHash }],
            gateReceipts: gates.map(gate => ({ gate: gate.gate, sha256: gate.receipt.sha256 })) }, bundleBytes = `${JSON.stringify(bundle, null, 2)}\n`;
        await writeFile(join(candidate, "evidence", "bundle.json"), bundleBytes);
        const review = { format: "AXCAPCANDREVIEW1", batchId: value.requestId, contractIds: ["AX-NEW-001"],
            bundle: { path: `${prefix}evidence/bundle.json`, sha256: digest(bundleBytes) }, reviewer: { actorId: "independent-approver" },
            producerActorId: "game-builder", decision: "approved", rationale: "All isolated candidate evidence passed independent review.",
            reviewedAt: "2026-08-23T04:05:00Z", policyVersion: "AXCAP-POLICY-2",
            authorization: {
                path: `${prefix}evidence/authorization.json`, sha256: digest(authorizationBytes)
            } }, reviewBytes = `${JSON.stringify(review, null, 2)}\n`;
        await writeFile(join(candidate, "evidence", "review.json"), reviewBytes);
        approval = { format: "AXCAPEVID2", requestId: value.requestId, contractId: "AX-NEW-001", exportName: "newCapability",
            version: "1.0.0", requestHash: creation.requestHash, artifacts: [
                { kind: "publication", path: "publication.json", sha256: digest(publicationText) },
                { kind: "implementation", path: "candidate/runtime.ts", sha256: digest(runtime) },
                { kind: "test", path: "candidate/test.mjs", sha256: digest(evidenceTest) },
                { kind: "manifest", path: "candidate/manifest.json", sha256: stagedManifestHash },
                { kind: "contract", path: "evidence/contract.txt", sha256: digest(contract) },
                { kind: "benchmark", path: "evidence/benchmark.txt", sha256: digest(benchmark) }
            ], gates,
            benchmark: { classification: "hot", receipt: { path: "evidence/benchmark-receipt.json", sha256: digest(benchmarkReceiptBytes) } },
            review: { receipt: { path: "evidence/review.json", sha256: digest(reviewBytes) } } };
    }
    await writeFile(join(candidate, "evidence", "approval.json"), `${JSON.stringify(approval, null, 2)}\n`);
    const evidence = await verifyCapabilityCandidateEvidence(root, value.requestId);
    await approveCapabilityCandidate(root, value.requestId, {
        sequence: 5, to: "approved", actor: "independent-approver", timestamp: "2026-08-23T04:05:00Z",
        rationale: "All publication evidence passed.", artifactHash: evidence.artifactHash, evidenceHashes: evidence.evidenceHashes,
        policyVersion: "AXCAP-POLICY-1"
    });
    return { root, requestId: value.requestId, runtime, preparation };
}
test("TOOL-CAP-010 publishes the complete reviewed capability set and receipt", async () => {
    const fixture = await approvedFixture();
    try {
        const receipt = await publishApprovedCapability(fixture.root, fixture.requestId);
        assert.equal(receipt.contractId, "AX-NEW-001");
        assert.equal(await readFile(join(fixture.root, "src", "scene", "new-capability.ts"), "utf8"), fixture.runtime);
        assert.equal(receipt.files.length, 9);
        assert.match(await readFile(join(fixture
            .root, "validated", "scene", "selection", "AX-NEW-001", "evidence.json"), "utf8"), /axiom\.validated-capability-evidence\/v1/u);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-008/010 publish a newly requested hot capability through evidence-v2", async () => {
    const fixture = await approvedFixture(2);
    try {
        const receipt = await publishApprovedCapability(fixture.root, fixture.requestId), evidencePath = receipt.files
            .find(file => file.target.endsWith("/evidence.json")).target, evidence = JSON.parse(await readFile(join(fixture.root, evidencePath), "utf8"));
        assert.equal(evidence.schema, "axiom.validated-capability-evidence/v2");
        assert.equal(evidence.review.kind, "candidate-approval");
        assert.equal(evidence.benchmark.classification, "hot");
        assert.equal(evidence.gates.length, 9);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-029 issues Project-bound authorization from exact published production evidence", async () => {
    const fixture = await approvedFixture(), projectId = "019d0000-0000-7000-8000-000000000009";
    try {
        const publication = await publishApprovedCapability(fixture
            .root, fixture.requestId), authorization = await createProjectCapabilityAdoptionAuthorization(fixture.root, fixture.requestId, projectId);
        assert.equal(authorization.format, "AXPROJECTCAPADOPT1");
        assert.equal(authorization.projectId, projectId);
        assert.equal(authorization.publicationHash, publication.publicationHash);
        assert.match(authorization.evidenceHash, /^[a-f0-9]{64}$/u);
        assert.match(authorization.externalLockHash, /^[a-f0-9]{64}$/u);
        await writeFile(join(fixture.root, "src", "scene", "new-capability.ts"), "tampered\n");
        await assert.rejects(createProjectCapabilityAdoptionAuthorization(fixture.root, fixture.requestId, projectId), /stale/u);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-013 generates every shared publication derivative before independent approval", async () => {
    const fixture = await approvedFixture();
    try {
        assert.equal(fixture.preparation.format, "AXCAPPREP1");
        assert.deepEqual(fixture
            .preparation.files.map(file => file.kind), ["runtime", "test", "manifest", "facade", "registry", "catalog", "import-map", "allowlist"]);
        assert.match(await readFile(join(fixture
            .root, "experiments", "candidates", fixture.requestId, "publication", "registry.md"), "utf8"), /AX-NEW-001.*newCapability.*APPROVED/);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-013 stages an experimental candidate before gates without publishing production", async () => {
    const fixture = await approvedFixture(1, true);
    try {
        assert.equal(fixture.preparation.format, "AXCAPPREP1");
        await assert.rejects(readFile(join(fixture.root, "src", "scene", "new-capability.ts")), /ENOENT/u);
        assert.equal(JSON
            .parse(await readFile(join(fixture.root, "capability-requests", fixture.requestId, "transition-0003.json"), "utf8")).to, "experimental");
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-010 refuses a concurrent publisher before changing production", async () => {
    const fixture = await approvedFixture();
    try {
        const lock = join(fixture.root, ".axiom", "locks", "capability-publication.lock");
        await mkdir(lock, { recursive: true });
        await assert.rejects(() => publishApprovedCapability(fixture.root, fixture.requestId), /another capability publication is active/);
        await assert.rejects(() => readFile(join(fixture.root, "src", "scene", "new-capability.ts")), /ENOENT/);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-010 restores every prior target when final receipt publication fails", async () => {
    const fixture = await approvedFixture();
    try {
        const runtimePath = join(fixture.root, "src", "scene", "new-capability.ts"), prior = "prior runtime\n";
        await mkdir(join(fixture.root, "src", "scene"), { recursive: true });
        await writeFile(runtimePath, prior);
        const receiptPath = join(fixture.root, "capability-requests", fixture.requestId, "publication-receipt.json");
        await writeFile(receiptPath, "collision\n");
        await assert.rejects(() => publishApprovedCapability(fixture.root, fixture.requestId), /EEXIST/);
        assert.equal(await readFile(runtimePath, "utf8"), prior);
        await assert.rejects(() => readFile(join(fixture.root, "validated", "facades", "scene.mjs")), /ENOENT/);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-011 pins exact publication hashes and advances the project request to adopted", async () => {
    const fixture = await approvedFixture();
    try {
        const publication = await publishApprovedCapability(fixture.root, fixture.requestId);
        const receipt = await adoptPublishedCapability(fixture.root, fixture.requestId, "games/test-game", "game-builder", "2026-08-23T04:06:00Z");
        const lock = JSON.parse(await readFile(join(fixture.root, "games", "test-game", "axiom.capabilities.lock.json"), "utf8"));
        assert.equal(receipt.publicationHash, publication.publicationHash);
        assert.equal(lock.capabilities[0].contractId, "AX-NEW-001");
        assert.equal(lock.capabilities[0].version, "1.0.0");
        const state = await import("../tools/capability-request.mjs").then(module => module.readCapabilityRequestState(fixture.root, fixture.requestId));
        assert.equal(state.request.status, "adopted");
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-011 refuses adoption when any published file changed", async () => {
    const fixture = await approvedFixture();
    try {
        await publishApprovedCapability(fixture.root, fixture.requestId);
        await writeFile(join(fixture.root, "src", "scene", "new-capability.ts"), "tampered\n");
        await assert.rejects(() => adoptPublishedCapability(fixture
            .root, fixture.requestId, "games/test-game", "game-builder", "2026-08-23T04:06:00Z"), /published capability file is stale/);
        await assert.rejects(() => readFile(join(fixture.root, "games", "test-game", "axiom.capabilities.lock.json")), /ENOENT/);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-016/017 adopt one publication into two project-ID-bound v2 locks", async () => {
    const fixture = await approvedFixture(), projectA = "019d0000-0000-7000-8000-000000000001", projectB = "019d0000-0000-7000-8000-000000000002";
    try {
        await publishApprovedCapability(fixture.root, fixture.requestId);
        const first = await adoptPublishedCapabilityV2(fixture
            .root, fixture.requestId, "games/first", projectA, 0, "game-agent-a", "2026-08-23T05:00:00Z"), repeated = await adoptPublishedCapabilityV2(fixture
            .root, fixture.requestId, "games/first", projectA, 1, "game-agent-a", "2026-08-23T05:00:00Z"), second
            = await adoptPublishedCapabilityV2(fixture.root, fixture.requestId, "games/second", projectB, 0, "game-agent-b", "2026-08-23T05:01:00Z");
        assert.deepEqual(repeated, first);
        assert.equal(second.projectId, projectB);
        assert.equal(second.resultRevision, 1);
        for (const [slug, id] of [["first", projectA], ["second", projectB]]) {
            const lock
            = validateCapabilityProjectLockV2(JSON.parse(await readFile(join(fixture.root, "games", slug, "axiom.capabilities.lock.v2.json"), "utf8")));
            assert.equal(lock.projectId, id);
            assert.equal(lock.revision, 1);
            assert.equal(lock.capabilities.length, 1);
            assert.match(lock.capabilities[0].evidenceHash, /^[a-f0-9]{64}$/u);
        }
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-017 rejects stale project revisions and stale published evidence", async () => {
    const fixture = await approvedFixture(), projectId = "019d0000-0000-7000-8000-000000000003";
    try {
        const publication = await publishApprovedCapability(fixture.root, fixture.requestId);
        await adoptPublishedCapabilityV2(fixture.root, fixture.requestId, "games/fenced", projectId, 0, "game-agent", "2026-08-23T05:02:00Z");
        await assert.rejects(() => adoptPublishedCapabilityV2(fixture
            .root, fixture.requestId, "games/fenced", projectId, 0, "game-agent", "2026-08-23T05:03:00Z"), /revision is stale/u);
        const evidence = publication.files.find(file => file.target.endsWith("/evidence.json"));
        await writeFile(join(fixture.root, evidence.target), "changed\n");
        await assert.rejects(() => adoptPublishedCapabilityV2(fixture
            .root, fixture.requestId, "games/other", "019d0000-0000-7000-8000-000000000004", 0, "game-agent", "2026-08-23T05:04:00Z"), /stale/u);
    }
    finally {
        await rm(fixture.root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-018 restores prior files from an interrupted publication journal", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-capability-recovery-")), requestId = "AX-REQ-20260823-RECOVER",
    target = join(root, "src", "recover.ts"), prior = "prior\n", next = "next\n", lock = join(root, ".axiom", "locks", "capability-publication.lock");
    try {
        await mkdir(join(root, "src"), { recursive: true });
        await mkdir(lock, { recursive: true });
        await writeFile(target, prior);
        await rename(target, `${target}.axiom-${requestId}-0.bak`);
        await writeFile(target, next);
        await writeFile(join(lock, "owner.json"), JSON.stringify({ format: "AXCAPPUBLISHLOCK1", requestId,
            startedAt: "2026-08-23T05:05:00Z" }));
        await writeFile(join(lock, "transaction.json"), JSON.stringify({ format: "AXCAPPUBLISHJOURNAL1", requestId,
            files: Array.from({ length: 9 }, (_, index) => ({ target: index === 0 ? "src/recover.ts" : `src/missing-${index}.ts`,
                nextSha256: index === 0 ? digest(next) : "a".repeat(64), priorSha256: index === 0 ? digest(prior) : null })) }));
        const receipt = await recoverCapabilityPublication(root, requestId);
        assert.equal(receipt.outcome, "rolled-back");
        assert.equal(await readFile(target, "utf8"), prior);
        await assert.rejects(() => readFile(join(lock, "owner.json")), /ENOENT/u);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
