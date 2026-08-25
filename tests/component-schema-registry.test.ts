import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry,
destroyComponentSchemaRegistry, resolveComponentSchema, validateSceneComponentRecord } from "../src/world/component-schema-registry.ts";
const field = Object.freeze({ name: "intensity", type: "number" as const, required: true, defaultValue: 1, minimum: 0, maximum: 100,
    unit: "cd" }), schema = Object.freeze({ kind: "world.light", version: 1, displayName: "Light", fields: Object.freeze([field]) });
test("AX-WLD-001/002 own and resolve exact typed versioned schemas", () => {
    const registry = createComponentSchemaRegistry(Object.freeze([schema]));
    assert.equal(registry.schemaCount, 1);
    assert.ok(registry.byteLength > 0);
    const snapshot = resolveComponentSchema(registry, "world.light", 1)!;
    assert.notEqual(snapshot, schema);
    assert.deepEqual(snapshot, schema);
    assert.equal(resolveComponentSchema(registry, "world.camera", 1), null);
    destroyComponentSchemaRegistry(registry);
    assert.equal(registry.schemaCount, 0);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-001 rejects duplicate/gapped and hostile field schemas", () => {
    assert.throws(() => createComponentSchemaRegistry(Object.freeze([schema, schema])), RangeError);
    assert.throws(() => createComponentSchemaRegistry(Object.freeze([Object.freeze({ ...schema, version: 2 })])), RangeError);
    assert.throws(() => createComponentSchemaRegistry(Object.freeze([Object.freeze({ ...schema,
            fields: Object.freeze([Object.freeze({ ...field, minimum: 2, maximum: 1 })]) })])), RangeError);
});
test("AX-WLD-003 validates known records and preserves unknown canonical payloads", () => {
    const registry = createComponentSchemaRegistry(Object.freeze([schema]));
    const known = validateSceneComponentRecord(registry, Object.freeze({ kind: "world.light", version: 1,
        payload: Object.freeze({ intensity: 50 }) }));
    assert.equal(known.known, true);
    assert.deepEqual(known.payload, { intensity: 50 });
    assert.throws(() => validateSceneComponentRecord(registry, Object.freeze({ kind: "world.light", version: 1,
        payload: Object.freeze({ intensity: 101 }) })), RangeError);
    const unknownSource = Object.freeze({ nested: Object.freeze([1,
            "safe", true]) }), unknown = validateSceneComponentRecord(registry, Object.freeze({ kind: "plugin.future", version: 9, payload: unknownSource }));
    assert.equal(unknown.known, false);
    assert.deepEqual(unknown.payload, unknownSource);
    assert.notEqual(unknown.payload, unknownSource);
    destroyComponentSchemaRegistry(registry);
});
