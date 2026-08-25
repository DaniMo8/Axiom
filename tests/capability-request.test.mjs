import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { approveCapabilityCandidate,
composeCapabilityEvidenceComparison, publishCapabilityRequest, publishCapabilityTransition, readCapabilityRequestState, scaffoldCapabilityCandidate,
transitionCapabilityRequest, validateCapabilityRequest, verifyCapabilityCandidateEvidence } from "../tools/capability-request.mjs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateValidatedCapabilityCompositions } from "../tools/capability-discovery.mjs";
function request() {
    return {
        format: "AXCAPREQ1", requestId: "AX-REQ-20260823-PATH01", status: "requested", domain: "scene", capability: "navigation.path-query",
        requestedBy: { agent: "game-builder", projectId: "project:sample", gameId: "game:sample" },
        problem: "Characters need deterministic paths through authored walkable areas.",
        gameEvidence: ["scene:arena requires actor:guard to reach marker:exit"],
        catalogSearches: ["navigation path", "walkable route"],
        compositionAttempts: [{ capabilityIds: [], blockingConstraints: ["no-approved-match"],
                rationale: "Neither recorded search returned an approved path-query composition." }],
        contract: {
            signature: "queryPath(sceneId, start, goal)",
            failurePolicy: "Return typed unreachable findings.",
            determinism: "Same scene revision and inputs produce the same route."
        },
        effects: ["read:scene.navigation"],
        performance: {
            hotPath: true,
            budget: "p95 <= 0.5 ms for the representative corpus",
            allocationPolicy: "Caller owns the frozen result; no retained references."
        },
        compatibility: ["AXIOM_API_1"], fallback: "Use an authored waypoint route until approval.", dependencies: ["AX-NAV-001"],
        plannedEvidence: ["contract", "failure", "play-isolation", "standalone-export", "benchmark"],
        provenance: { author: "game-builder", license: "project-owned" }
    };
}
test("TOOL-CAP-001 canonicalizes and freezes a complete capability request", () => {
    const input = request(), result = validateCapabilityRequest(input);
    assert.equal(result.requestId, input.requestId);
    assert.equal(result.performance.hotPath, true);
    assert.ok(Object.isFrozen(result));
    assert.ok(Object.isFrozen(result.contract));
    assert.ok(Object.isFrozen(result.plannedEvidence));
});
test("AX-TOOL-CAP-019 compares artifacts, gates and benchmark evidence without mutation", () => {
    const gates = { governance: "passed", contract: "passed", failureRollback: "passed", determinism: "passed",
        playIsolation: "passed", standalone: "passed", compatibility: "passed", accessibility: "not-applicable",
        securityLicense: "passed" }, benchmark = { regressionPercent: 1, tolerancePercent: 5, baselineChangeReceiptHash: null }, current
        = { artifacts: [{ kind: "test", path: "old.test.ts", sha256: "a".repeat(64) }], gates, benchmark }, proposed = { artifacts: [{ kind: "test",
                path: "new.test.ts", sha256: "b".repeat(64) }], gates, benchmark }, comparison = composeCapabilityEvidenceComparison(current, proposed);
    assert.equal(comparison.format, "AXCAPCOMPARE1");
    assert.equal(comparison.risk, "medium");
    assert.equal(comparison.changedArtifactCount, 2);
    assert.ok(Object.isFrozen(comparison.artifacts));
    assert.equal(current.artifacts[0].path, "old.test.ts");
});
test("AX-TOOL-CAP-019 surfaces gate failure as critical and rejects duplicate artifacts", () => {
    const gates = { governance: "failed" }, benchmark = { regressionPercent: 0, tolerancePercent: 0 }, artifact = {
        kind: "test", path: "test.ts", sha256: "c".repeat(64)
    };
    assert.equal(composeCapabilityEvidenceComparison(null, { artifacts: [artifact], gates, benchmark }).risk, "critical");
    assert.throws(() => composeCapabilityEvidenceComparison(null, { artifacts: [artifact, artifact], gates, benchmark }), /duplicated/u);
});
test("TOOL-CAP-001 rejects ambiguous ownership, schema drift, duplicate evidence and unbudgeted hot paths", () => {
    assert.throws(() => validateCapabilityRequest({ ...request(), domain: "engine" }), /domain/);
    assert.throws(() => validateCapabilityRequest({ ...request(), surprise: true }), /unknown field/);
    assert.throws(() => validateCapabilityRequest({ ...request(), gameEvidence: ["same", "same"] }), /duplicates/);
    assert.throws(() => validateCapabilityRequest({ ...request(), catalogSearches: [] }), /prove discovery/);
    assert.throws(() => validateCapabilityRequest({ ...request(), compositionAttempts: [{ capabilityIds: [],
                blockingConstraints: ["signature"], rationale: "No capability was selected for this attempt." }] }), /blocking constraints/);
    assert.throws(() => validateCapabilityRequest({ ...request(), performance: { hotPath: true, budget: null, allocationPolicy: "none" } }), /budget/);
});
test("TOOL-CAP-002 emits an immutable append-only transition receipt", () => {
    const result = transitionCapabilityRequest(request(), {
        sequence: 1,
        to: "researched",
        actor: "capability-researcher",
        timestamp: "2026-08-23T02:00:00.000Z",
        rationale: "Primary-source and current-engine alternatives have been recorded.",
        artifactHash: "a".repeat(64),
        evidenceHashes: ["b".repeat(64)],
        policyVersion: "AXCAP-POLICY-1"
    });
    assert.equal(result.request.status, "researched");
    assert.equal(result.receipt.from, "requested");
    assert.equal(request().status, "requested");
    assert.ok(Object.isFrozen(result.receipt));
});
test("TOOL-CAP-002 rejects skipped states, mutable hashes and self-approval", () => {
    const base = {
        sequence: 1, actor: "reviewer", timestamp: "2026-08-23T02:00:00Z", rationale: "Evidence reviewed.",
        artifactHash: "a".repeat(64), evidenceHashes: ["b".repeat(64)], policyVersion: "AXCAP-POLICY-1"
    };
    assert.throws(() => transitionCapabilityRequest(request(), { ...base, to: "approved" }), /not permitted/);
    assert.throws(() => transitionCapabilityRequest(request(), { ...base, to: "researched", artifactHash: "mutable" }), /SHA-256/);
    const verified = { ...request(), status: "verified" };
    assert.throws(() => transitionCapabilityRequest(verified, { ...base, to: "approved", actor: "game-builder" }), /cannot approve/);
});
test("TOOL-CAP-002 permits append-only approval revocation back to experimental evidence", () => {
    const result = transitionCapabilityRequest({ ...request(), status: "approved" }, {
        sequence: 6, to: "experimental", actor: "publication-preflight", timestamp: "2026-08-24T01:30:00Z",
        rationale: "Canonical publication preflight rejected the reviewed manifest before production mutation.",
        artifactHash: "c".repeat(64), evidenceHashes: ["d".repeat(64)], policyVersion: "AXCAP-POLICY-2"
    });
    assert.equal(result.request.status, "experimental");
    assert.equal(result.receipt.from, "approved");
});
test("TOOL-CAP-004 transactionally publishes a request and immutable creation receipt", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-request-"));
    try {
        const search = query => ({ format: "AXCAPSEARCH1", query, domain: "scene", catalogHash: "c".repeat(64),
            totalMatches: 0, matches: [] });
        const discovery = { format: "AXCAPDISC1", requestId: request().requestId, catalogHash: "c".repeat(64),
            searches: request().catalogSearches.map(search) };
        discovery.composition = evaluateValidatedCapabilityCompositions(request().requestId, discovery.searches, request().compositionAttempts);
        const receipt = await publishCapabilityRequest(root, request(), "2026-08-23T03:00:00.000Z", discovery);
        const directory = join(root, "capability-requests", request().requestId);
        const stored = JSON.parse(await readFile(join(directory, "request.json"), "utf8"));
        const storedReceipt = JSON.parse(await readFile(join(directory, "0001-request-created.json"), "utf8"));
        const storedDiscovery = JSON.parse(await readFile(join(directory, "0000-catalog-discovery.json"), "utf8"));
        assert.equal(stored.requestId, request().requestId);
        assert.deepEqual(storedReceipt, receipt);
        assert.deepEqual(storedDiscovery, discovery);
        assert.match(receipt.requestHash, /^[a-f0-9]{64}$/u);
        assert.match(receipt.discoveryHash, /^[a-f0-9]{64}$/u);
        assert.equal(receipt.compositionEvidenceHash, discovery.composition.evidenceHash);
        const forged = structuredClone(discovery);
        forged.composition.evidenceHash = "d".repeat(64);
        const second = { ...request(), requestId: "AX-REQ-20260823-PATH02" };
        forged.requestId = second.requestId;
        forged.composition.requestId = second.requestId;
        await assert.rejects(() => publishCapabilityRequest(root, second, "2026-08-23T03:00:01Z", forged), /stale/);
        await assert.rejects(() => publishCapabilityRequest(root, request(), "2026-08-23T03:00:01Z"), /already exists/);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-005 scaffolds only a hash-linked isolated candidate", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-candidate-"));
    try {
        await publishCapabilityRequest(root, request(), "2026-08-23T03:00:00Z");
        const receipt = await scaffoldCapabilityCandidate(root, request().requestId, "2026-08-23T03:01:00Z");
        const candidatePath = join(root, "experiments", "candidates", request().requestId, "candidate.json");
        const candidate = JSON.parse(await readFile(candidatePath, "utf8"));
        assert.equal(candidate.productionImportable, false);
        assert.equal(candidate.requestHash, receipt.requestHash);
        assert.equal(candidate.domain, "scene");
        await assert.rejects(() => scaffoldCapabilityCandidate(root, request().requestId, "2026-08-23T03:02:00Z"), /already exists/);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-006 persists and replays an append-only lifecycle chain", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-transition-"));
    const decision = (sequence, to) => ({
        sequence, to, actor: "capability-reviewer", timestamp: `2026-08-23T03:0${sequence}:00Z`, rationale: `${to} gate passed.`,
        artifactHash: String(sequence).repeat(64), evidenceHashes: ["e".repeat(64)], policyVersion: "AXCAP-POLICY-1"
    });
    try {
        await publishCapabilityRequest(root, request(), "2026-08-23T03:00:00Z");
        const researched = await publishCapabilityTransition(root, request().requestId, decision(1, "researched"));
        assert.equal(researched.request.status, "researched");
        const contracted = await publishCapabilityTransition(root, request().requestId, decision(2, "contracted"));
        assert.equal(contracted.receipt.from, "researched");
        const state = await readCapabilityRequestState(root, request().requestId);
        assert.equal(state.request.status, "contracted");
        assert.equal(state.initialRequest.status, "requested");
        assert.equal(state.transitions.length, 2);
        assert.ok(Object.isFrozen(state.transitions));
        await assert.rejects(() => publishCapabilityTransition(root, request().requestId, decision(2, "experimental")), /sequence must be 3/);
        const receipt = JSON.parse(await readFile(join(root, "capability-requests", request().requestId, "transition-0002.json"), "utf8"));
        assert.equal(receipt.to, "contracted");
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-006 rejects a modified historical transition before appending", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-transition-tamper-"));
    try {
        await publishCapabilityRequest(root, request(), "2026-08-23T03:00:00Z");
        const first = {
            sequence: 1, to: "researched", actor: "reviewer", timestamp: "2026-08-23T03:01:00Z", rationale: "Research passed.",
            artifactHash: "a".repeat(64), evidenceHashes: ["b".repeat(64)], policyVersion: "AXCAP-POLICY-1"
        };
        await publishCapabilityTransition(root, request().requestId, first);
        const path = join(root, "capability-requests", request().requestId, "transition-0001.json");
        const receipt = JSON.parse(await readFile(path, "utf8"));
        receipt.from = "verified";
        await writeFile(path, JSON.stringify(receipt));
        await assert.rejects(() => publishCapabilityTransition(root, request().requestId, { ...first, sequence: 2, to: "contracted" }), /chain is invalid/);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-008/009 verify exact gates and independently approve hashed candidate evidence", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-approval-"));
    try {
        await publishCapabilityRequest(root, request(), "2026-08-23T03:00:00Z");
        await scaffoldCapabilityCandidate(root, request().requestId, "2026-08-23T03:00:01Z");
        const states = ["researched", "contracted", "experimental", "verified"];
        for (const [index, to] of states.entries())
            await publishCapabilityTransition(root, request().requestId, {
                sequence: index + 1, to, actor: "capability-worker", timestamp: `2026-08-23T03:0${index + 1}:00Z`,
                rationale: `${to} gate passed.`, artifactHash: String(index + 1).repeat(64), evidenceHashes: ["d".repeat(64)],
                policyVersion: "AXCAP-POLICY-1"
            });
        const evidenceDirectory = join(root, "experiments", "candidates", request().requestId, "evidence");
        await mkdir(evidenceDirectory, { recursive: true });
        const publication = {
            format: "AXCAPPUB1", requestId: request().requestId, contractId: "AX-NAV-999", exportName: "queryPath",
            version: "1.0.0", domain: "scene", files: []
        };
        const publicationText = `${JSON.stringify(publication, null, 2)}\n`;
        const candidateRoot = join(root, "experiments", "candidates", request().requestId);
        await writeFile(join(candidateRoot, "publication.json"), publicationText);
        const artifacts = [{ kind: "publication", path: "publication.json",
                sha256: createHash("sha256").update(publicationText).digest("hex") }];
        for (const kind of request().plannedEvidence) {
            const content = `${kind} evidence\n`, path = `${kind}.txt`;
            await writeFile(join(evidenceDirectory, path), content);
            artifacts.push({ kind, path: `evidence/${path}`, sha256: createHash("sha256").update(content).digest("hex") });
        }
        const creation = JSON.parse(await readFile(join(root, "capability-requests", request().requestId, "0001-request-created.json"), "utf8"));
        const approval = {
            format: "AXCAPEVID1", requestId: request().requestId, contractId: "AX-NAV-999", exportName: "queryPath",
            version: "1.0.0", requestHash: creation.requestHash,
            gates: { governance: "passed", contract: "passed", failureRollback: "passed", determinism: "passed",
                playIsolation: "passed", standalone: "passed", compatibility: "passed", accessibility: "not-applicable",
                securityLicense: "passed" },
            artifacts,
            benchmark: { regressionPercent: 1, tolerancePercent: 5, baselineChangeReceiptHash: null }
        };
        await writeFile(join(evidenceDirectory, "approval.json"), `${JSON.stringify(approval, null, 2)}\n`);
        approval.benchmark.regressionPercent = 9;
        await writeFile(join(evidenceDirectory, "approval.json"), `${JSON.stringify(approval, null, 2)}\n`);
        await assert.rejects(() => verifyCapabilityCandidateEvidence(root, request().requestId), /performance regression/);
        approval.benchmark.regressionPercent = 1;
        await writeFile(join(evidenceDirectory, "approval.json"), `${JSON.stringify(approval, null, 2)}\n`);
        const evidence = await verifyCapabilityCandidateEvidence(root, request().requestId);
        const result = await approveCapabilityCandidate(root, request().requestId, {
            sequence: 5, to: "approved", actor: "independent-approver", timestamp: "2026-08-23T03:05:00Z",
            rationale: "Every independent approval gate passed.", artifactHash: evidence.artifactHash,
            evidenceHashes: evidence.evidenceHashes, policyVersion: "AXCAP-POLICY-1"
        });
        assert.equal(result.transition.request.status, "approved");
        assert.equal(result.evidence.contractId, "AX-NAV-999");
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
