import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry, validateSceneComponentRecord } from "../src/world/component-schema-registry.ts";
import { CORE_SCENE_COMPONENT_SCHEMAS, createCoreSceneComponentRecord } from "../src/world/core-scene-components.ts";

test("minimal native Scene schemas cover model, camera, light, collider, and spawn", () => {
    assert.deepEqual(CORE_SCENE_COMPONENT_SCHEMAS.map(value => value.kind),
        ["world.camera", "world.collider", "world.light", "world.model", "world.spawn"]);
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
});
