import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { candidateAcknowledgeNavigation, candidateCommitNavigation, candidatePrepareNavigation,
    type CandidateNavigationPublication,
    type CandidateNavigationRequest, type CandidateNavigationResolution,
    type CandidateNavigationSnapshot } from "../experiments/project-navigation-candidate.ts";
import { candidateProjectMultiSelection, candidateProjectSelectionDescriptor }
    from "../experiments/project-selection-descriptor-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
const sceneId = frozen({ kind: "scene" as const, value: "01890f72-7b2c-6cc8-98c4-dc0c0c07398f" });
const requestId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07397f" });
const receiptId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07396f" });
const selection = candidateProjectSelectionDescriptor(frozen({ projectId, resourceId: sceneId, path: frozen([]),
    generation: 4, origin: "browser" as const, availability: "available" as const, unavailableReason: null }));
const multi = candidateProjectMultiSelection(frozen([selection]), selection.selectionKey, selection.selectionKey, 4);
const snapshot = (): CandidateNavigationSnapshot => frozen({ projectId, projectRevision: 8,
    routeRegistryGeneration: 3, selectionGeneration: 4, activeRouteId: "scene",
    activeDocumentId: sceneId, activeDocumentRevision: 2 });
const request = (source: CandidateNavigationRequest["source"] = "browser",
focusIntent: CandidateNavigationRequest["focusIntent"] = "resource-heading"): CandidateNavigationRequest => frozen({
    requestId, source, mode: "locate", projectId, expectedProjectRevision: 8, expectedRouteRegistryGeneration: 3,
    expectedSelectionGeneration: 4, routeId: "scene", documentId: sceneId, expectedDocumentRevision: 2,
    selection: multi, effects: frozen({ activateRoute: true, openDocument: true, reveal: true, select: true }),
    focusIntent, historyIntent: "push", returnTrailId: null
});
const resolution = (availability: CandidateNavigationResolution["availability"] = "ready"):
CandidateNavigationResolution => frozen({ availability, reasonCode: availability === "ready" ? null : "TARGET_MISSING",
    reason: availability === "ready" ? null : "Target is no longer available.", resolvedDocumentRevision: 2,
    focusTarget: availability !== "ready" ? null : frozen({ kind: "resource-heading" as const, projectId,
        routeId: "scene", resourceId: sceneId, propertyPath: frozen([]) }) });
const digest = async (bytes: Uint8Array): Promise<string> => createHash("sha256").update(bytes).digest("hex");
const publication = (outcome: CandidateNavigationPublication["outcome"] = "navigated"):
CandidateNavigationPublication => frozen({ outcome, receiptId, projectRevision: 8, routeId: "scene",
    selectionGeneration: outcome === "navigated" ? 5 : 4, diagnosticId: null });

test("preview owns exact fenced semantic navigation without mutating adapters", async () => {
    let calls = 0;
    const preview = await candidatePrepareNavigation(snapshot(), request(), value => {
        calls += 1;
        assert.equal(value.selection?.primaryKey, selection.selectionKey);
        return resolution();
    }, digest);
    assert.equal(calls, 1);
    assert.equal(preview.format, "AXNAVPREVIEW1");
    assert.match(preview.intentDigest, /^[0-9a-f]{64}$/u);
    assert.equal(preview.focusTarget?.kind, "resource-heading");
    assert.ok(Object.isFrozen(preview) && Object.isFrozen(preview.effects));
});

test("all independent authority fences reject before coordinator publication", async () => {
    const staleSnapshots = [
        frozen({ ...snapshot(), projectRevision: 9 }),
        frozen({ ...snapshot(), routeRegistryGeneration: 4 }),
        frozen({ ...snapshot(), selectionGeneration: 5 }),
        frozen({ ...snapshot(), projectId: frozen({ ...projectId, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07395f" }) })
    ];
    for (const stale of staleSnapshots)
        await assert.rejects(candidatePrepareNavigation(stale, request(), () => resolution(), digest), /stale/u);
    await assert.rejects(candidatePrepareNavigation(snapshot(), frozen({ ...request(), expectedDocumentRevision: 3 }),
        () => resolution(), digest), /document revision/u);
});

test("unavailable navigation retains exact IDs and cannot claim semantic focus", async () => {
    const preview = await candidatePrepareNavigation(snapshot(), request(), () => resolution("missing"), digest);
    assert.equal(preview.documentId.value, sceneId.value);
    assert.equal(preview.selection?.primaryKey, selection.selectionKey);
    assert.equal(preview.reasonCode, "TARGET_MISSING");
    assert.equal(preview.focusTarget, null);
    const receipt = candidateCommitNavigation(preview, snapshot(), frozen({
        publish: () => publication("unavailable"), lookup: () => null
    }));
    assert.equal(receipt.outcome, "unavailable");
    assert.equal(receipt.focusTarget, null);
    assert.equal(receipt.selection?.selections[0]?.resourceId.value, sceneId.value);
});

test("commit is atomic, single-use and recovers only a known authoritative outcome", async () => {
    const preview = await candidatePrepareNavigation(snapshot(), request(), () => resolution(), digest);
    let lookups = 0;
    const receipt = candidateCommitNavigation(preview, snapshot(), frozen({
        publish: () => { throw new Error("transport lost"); },
        lookup: value => {
            lookups += 1;
            assert.equal(value, preview.intentDigest);
            return publication();
        }
    }));
    assert.equal(lookups, 1);
    assert.equal(receipt.outcome, "navigated");
    assert.equal(receipt.focusTarget?.kind, "resource-heading");
    assert.throws(() => candidateCommitNavigation(preview, snapshot(), frozen({
        publish: () => publication(), lookup: () => null
    })), /consumed/u);
});

test("unknown coordinator outcome never retries the consumed preview", async () => {
    const preview = await candidatePrepareNavigation(snapshot(), request(), () => resolution(), digest);
    const coordinator = frozen({
        publish: () => { throw new Error("unknown outcome"); },
        lookup: () => null
    });
    assert.throws(() => candidateCommitNavigation(preview, snapshot(), coordinator), /unknown outcome/u);
    assert.throws(() => candidateCommitNavigation(preview, snapshot(), coordinator), /consumed/u);
});

test("programmatic agent selection preserves focus and UI/agent share one boundary", async () => {
    const agentRequest = request("agent", "preserve"), agentResolution = frozen({
        ...resolution(), focusTarget: null
    });
    const preview = await candidatePrepareNavigation(snapshot(), agentRequest, () => agentResolution, digest);
    const receipt = candidateCommitNavigation(preview, snapshot(), frozen({
        publish: () => publication(), lookup: () => null
    }));
    assert.equal(receipt.focusTarget, null);
    assert.equal(receipt.selection?.primaryKey, multi.primaryKey);
    assert.equal(receipt.routeId, "scene");
});

test("property focus is semantic, typed and bound to the primary resource", async () => {
    const propertyRequest = request("problem", "property-control"), propertyPath = frozen([
        frozen({ kind: "component", value: "01890f72-7b2c-6cc8-98c4-dc0c0c07391f" }),
        frozen({ kind: "field", value: "translation-x" })
    ]);
    const propertyResolution = frozen({ ...resolution(), focusTarget: frozen({ kind: "property-control" as const,
        projectId, routeId: "scene", resourceId: sceneId, propertyPath }) });
    const preview = await candidatePrepareNavigation(snapshot(), propertyRequest, () => propertyResolution, digest);
    assert.deepEqual(preview.focusTarget?.propertyPath, propertyPath);
    await assert.rejects(candidatePrepareNavigation(snapshot(), propertyRequest, () => frozen({
        ...propertyResolution, focusTarget: frozen({ ...propertyResolution.focusTarget, resourceId: requestId })
    }), digest), /shape/u);
});

test("bounded acknowledgements suppress adapter loops without changing receipt authority", async () => {
    const preview = await candidatePrepareNavigation(snapshot(), request(), () => resolution(), digest),
        receipt = candidateCommitNavigation(preview, snapshot(), frozen({
            publish: () => publication(), lookup: () => null
        })), subscribers = Array.from({ length: 65 }, (_, index) => frozen({
            kind: "receipt" as const,
            value: "01890f72-7b2c-7cc8-98c4-" + (0xdc0c0c070000 + index).toString(16)
        }));
    for (const subscriber of subscribers.slice(0, 64)) {
        const acknowledgement = candidateAcknowledgeNavigation(receipt, subscriber, 5);
        assert.equal(acknowledgement.intentDigest, receipt.intentDigest);
        assert.equal(acknowledgement.selectionGeneration, 5);
    }
    assert.throws(() => candidateAcknowledgeNavigation(receipt, subscribers[0]!, 5), /already acknowledged/u);
    assert.throws(() => candidateAcknowledgeNavigation(receipt, subscribers[64]!, 5), /capacity/u);
    assert.throws(() => candidateAcknowledgeNavigation(receipt, subscribers[64]!, 4), /stale/u);
    assert.throws(() => candidateAcknowledgeNavigation(frozen({ ...receipt }), subscribers[64]!, 5), /foreign/u);
});

test("hostile aliases, foreign selections, accessors and incompatible outcomes fail closed", async () => {
    const mutable = { ...request() };
    await assert.rejects(candidatePrepareNavigation(snapshot(), mutable as CandidateNavigationRequest,
        () => resolution(), digest), /request/u);
    const accessor = Object.freeze(Object.defineProperty({}, "requestId", { get: () => requestId, enumerable: true }));
    await assert.rejects(candidatePrepareNavigation(snapshot(), accessor as CandidateNavigationRequest,
        () => resolution(), digest), /request/u);
    await assert.rejects(candidatePrepareNavigation(snapshot(), frozen({ ...request(), selection: frozen({ ...multi }) }),
        () => resolution(), digest), /foreign/u);
    const preview = await candidatePrepareNavigation(snapshot(), request(), () => resolution(), digest);
    assert.throws(() => candidateCommitNavigation(preview, snapshot(), frozen({
        publish: () => publication("unavailable"), lookup: () => null
    })), /incompatible/u);
});

test("10,000 normal previews stay inside the provisional uncalibrated capacity ceiling", async () => {
    const start = performance.now();
    for (let index = 0; index < 10_000; index += 1)
        await candidatePrepareNavigation(snapshot(), request(), () => resolution(), digest);
    assert.ok(performance.now() - start <= 2_500);
});
