import assert from "node:assert/strict";
import test from "node:test";
import { decodeAnimationStateGraph, encodeAnimationStateGraph } from "../src/animation/state-graph-persistence.ts";
const definition = Object.freeze({ version: 1 as const, initialState: "idle", parameters: Object.freeze({ speed: 0 }),
    states: Object.freeze([Object.freeze({ id: "idle", clipId: "a0000000000000000000000000000001" })]), transitions: Object.freeze([]) });
test("AX-AGR-008–009 persist canonical deeply frozen graph assets", () => {
    const bytes = encodeAnimationStateGraph(definition), decoded = decodeAnimationStateGraph(bytes);
    assert.deepEqual(decoded, definition);
    assert.ok(Object.isFrozen(decoded) && Object.isFrozen(decoded.states));
    assert.throws(() => decodeAnimationStateGraph(new TextEncoder().encode(` ${new TextDecoder().decode(bytes)}`)), /noncanonical/u);
});
