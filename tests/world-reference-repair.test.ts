import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry, type ComponentSchema } from "../src/world/component-schema-registry.ts";
import { createWorldSceneSession,
destroyWorldSceneSession, readWorldSceneSessionDocument, repairWorldEntityReferences } from "../src/world/world-scene-session.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
const id = (digit: string): string => `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(12)}`;
const schemas = Object.freeze([
    Object.freeze({ kind: "game.target", version: 1, displayName: "Target", fields: Object.freeze([]) }),
    Object.freeze({ kind: "game.tracker", version: 1, displayName: "Tracker", fields: Object.freeze([Object.freeze({
                name: "target", type: "entity", required: true, defaultValue: id("1"), entityComponent: "game.target"
            })]) }),
    Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([]) }),
    Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([]) }),
]) as readonly ComponentSchema[];
const component = (kind: string, payload: object = Object.freeze({})) => Object.freeze({ kind, version: 1, payload });
const entity = (entityId: string, extra: readonly ReturnType<typeof component>[]) => Object.freeze({ id: entityId,
    name: entityId, parentId: null, siblingOrder: Number(entityId[0]), enabled: true, visible: true, locked: false,
    components: Object.freeze([component("world.identity"), component("world.transform"), ...extra]) });
test("AX-WLD-042 enforces target-component constraints before one repair", () => {
    const registry = createComponentSchemaRegistry(schemas), source = id("1"), valid = id("2"), invalid = id("3");
    const documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId: id("9"), revision: 0,
        entities: Object.freeze([entity(source, Object.freeze([component("game.tracker", Object.freeze({ target: id("8") }))])),
            entity(valid, Object.freeze([component("game.target")])), entity(invalid, Object.freeze([]))]) }));
    const session = createWorldSceneSession(registry, documentValue, 8);
    assert.throws(() => repairWorldEntityReferences(session, 0, Object.freeze([source]), "game.tracker", "target", invalid), /constraint/u);
    assert.equal(readWorldSceneSessionDocument(session).revision, 0);
    const repaired = repairWorldEntityReferences(session, 0, Object.freeze([source]), "game.tracker", "target", valid);
    assert.equal(repaired.revision, 1);
    const payload = repaired.entities.find(value => value.id === source)!.components
        .find(value => value.kind === "game.tracker")!.payload as Record<string, unknown>;
    assert.equal(payload["target"], valid);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
