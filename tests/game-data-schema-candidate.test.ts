import assert from "node:assert/strict";
import test from "node:test";
import { candidateCanonicalizeGameDataNumber, candidateCreateGameDataSchema,
candidateDestroyGameDataSchema, candidateReadGameDataSchemaSnapshot } from "../experiments/game-data-schema-candidate.ts";
const numeric = (id: string, defaultValue = 10) => Object.freeze({ id, kind: "i32" as const, scope: "campaign" as const,
    minimum: 0, maximum: 100, defaultValue, rounding: "truncate" as const });
const item = (id: string) => Object.freeze({ id, maximumStack: 99, scope: "campaign" as const });
const board = (id: string) => Object.freeze({ id, kind: "entity" as const, defaultValue: null, scope: "scene" as const });
test("M24 schema candidate owns canonical cross-domain definitions and lifecycle", () => {
    const owner = candidateCreateGameDataSchema(Object
        .freeze([numeric("b".repeat(32)), numeric("a".repeat(32))]), Object.freeze([item("c".repeat(32))]), Object.freeze([board("d".repeat(32))]));
    assert.equal(owner.numericCount, 2);
    assert.equal(owner.itemCount, 1);
    assert.equal(owner.blackboardCount, 1);
    const snapshot = candidateReadGameDataSchemaSnapshot(owner);
    assert.deepEqual(snapshot.numeric.map(value => value.id), ["a".repeat(32), "b".repeat(32)]);
    assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.numeric[0]));
    candidateDestroyGameDataSchema(owner);
    candidateDestroyGameDataSchema(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.byteLength, 0);
    assert.throws(() => candidateReadGameDataSchemaSnapshot(owner), /closed/);
});
test("M24 numeric candidate saturates, rounds ties-even, narrows, and canonicalizes zero", () => {
    assert.equal(candidateCanonicalizeGameDataNumber("i32", 3.5, -10, 10, "nearest-even"), 4);
    assert.equal(candidateCanonicalizeGameDataNumber("i32", 2.5, -10, 10, "nearest-even"), 2);
    assert.equal(candidateCanonicalizeGameDataNumber("u32", -100, 0, 0xffffffff, "truncate"), 0);
    assert.ok(Object.is(candidateCanonicalizeGameDataNumber("f32", -0, -1, 1, "truncate"), 0));
    assert.throws(() => candidateCanonicalizeGameDataNumber("f32", 0, .1, 1, "truncate"), /numeric/);
});
test("M24 schema candidate rejects accessors aliases duplicates and noncanonical defaults", () => {
    const accessor: Record<string, unknown> = { id: "a".repeat(32), kind: "i32", scope: "campaign", minimum: 0,
        maximum: 10, rounding: "truncate" };
    Object.defineProperty(accessor, "defaultValue", { enumerable: true, get: () => 1 });
    Object.freeze(accessor);
    assert.throws(() => candidateCreateGameDataSchema(Object.freeze([accessor]) as never, Object.freeze([]), Object.freeze([])), /shape/);
    assert.throws(() =>
    candidateCreateGameDataSchema(Object.freeze([numeric("a".repeat(32))]), Object.freeze([item("a".repeat(32))]), Object.freeze([])), /aliases/);
    assert.throws(() => candidateCreateGameDataSchema(Object.freeze([numeric("a".repeat(32), 10.5)]), Object.freeze([]), Object.freeze([])), /canonical/);
});
test("M24 schema candidate handles the maximum domain iteratively", () => {
    const values = Object.freeze(Array.from({ length: 65535 }, (_, index) => numeric(index.toString(16).padStart(32, "0"), 0)));
    const owner = candidateCreateGameDataSchema(values, Object.freeze([]), Object.freeze([]));
    assert.equal(owner.numericCount, 65535);
    assert.equal(candidateReadGameDataSchemaSnapshot(owner).numeric.length, 65535);
    candidateDestroyGameDataSchema(owner);
});
