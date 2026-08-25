import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { composeWorldPrefabPlacement } from "../src/world/prefab-placement.ts";
import { commitWorldPrefabPositionOverride, createWorldSceneSession, destroyWorldSceneSession,
propagateWorldPrefabSelection, readWorldSceneSessionDocument, unpackWorldPrefabSelection } from "../src/world/world-scene-session.ts";
const id = "10000000-0000-4000-8000-000000000001";
test("AX-WLD-040 atomically applies and reverts persistent prefab position", () => {
    const registry = createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
                Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
            ]) })
    ]));
    const entity = composeWorldPrefabPlacement(id, "20000000-0000-4000-8000-000000000001", "Crate", null, 0, 2, 3, 4);
    const session = createWorldSceneSession(registry, Object.freeze({ sceneId: id, revision: 0,
        entities: Object.freeze([entity as never]) }), 8);
    commitWorldPrefabPositionOverride(session, 0, id, "x", 9);
    let document = readWorldSceneSessionDocument(session), target = document.entities[0]!;
    assert.equal((target.components.find(value => value.kind === "world.transform")!.payload as Record<string, unknown>)["positionX"], 9);
    assert.equal(session.undoCount, 1);
    commitWorldPrefabPositionOverride(session, 1, id, "x", null);
    document = readWorldSceneSessionDocument(session);
    target = document.entities[0]!;
    assert.equal((target.components.find(value => value.kind === "world.transform")!.payload as Record<string, unknown>)["positionX"], 2);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-055/056 propagate variants and atomically unpack selected prefab instances", () => {
    const registry = createComponentSchemaRegistry(Object.freeze([Object.freeze({ kind: "world.identity", version: 1,
            displayName: "Identity", fields: Object.freeze([Object.freeze({ name: "enabled", type: "boolean" as const,
                    required: true, defaultValue: true })]) })]));
    const entity = composeWorldPrefabPlacement(id, "20000000-0000-4000-8000-000000000001", "Crate", null, 0, 2, 3, 4);
    const session = createWorldSceneSession(registry, Object.freeze({ sceneId: id, revision: 0,
        entities: Object.freeze([entity as never]) }), 8), selected = Object.freeze([id]);
    propagateWorldPrefabSelection(session, 0, selected, "30000000-0000-4000-8000-000000000001", "Damaged");
    let component = readWorldSceneSessionDocument(session).entities[0]!.components
        .find(value => value.kind === "world.prefab-instance")!;
    assert.equal((component.payload as Record<string, unknown>)["variantName"], "Damaged");
    unpackWorldPrefabSelection(session, 1, selected);
    component = readWorldSceneSessionDocument(session).entities[0]!.components
        .find(value => value.kind === "world.prefab-instance")!;
    assert.equal(component, undefined);
    assert.equal(session.undoCount, 2);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
