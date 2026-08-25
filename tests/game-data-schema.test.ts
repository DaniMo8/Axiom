import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeGameDataNumber, createGameDataSchema, destroyGameDataSchema, readGameDataSchemaSnapshot } from "../src/game-data/game-data-schema.ts";
const numeric = (id: string, defaultValue = 10) => Object.freeze({ id, kind: "i32" as const, scope: "campaign" as const,
    minimum: 0, maximum: 100, defaultValue, rounding: "truncate" as const });
const item = (id: string) => Object.freeze({ id, maximumStack: 99, scope: "campaign" as const });
const board = (id: string) => Object.freeze({ id, kind: "entity" as const, defaultValue: null, scope: "scene" as const });
test("AX-DAT-001–004 own canonical schemas and exact numeric values", () => {
    const owner = createGameDataSchema(Object
        .freeze([numeric("b".repeat(32)), numeric("a".repeat(32))]), Object.freeze([item("c".repeat(32))]), Object.freeze([board("d".repeat(32))]));
    assert.deepEqual(readGameDataSchemaSnapshot(owner).numeric.map(value => value.id), ["a".repeat(32), "b".repeat(32)]);
    assert.equal(canonicalizeGameDataNumber("i32", 2.5, -10, 10, "nearest-even"), 2);
    assert.equal(canonicalizeGameDataNumber("i32", 3.5, -10, 10, "nearest-even"), 4);
    destroyGameDataSchema(owner);
    destroyGameDataSchema(owner);
    assert.equal(owner.closed, true);
});
test("AX-DAT-001–004 reject accessors aliases unrepresentable bounds and foreign owners", () => {
    const accessor: Record<string, unknown> = { id: "a".repeat(32), kind: "i32", scope: "campaign", minimum: 0,
        maximum: 10, rounding: "truncate" };
    Object.defineProperty(accessor, "defaultValue", { enumerable: true, get: () => 1 });
    Object.freeze(accessor);
    assert.throws(() => createGameDataSchema(Object.freeze([accessor]) as never, Object.freeze([]), Object.freeze([])), /shape/);
    assert.throws(() => createGameDataSchema(Object.freeze([numeric("a".repeat(32))]), Object.freeze([item("a".repeat(32))]), Object.freeze([])), /aliases/);
    assert.throws(() => canonicalizeGameDataNumber("f32", 0, .1, 1, "truncate"), /numeric/);
    assert.throws(() => destroyGameDataSchema(Object.freeze({}) as never), /foreign/);
});
test("AX-DAT-001–004 compile and snapshot the 65,535-definition maximum", () => {
    const definitions = Object.freeze(Array.from({ length: 65535 }, (_, index) => numeric(index.toString(16).padStart(32, "0"), 0)));
    const owner = createGameDataSchema(definitions, Object.freeze([]), Object.freeze([]));
    assert.equal(owner.numericCount, 65535);
    assert.equal(readGameDataSchemaSnapshot(owner).numeric.length, 65535);
    destroyGameDataSchema(owner);
});
