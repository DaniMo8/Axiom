import assert from "node:assert/strict";
import test from "node:test";
import { advanceGameplayRuntimeFrame, commitProductionSpawnsToWorld } from "../src/app/runtime-gameplay-coordinator.ts";
import { enqueueProductionJob } from "../src/gameplay/resource-production-queue.ts";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
import { createWorldSceneSession, destroyWorldSceneSession } from "../src/world/world-scene-session.ts";
const resource = "10000000000000000000000000000001", definition = "20000000000000000000000000000001",
asset = "30000000000000000000000000000001", producer = "40000000000000000000000000000001", job = "50000000000000000000000000000001";
const schemas = () => createComponentSchemaRegistry(Object.freeze([
    Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
            Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true }),
        ]) }),
    Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
            Object.freeze({ name: "positionX", type: "number" as const, required: true, defaultValue: 0, minimum: -100, maximum: 100 }),
            Object.freeze({ name: "positionY", type: "number" as const, required: true, defaultValue: 0, minimum: -100, maximum: 100 }),
            Object.freeze({ name: "positionZ", type: "number" as const, required: true, defaultValue: 0, minimum: -100, maximum: 100 }),
        ]) }),
]));
test("AX-APP-171/172 advance an authored production frame and atomically publish its spawn", () => {
    const initial = Object.freeze({ revision: 0, resources: Object.freeze([Object.freeze({ resourceId: resource, amount:
    1 })]), jobs: Object.freeze([]) }), queued = enqueueProductionJob(initial, Object.freeze({ id: definition, outputAssetId: asset, durationTicks: 1,
        costs: Object.freeze([Object.freeze({ resourceId: resource, amount: 1 })]) }),
        producer, job, 0, 1).state, frame = advanceGameplayRuntimeFrame(Object.freeze({ productionState: queued, tick: 1, completionBudget: 1,
        producerTransforms: Object.freeze([Object.freeze({ producerEntityId: producer,
                position: Object.freeze([2, 3, 4]) as readonly [
                    number,
                    number,
                    number
                ] })]), existingEntityIds: Object.freeze([]),
        navigationDispatch: null, deltaSeconds: 1, movementSpeed: 1, arrivalRadius: .1, fogWidth: 1, fogHeight: 1,
        fogBounds: Object.freeze({ minimumX: 0, minimumZ: 0, maximumX: 10, maximumZ: 10 }), priorFogCells: Object.freeze([0]),
        fogObservers: Object.freeze([]), selectedEntities: 0 }));
    assert.equal(frame.spawnBatch.spawns.length, 1);
    assert.equal(frame.ui.queuedJobs, 0);
    const registry = schemas(), document = validateWorldSceneDocument(registry, Object.freeze({
        sceneId: "019b86c7-4100-7000-8000-000000000001", revision: 0, entities: Object.freeze([]),
    })), session = createWorldSceneSession(registry, document, 4), committed = commitProductionSpawnsToWorld(session,
    frame.spawnBatch, Object.freeze([Object.freeze({ assetId: asset, name: "Produced Unit", components: Object.freeze([
                Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
                Object.freeze({ kind: "world.transform", version: 1,
                    payload: Object.freeze({ positionX: 0, positionY: 0, positionZ: 0 }) }),
            ]) })]));
    assert.equal(committed.entities.length, 1);
    const transform = committed.entities[0]!.components.find(value => value.kind === "world.transform")!.payload as Record<string, number>;
    assert.deepEqual([transform["positionX"], transform["positionY"], transform["positionZ"]], [2, 3, 4]);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-APP-172 contains missing templates before scene publication", () => {
    const registry = schemas(), document = validateWorldSceneDocument(registry, Object.freeze({
        sceneId: "019b86c7-4100-7000-8000-000000000001", revision: 0, entities: Object.freeze([]),
    })), session = createWorldSceneSession(registry, document, 2), batch = Object.freeze({ accepted: true, diagnostics: Object.freeze([]),
        spawns: Object.freeze([Object.freeze({ entityId: job, assetId: asset, producerEntityId: producer,
                position: Object.freeze([0, 0, 0]) as readonly [
                    number,
                    number,
                    number
                ] })]) });
    assert.throws(() => commitProductionSpawnsToWorld(session, batch, Object.freeze([Object.freeze({ assetId: definition, name: "Wrong",
            components: Object.freeze([]) })])), /missing/u);
    assert.equal(session.revision, 0);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
