import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { beginCapabilityLifecycleOperation,
completeCapabilityLifecycleOperation, readCapabilityLifecycleOperation } from "../tools/capability-lifecycle-operation.mjs";
import { publishCapabilityRequest, publishCapabilityTransition, readCapabilityRequestState } from "../tools/capability-request.mjs";
const authorization = Object.freeze({ format: "AXCAPAUTHZ1", allowed: true });
const intent = Object.freeze({ format: "AXCAPOPINTENT2", operationId: "12345678-1234-4123-8123-123456789abc",
    requestId: "AX-REQ-20260824-OPS1", action: "decline", expectedState: "requested", expectedSequence: 0,
    expectedEvidenceHash: "a".repeat(64), actorId: "local:reviewer", rationale: "Evidence does not meet the contract.",
    policyVersion: "AXCAP-POLICY-1", timestamp: "2026-08-24T00:00:00.000Z", targetState: "rejected",
    artifactHash: "a".repeat(64), evidenceHashes: Object.freeze([]), authorization, approvalEvidence: null });
test("AX-TOOL-CAP-026–028 journal one intent and replay one exact result", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-cap-op-"));
    try {
        await mkdir(join(root, "capability-requests", intent.requestId, "operations"), { recursive: true });
        assert.equal((await beginCapabilityLifecycleOperation(root, intent)).outcome, "new");
        const result = Object.freeze({ format: "AXCAPUIRESULT1", outcome: "complete",
            authorization, result: Object.freeze({ sequence: 1 }) });
        await completeCapabilityLifecycleOperation(root, intent.requestId, intent.operationId, result);
        assert.deepEqual((await readCapabilityLifecycleOperation(root, intent.requestId, intent.operationId)).result, result);
        assert.equal((await beginCapabilityLifecycleOperation(root, intent)).outcome, "complete");
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-026 rejects operation ID reuse with changed intent", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-cap-op-"));
    try {
        await mkdir(join(root, "capability-requests", intent.requestId, "operations"), { recursive: true });
        await beginCapabilityLifecycleOperation(root, intent);
        await assert.rejects(beginCapabilityLifecycleOperation(root, Object.freeze({ ...intent,
            rationale: "A different valid rejection rationale." })), /already used/u);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-026 serializes different operations and AX-TOOL-CAP-027 replays failure", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-cap-op-")), other = Object.freeze({ ...intent,
        operationId: "22345678-1234-4123-8123-123456789abc" });
    try {
        await mkdir(join(root, "capability-requests", intent.requestId, "operations"), { recursive: true });
        assert.equal((await beginCapabilityLifecycleOperation(root, intent)).outcome, "new");
        assert.equal((await beginCapabilityLifecycleOperation(root, other)).outcome, "busy");
        const failure = Object.freeze({ format: "AXCAPUIERROR1", operationId: intent.operationId,
            code: "request-stale", message: "The request changed while locking.", retryable: true,
            current: Object.freeze({ sequence: 1, state: "researched", evidenceHash: "c".repeat(64) }) });
        assert.equal((await completeCapabilityLifecycleOperation(root, intent.requestId, intent.operationId, failure)).outcome, "failed");
        assert.equal((await readCapabilityLifecycleOperation(root, intent.requestId, intent.operationId)).outcome, "failed");
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-028 reconciles an exact operation-bound transition after interruption", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-cap-op-")), request = { format: "AXCAPREQ1",
        requestId: intent.requestId, status: "requested", domain: "game", capability: "rules.test",
        requestedBy: { agent: "game-builder", projectId: "project:test", gameId: "game:test" },
        problem: "The game requires one reusable governed behavior for testing.", gameEvidence: ["game:test needs rule:test"],
        catalogSearches: ["rule test"], compositionAttempts: [{ capabilityIds: [], blockingConstraints: ["no-approved-match"],
                rationale: "The catalog search returned no approved behavior." }], contract: { signature: "testRule()",
            failurePolicy: "Return a typed failure.", determinism: "Identical input returns identical output." },
        effects: ["read:game.rules"], performance: { hotPath: false, budget: null,
            allocationPolicy: "The caller owns the frozen result." }, compatibility: ["AXIOM_API_1"],
        fallback: "Keep the authored fallback rule.", dependencies: [], plannedEvidence: ["contract"],
        provenance: { author: "game-builder", license: "project-owned" } };
    try {
        await publishCapabilityRequest(root, request, "2026-08-24T00:00:00.000Z");
        const state = await readCapabilityRequestState(root, intent.requestId), recoverable = Object.freeze({ ...intent,
            expectedEvidenceHash: state.creation.requestHash, artifactHash: state.creation.requestHash });
        assert.equal((await beginCapabilityLifecycleOperation(root, recoverable)).outcome, "new");
        await publishCapabilityTransition(root, intent.requestId, { sequence: 1, to: "rejected",
            operationId: intent.operationId, actor: intent.actorId, timestamp: intent.timestamp, rationale: intent.rationale,
            artifactHash: state.creation.requestHash, evidenceHashes: [], policyVersion: intent.policyVersion });
        const recovered = await readCapabilityLifecycleOperation(root, intent.requestId, intent.operationId);
        assert.equal(recovered.outcome, "complete");
        assert.equal(recovered.result.result.receipt.operationId, intent.operationId);
        assert.equal((await readCapabilityRequestState(root, intent.requestId)).transitions.length, 1);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
