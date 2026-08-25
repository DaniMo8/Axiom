import assert from "node:assert/strict";
import test from "node:test";
import { decodeProjectStableId, encodeProjectStableId, projectStableIdKey, validateProjectStableId } from "../src/project/project-domain-identity.ts";
const uuid7 = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", uuid4 = "123e4567-e89b-42d3-a456-426614174000";
const values = [
    ["project", uuid7], ["game-document", uuid7], ["scene", uuid4], ["entity", uuid4],
    ["asset", "a".repeat(32)], ["data-schema", "items.weapon"], ["data-record", "a".repeat(32)],
    ["component", uuid4], ["receipt", "b".repeat(64)]
] as const;
test("AX-PRJ-136–139 own and canonically round-trip every durable ID kind", () => {
    for (const [kind, value] of values) {
        const id = validateProjectStableId({ kind, value }), decoded = decodeProjectStableId(encodeProjectStableId(id));
        assert.deepEqual(decoded, id);
        assert.ok(Object.isFrozen(id));
        assert.equal(projectStableIdKey(id), `${kind}:${value}`);
    }
});
test("AX-PRJ-136 keeps type in identity while preserving established value formats", () => {
    const scene = validateProjectStableId({ kind: "scene", value: uuid7 });
    const entity = validateProjectStableId({ kind: "entity", value: uuid7 });
    assert.notEqual(projectStableIdKey(scene), projectStableIdKey(entity));
    assert.deepEqual(validateProjectStableId({
        kind: "data-record", value: "player.starting-health"
    }), { kind: "data-record", value: "player.starting-health" });
    assert.deepEqual(validateProjectStableId({ kind: "asset", value: uuid7 }), { kind: "asset", value: uuid7 });
});
test("AX-PRJ-136 rejects malformed, wrong-kind, accessor, and noncanonical identities", () => {
    const accessor = {};
    Object.defineProperty(accessor, "kind", { enumerable: true, get: () => "scene" });
    Object.defineProperty(accessor, "value", { enumerable: true, value: uuid4 });
    for (const value of [{ kind: "asset", value: "asset.sword" }, { kind: "project", value: uuid4 },
        { kind: "unknown", value: uuid7 }, { value: uuid7, kind: "scene" }, accessor,
        Object.assign(Object.create({}), { kind: "scene", value: uuid4 })])
        assert.throws(() => validateProjectStableId(value));
    const bytes = encodeProjectStableId(validateProjectStableId({ kind: "scene", value: uuid4 }));
    assert.throws(() => decodeProjectStableId(new Uint8Array([...bytes, 32])), /canonical|decode/u);
});
