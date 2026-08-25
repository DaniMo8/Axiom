import assert from "node:assert/strict";
import test from "node:test";
import { prepareWorldSpawnEffectLane } from "../src/gameplay/world-spawn-effect-lane.ts";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { createWorldSceneSession, destroyWorldSceneSession, readWorldSceneSessionDocument } from "../src/world/world-scene-session.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
const id = "00000001-0000-4000-8000-000000000000", field = (name: string, value: boolean
| number) => Object.freeze({ name, type: typeof value === "boolean" ? "boolean" as const : "number" as const, required: true, defaultValue: value });
test("AX-EVT-023 commits one World spawn batch and rolls it back", () => {
    const registry = createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([field("enabled", true)]) }),
        Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
                field("positionX", 0), field("positionY", 0),
                field("positionZ", 0), field("rotationX", 0), field("rotationY", 0), field("rotationZ", 0), field("scaleX", 1),
                field("scaleY", 1), field("scaleZ", 1)
            ]) })
    ])), documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId: id, revision: 0, entities: Object.freeze([]) })),
    session = createWorldSceneSession(registry, documentValue, 8), entity = Object.freeze({ id, name: "Spawn", parentId: null, siblingOrder: 0,
        enabled: true, visible: true, locked: false, components: Object.freeze([Object.freeze({ kind: "world.identity", version: 1,
                payload: Object.freeze({ enabled: true }) }), Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0,
                    positionY: 0, positionZ: 0, rotationX:
                    0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 }) })]) }), candidate = prepareWorldSpawnEffectLane(session,
                    Object.freeze([Object.freeze({ lane: "spawn" as const, typeId: "spawn.add", payload: entity })]));
    candidate.commit();
    assert.equal(readWorldSceneSessionDocument(session).entities.length, 1);
    candidate.rollback();
    assert.equal(readWorldSceneSessionDocument(session).entities.length, 0);
    const respawn = prepareWorldSpawnEffectLane(session, Object.freeze([Object.freeze({ lane: "spawn" as const,
            typeId: "spawn.add", payload: entity })]));
    respawn.commit();
    const despawn = prepareWorldSpawnEffectLane(session, Object.freeze([Object.freeze({ lane: "spawn" as const,
            typeId: "despawn.remove", payload: Object.freeze({ entityId: id }) })]));
    despawn.commit();
    assert.equal(readWorldSceneSessionDocument(session).entities.length, 0);
    despawn.rollback();
    assert.equal(readWorldSceneSessionDocument(session).entities.length, 1);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
