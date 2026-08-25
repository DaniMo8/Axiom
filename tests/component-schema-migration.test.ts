import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry,
destroyComponentSchemaRegistry, migrateSceneComponentRecord, type ComponentSchema } from "../src/world/component-schema-registry.ts";
const schemas = Object.freeze([
    Object.freeze({ kind: "game.health", version: 1, displayName: "Health 1", fields: Object.freeze([
            Object.freeze({ name: "value", type: "number", required: true, defaultValue: 100, minimum: 0 }),
        ]) }),
    Object.freeze({ kind: "game.health", version: 2, displayName: "Health 2", fields: Object.freeze([
            Object.freeze({ name: "value", type: "number", required: true, defaultValue: 100, minimum: 0 }),
            Object.freeze({ name: "maximum", type: "number", required: true, defaultValue: 100, minimum: 1 }),
        ]) }),
]) as readonly ComponentSchema[];
test("AX-WLD-041 migrates a contiguous owned component candidate", () => {
    const registry = createComponentSchemaRegistry(schemas);
    const source = Object.freeze({ kind: "game.health", version: 1,
        payload: Object.freeze({ value: 25 }) });
    const path = Object.freeze([Object.freeze({ kind: "game.health", fromVersion: 1, toVersion: 2,
            migrate: (payload: unknown) => ({ ...(payload as Record<string, unknown>), maximum: 100 }) })]);
    const result = migrateSceneComponentRecord(registry, source, 2, path);
    assert.deepEqual(result, { kind: "game.health", version: 2,
        payload: { maximum: 100, value: 25 }, known: true });
    assert.ok(Object.isFrozen(result));
    assert.ok(Object.isFrozen(result.payload));
    assert.deepEqual(source.payload, { value: 25 });
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-041 rejects gaps, downgrade and invalid candidates atomically", () => {
    const registry = createComponentSchemaRegistry(schemas), source = Object.freeze({ kind: "game.health", version: 1,
        payload: Object.freeze({ value: 25 }) });
    assert.throws(() => migrateSceneComponentRecord(registry, source, 0, Object.freeze([])), RangeError);
    assert.throws(() => migrateSceneComponentRecord(registry, source, 2, Object.freeze([Object.freeze({
            kind: "game.health", fromVersion: 2, toVersion: 3, migrate: (value: unknown) => value
        })])), RangeError);
    assert.throws(() => migrateSceneComponentRecord(registry, source, 2, Object.freeze([Object.freeze({
            kind: "game.health", fromVersion: 1, toVersion: 2, migrate: () => ({ value: -1, maximum: 100 })
        })])), RangeError);
    assert.deepEqual(source.payload, { value: 25 });
    destroyComponentSchemaRegistry(registry);
});
