import assert from "node:assert/strict";
import test from "node:test";
import { commitSceneFlowFlags, createSceneFlowState, destroySceneFlowState, readSceneFlowState } from "../src/scene-flow/scene-flow-state.ts";
const sceneId = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f";
const flags = Object.freeze([Object.freeze({ id: "quest.open", value: true })]);
test("AX-FLW-004–006 own, read, and idempotently close scene flow state", () => {
    const state = createSceneFlowState(sceneId, 7, flags), token = readSceneFlowState(state);
    assert.ok(Object.isFrozen(state));
    assert.equal(token.generation, 7);
    assert.deepEqual(token.flags, flags);
    assert.equal(readSceneFlowState(state), token);
    destroySceneFlowState(state);
    destroySceneFlowState(state);
    assert.throws(() => readSceneFlowState(state), /closed/u);
});
test("AX-FLW-004–006 reject invalid and foreign owners", () => {
    assert.throws(() => createSceneFlowState(sceneId, -1, flags), RangeError);
    assert.throws(() => readSceneFlowState(Object.freeze({ kind: "axiom-scene-flow-state" })), /foreign/u);
    assert.throws(() => destroySceneFlowState({ kind: "axiom-scene-flow-state" }), /foreign/u);
});
test("AX-FLW-018 atomically commits same-scene canonical global flags", () => {
    const state = createSceneFlowState(sceneId, 4, Object.freeze([])), next = Object.freeze([Object
            .freeze({ id: "world.open", value: true }), Object.freeze({ id: "player.mercy", value: false })]), receipt = commitSceneFlowFlags(state, 4, next);
    assert.equal(receipt.rollbackToken.generation, 4);
    assert.equal(receipt.currentToken.generation, 5);
    assert.equal(receipt.currentToken.sceneId, sceneId);
    assert.deepEqual(receipt.currentToken.flags.map(value => value.id), ["player.mercy", "world.open"]);
    const before = readSceneFlowState(state);
    assert.throws(() => commitSceneFlowFlags(state, 4, Object.freeze([])), /stale/u);
    assert.deepEqual(readSceneFlowState(state), before);
    assert.throws(() => commitSceneFlowFlags(state, 5, Object.freeze([
        Object.freeze({ id: "same", value: true }), Object.freeze({ id: "same", value: false })
    ])), /duplicated/u);
    assert.deepEqual(readSceneFlowState(state), before);
    destroySceneFlowState(state);
});
