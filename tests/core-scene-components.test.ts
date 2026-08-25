import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry, validateSceneComponentRecord } from "../src/world/component-schema-registry.ts";
import { CORE_SCENE_COMPONENT_SCHEMAS, createCoreSceneComponentRecord } from "../src/world/core-scene-components.ts";

test("minimal native Scene schemas cover model, camera, light, collider, and spawn", () => {
    assert.deepEqual(CORE_SCENE_COMPONENT_SCHEMAS.map(value => value.kind),
        ["world.camera", "world.collider", "world.light", "world.model", "world.navigation-profile", "world.navigation-modifier",
            "world.physics-body", "world.physics-joint", "world.camera-rail", "world.lighting-probe", "world.scene-variant",
            "world.background-compile", "world.spawn"]);
    const registry = createComponentSchemaRegistry(CORE_SCENE_COMPONENT_SCHEMAS);
    try {
        for (const kind of CORE_SCENE_COMPONENT_SCHEMAS.map(value => value.kind)) {
            const record = createCoreSceneComponentRecord(kind as Parameters<typeof createCoreSceneComponentRecord>[0],
                kind === "world.model" ? Object.freeze({ assetId: "1".repeat(32) }) : Object.freeze({}));
            assert.equal(validateSceneComponentRecord(registry, record).known, true);
        }
    }
    finally { destroyComponentSchemaRegistry(registry); }
});

test("model and optional collider mesh use stable Asset IDs", () => {
    const model = createCoreSceneComponentRecord("world.model", Object.freeze({ assetId: "a".repeat(32) }));
    assert.equal((model.payload as Record<string, unknown>)["assetId"], "a".repeat(32));
    assert.throws(() => createCoreSceneComponentRecord("world.model", Object.freeze({ assetId: "Player Model" })), /Asset ID/u);
    assert.throws(() => createCoreSceneComponentRecord("world.collider", Object.freeze({ assetId: "missing" })), /Asset ID/u);
    const body = createCoreSceneComponentRecord("world.physics-body", Object.freeze({ motion: "dynamic", layer: "player",
        materialAssetId: "b".repeat(32), mass: 80, constraints: "lock-rotation-x,lock-rotation-z" }));
    const joint = createCoreSceneComponentRecord("world.physics-joint", Object.freeze({ jointType: "distance",
        connectedEntityId: "c".repeat(32), restLength: 2, compliance: .01, maximumForce: 5000 }));
    assert.equal((body.payload as Record<string, unknown>)["layer"], "player");
    assert.equal((joint.payload as Record<string, unknown>)["connectedEntityId"], "c".repeat(32));
    assert.throws(() => createCoreSceneComponentRecord("world.physics-joint", Object.freeze({ connectedEntityId: "Player" })), /Entity ID/u);
    const rail = createCoreSceneComponentRecord("world.camera-rail", Object.freeze({ viewport: "left", playerIndex: 1 }));
    const navigation = createCoreSceneComponentRecord("world.navigation-profile", Object.freeze({ profileId: "agent.large", radius: 1 }));
    assert.equal((rail.payload as Record<string, unknown>)["viewport"], "left");
    assert.equal((navigation.payload as Record<string, unknown>)["radius"], 1);
    assert.throws(() => createCoreSceneComponentRecord("world.lighting-probe", Object.freeze({ bakeAssetId: "missing" })), /Asset ID/u);
});
