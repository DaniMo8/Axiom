import assert from "node:assert/strict";
import test from "node:test";
import { decodeAuthoredSemanticInputMap, encodeAuthoredSemanticInputMap } from "../src/input/authored-semantic-input-map.ts";
const actions = Object.freeze([Object.freeze({ id: "player.jump", durableId: "1".repeat(32), kind: "boolean" as const,
        bindings: Object.freeze([Object.freeze({ component: 0, physical: "Key:Space", scale: 1, contextRank: 0 })]) })]);
test("AX-INP-020/021 canonically round-trip owned input maps", () => {
    const bytes = encodeAuthoredSemanticInputMap(actions), decoded = decodeAuthoredSemanticInputMap(bytes);
    assert.deepEqual(decoded, actions);
    assert.ok(Object.isFrozen(decoded[0]!.bindings));
    bytes.fill(0);
    assert.deepEqual(decoded, actions);
});
test("AX-INP-021 rejects malformed and excessive bytes", () => {
    assert.throws(() => decodeAuthoredSemanticInputMap(new Uint8Array([1, 2])));
    assert.throws(() => decodeAuthoredSemanticInputMap(new Uint8Array(1048577)));
});
