import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { decodeWorldSceneDocument, encodeWorldSceneDocument, validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
const numberField = (name: string, value: number) => Object.freeze({ name, type: "number" as const, required: true, defaultValue: value,
    minimum: -100000, maximum: 100000 });
function registry() {
    return createComponentSchemaRegistry(Object.freeze([
        Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
                Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
            ]) }),
        Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
                numberField("positionX", 0), numberField("positionY", 0), numberField("positionZ", 0), numberField("rotationX", 0),
                numberField("rotationY", 0), numberField("rotationZ", 0), numberField("scaleX", 1), numberField("scaleY", 1), numberField("scaleZ", 1)
            ]) })
    ]));
}
const transform = Object.freeze({ positionX: 0, positionY: 0, positionZ: 0, rotationX: 0, rotationY: 0, rotationZ: 0,
    scaleX: 1, scaleY: 1, scaleZ: 1 });
const id1 = "019b86c7-4100-7000-8000-000000000001", id2 = "019b86c7-4100-7000-8000-000000000002";
const entity = (id: string, parentId: string | null, siblingOrder: number) => Object.freeze({ id, name: `Entity ${siblingOrder}`, parentId,
    siblingOrder, enabled: true, visible: true, locked: false, components: Object.freeze([
        Object.freeze({ kind: "world.transform", version: 1, payload: transform }),
        Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
        Object.freeze({ kind: "plugin.future", version: 7, payload: Object.freeze({ preserved: "yes" }) })
    ]) });
test("AX-WLD-005 sorts stable authority and validates hierarchy/components", () => {
    const schemas = registry(), documentValue = validateWorldSceneDocument(schemas, Object.freeze({ sceneId: id1, revision: 2,
        entities: Object.freeze([entity(id2, null, 0)]) }));
    assert.equal(documentValue.entities[0]!.components[0]!.kind, "plugin.future");
    assert.equal(documentValue.entities[0]!.components[0]!.known, false);
    destroyComponentSchemaRegistry(schemas);
});
test("AX-WLD-005 rejects dangling parents and duplicate sibling order", () => {
    const schemas = registry();
    assert.throws(() => validateWorldSceneDocument(schemas, Object.freeze({ sceneId: id1, revision: 0,
        entities: Object.freeze([entity(id2, "019b86c7-4100-7000-8000-000000000099", 0)]) })), RangeError);
    assert.throws(() => validateWorldSceneDocument(schemas, Object.freeze({ sceneId: id1, revision: 0,
        entities: Object.freeze([entity(id1, null, 0), entity(id2, null, 0)]) })), RangeError);
    destroyComponentSchemaRegistry(schemas);
});
test("AX-WLD-006/007 canonically round-trip unknown components", () => {
    const schemas = registry(), source = validateWorldSceneDocument(schemas, Object.freeze({ sceneId: id1, revision: 5,
        entities: Object.freeze([entity(id2, null, 0)]) })), bytes = encodeWorldSceneDocument(source), decoded = decodeWorldSceneDocument(schemas, bytes);
    assert.deepEqual(decoded, source);
    assert.deepEqual(encodeWorldSceneDocument(decoded), bytes);
    destroyComponentSchemaRegistry(schemas);
});
