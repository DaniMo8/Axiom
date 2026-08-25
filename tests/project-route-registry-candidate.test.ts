import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { candidatePrepareNavigation, type CandidateNavigationRequest }
    from "../experiments/project-navigation-candidate.ts";
import { candidateCreateProjectNavigationResolver, candidateCreateProjectRouteIndex, candidateCreateRouteRegistry,
    candidateResolveRoute, type CandidateResourceRouteInput, type CandidateRouteDescriptorInput }
    from "../experiments/project-route-registry-candidate.ts";
import { candidateProjectMultiSelection, candidateProjectSelectionDescriptor }
    from "../experiments/project-selection-descriptor-candidate.ts";
import type { ProjectStableId } from "../src/project/project-domain-identity.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
const sceneId = frozen({ kind: "scene" as const, value: "01890f72-7b2c-6cc8-98c4-dc0c0c07398f" });
const requestId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07397f" });
const route = (routeId: "game" | "scene" | "asset" | "data", kinds: readonly string[],
legacyAliases: readonly string[] = frozen([])): CandidateRouteDescriptorInput => frozen({
    routeId, domain: routeId, viewId: routeId + "-workspace", acceptedResourceKinds: frozen([...kinds]),
    legacyAliases: frozen([...legacyAliases])
});
const routeInputs = frozen([
    route("game", frozen(["game-document"])),
    route("scene", frozen(["scene", "entity", "component"]), frozen(["world"])),
    route("asset", frozen(["asset"]), frozen(["assets"])),
    route("data", frozen(["data-schema", "data-record"]))
]);
const registry = candidateCreateRouteRegistry(3, routeInputs);
const entry = (resourceId: ProjectStableId = sceneId, availability: CandidateResourceRouteInput["availability"] = "ready"):
CandidateResourceRouteInput => frozen({ resourceId, documentId: sceneId, documentRevision: 2, routeId: "scene",
    availability, reasonCode: availability === "ready" ? null : "TARGET_UNAVAILABLE",
    reason: availability === "ready" ? null : "The target is unavailable.", displayLabel: "Level 1" });
const index = candidateCreateProjectRouteIndex(projectId, 8, registry, frozen([entry()]));
const selected = candidateProjectSelectionDescriptor(frozen({ projectId, resourceId: sceneId, path: frozen([]),
    generation: 4, origin: "browser" as const, availability: "available" as const, unavailableReason: null }));
const multi = candidateProjectMultiSelection(frozen([selected]), selected.selectionKey, selected.selectionKey, 4);
const request = (routeId = "scene"): CandidateNavigationRequest => frozen({
    requestId, source: "browser", mode: "locate", projectId, expectedProjectRevision: 8,
    expectedRouteRegistryGeneration: 3, expectedSelectionGeneration: 4, routeId, documentId: sceneId,
    expectedDocumentRevision: 2, selection: multi,
    effects: frozen({ activateRoute: true, openDocument: true, reveal: true, select: true }),
    focusIntent: "resource-heading", historyIntent: "push", returnTrailId: null
});
const snapshot = frozen({ projectId, projectRevision: 8, routeRegistryGeneration: 3, selectionGeneration: 4,
    activeRouteId: "scene", activeDocumentId: sceneId, activeDocumentRevision: 2 });
const digest = async (bytes: Uint8Array): Promise<string> => createHash("sha256").update(bytes).digest("hex");

test("registry exposes all canonical domains and only bounded legacy read aliases", () => {
    assert.deepEqual(registry.routes.map(value => value.routeId), ["game", "scene", "asset", "data"]);
    assert.equal(candidateResolveRoute(registry, "scene").usedLegacyAlias, false);
    assert.equal(candidateResolveRoute(registry, "world").route.routeId, "scene");
    assert.equal(candidateResolveRoute(registry, "assets").route.routeId, "asset");
    assert.throws(() => candidateResolveRoute(registry, "worlds"), /not registered/u);
    assert.throws(() => candidateCreateRouteRegistry(3, frozen([
        ...routeInputs.slice(0, 3), route("data", frozen(["data-schema"]), frozen(["world"]))
    ])), /bounded migration/u);
});

test("stable-ID resolver integrates with navigation without Project scans or name authority", async () => {
    const resolver = candidateCreateProjectNavigationResolver(registry, index),
        preview = await candidatePrepareNavigation(snapshot, request(), resolver, digest);
    assert.equal(preview.availability, "ready");
    assert.equal(preview.routeId, "scene");
    assert.equal(preview.focusTarget?.resourceId?.value, sceneId.value);
    await assert.rejects(candidatePrepareNavigation(snapshot, request("world"), resolver, digest), /canonical route/u);
});

test("unindexed and unavailable resources retain exact navigation identity", async () => {
    const missingIndex = candidateCreateProjectRouteIndex(projectId, 8, registry, frozen([])),
        missingPreview = await candidatePrepareNavigation(snapshot, request(),
            candidateCreateProjectNavigationResolver(registry, missingIndex), digest);
    assert.equal(missingPreview.availability, "missing");
    assert.equal(missingPreview.reasonCode, "TARGET_NOT_INDEXED");
    assert.equal(missingPreview.documentId.value, sceneId.value);
    const forbiddenIndex = candidateCreateProjectRouteIndex(projectId, 8, registry, frozen([entry(sceneId, "forbidden")])),
        forbiddenPreview = await candidatePrepareNavigation(snapshot, request(),
            candidateCreateProjectNavigationResolver(registry, forbiddenIndex), digest);
    assert.equal(forbiddenPreview.availability, "forbidden");
    assert.equal(forbiddenPreview.focusTarget, null);
});

test("registry and Project generation drift fail before resolution publication", async () => {
    const resolver = candidateCreateProjectNavigationResolver(registry, index);
    await assert.rejects(candidatePrepareNavigation(frozen({ ...snapshot, routeRegistryGeneration: 4 }),
        frozen({ ...request(), expectedRouteRegistryGeneration: 4 }), resolver, digest), /stale/u);
    const revisionNineIndex = candidateCreateProjectRouteIndex(projectId, 9, registry, frozen([entry()]));
    await assert.rejects(candidatePrepareNavigation(snapshot, request(),
        candidateCreateProjectNavigationResolver(registry, revisionNineIndex), digest), /stale/u);
});

test("route index rejects duplicate IDs, wrong kinds, aliases and hostile labels", () => {
    assert.throws(() => candidateCreateProjectRouteIndex(projectId, 8, registry, frozen([entry(), entry()])), /duplicate/u);
    const assetId = frozen({ kind: "asset" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07395f" });
    assert.throws(() => candidateCreateProjectRouteIndex(projectId, 8, registry, frozen([entry(assetId)])), /does not accept/u);
    assert.throws(() => candidateCreateProjectRouteIndex(projectId, 8, registry, frozen([
        frozen({ ...entry(), routeId: "world" })
    ])), /vocabulary/u);
    assert.throws(() => candidateCreateProjectRouteIndex(projectId, 8, registry, frozen([
        frozen({ ...entry(), displayLabel: "Spoof\u202e" })
    ])), /display label/u);
});

test("100,000 indexed stable-ID resolutions stay within provisional capacity", () => {
    const entries = Array.from({ length: 10_000 }, (_, indexValue): CandidateResourceRouteInput => {
        const resourceId = frozen({ kind: "entity" as const,
            value: "01890f72-7b2c-6cc8-98c4-" + (0xdc0c10000000 + indexValue).toString(16) });
        return entry(resourceId);
    }), largeIndex = candidateCreateProjectRouteIndex(projectId, 8, registry, frozen(entries)),
        resolver = candidateCreateProjectNavigationResolver(registry, largeIndex),
        requests = entries.map(indexed => {
            const target = candidateProjectSelectionDescriptor(frozen({
                projectId, resourceId: indexed.resourceId, path: frozen([]), generation: 4, origin: "agent" as const,
                availability: "available" as const, unavailableReason: null
            })), targetMulti = candidateProjectMultiSelection(frozen([target]), target.selectionKey, target.selectionKey, 4);
            return frozen({ ...request(), selection: targetMulti, focusIntent: "preserve" as const });
        }), start = performance.now();
    for (let indexValue = 0; indexValue < 100_000; indexValue += 1) {
        resolver(requests[indexValue % requests.length]!);
    }
    assert.ok(performance.now() - start <= 4_000);
});
