import assert from "node:assert/strict";
import test from "node:test";
import { compileGenericSchema, copyGenericSchemaDefinition, decodeGenericSchemaValue,
destroyGenericSchema, encodeGenericSchemaValue, migrateGenericSchemaValue, validateGenericSchemaValue } from "../src/game-data/generic-schema.ts";
const docs = "Documented field";
const number = Object.freeze({ kind: "number" as const, minimum: 0, maximum: 100, unit: "%", defaultValue: 0, docs });
const definition = Object.freeze({ id: "character.stats", version: 2, root: Object.freeze({ kind: "record" as const, docs,
        fields: Object.freeze([Object.freeze({ id: "health.value", schema: number }), Object.freeze({ id: "team.kind", schema: Object.freeze({
                    kind: "enum" as const, values: Object.freeze(["team.red", "team.blue"]), defaultValue: "team.red", docs
                }) }),
            Object.freeze({ id: "spawn.point", schema: Object.freeze({ kind: "vector3" as const, minimum: -100, maximum: 100, unit: "m",
                    defaultValue: Object.freeze([0, 0, 0]), docs }) })]) }), migrations: Object.freeze([Object.freeze({ fromVersion: 1, toVersion: 2,
            migrate: (value: unknown) => ({ ...(value as Record<string, unknown>), "team.kind": "team.red", "spawn.point": [0, 0, 0] }) })]) });
test("AX-GSC-001–007 validate, migrate and canonically roundtrip", () => {
    const schema = compileGenericSchema(definition);
    const value = Object.freeze({ "health.value": 75, "team.kind": "team.blue", "spawn.point": Object.freeze([1, 2, 3]) });
    assert.deepEqual(validateGenericSchemaValue(schema, value), value);
    assert.deepEqual(decodeGenericSchemaValue(schema, encodeGenericSchemaValue(schema, value)), value);
    assert.equal(copyGenericSchemaDefinition(schema).version, 2);
    assert.deepEqual(migrateGenericSchemaValue(schema,
    1, Object.freeze({ "health.value": 50 })), { "health.value": 50, "team.kind": "team.red", "spawn.point": [0, 0, 0] });
    assert.throws(() => validateGenericSchemaValue(schema, { ...value, extra: true }));
    destroyGenericSchema(schema);
    assert.equal(schema.closed, true);
});
test("generic schemas reject cycles in migration versions and unsafe defaults", () => {
    assert.throws(() => compileGenericSchema(Object.freeze({ ...definition, version: 3 })));
    assert.throws(() => compileGenericSchema(Object.freeze({ id: "bad.schema", version: 1, migrations: Object.freeze([]),
        root: Object.freeze({ ...number, defaultValue: 101 }) })));
});
