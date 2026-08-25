import assert from "node:assert/strict";
import test from "node:test";
import { compileAnimationStateGraph, createAnimationStateRuntime,
destroyAnimationStateRuntime, evaluateAnimationState, readAnimationStateSnapshot, setAnimationStateParameter } from "../src/animation/state-graph.ts";
const idle = "a0000000000000000000000000000001", run = "b0000000000000000000000000000002";
test("AX-AGR-001–006 deterministically select priority transitions and clip blends", () => {
    const graph = compileAnimationStateGraph(Object.freeze({ version: 1 as const, initialState: "idle",
        parameters:
        Object.freeze({ speed: 0 }), states: Object.freeze([Object.freeze({ id: "idle", clipId: idle }), Object.freeze({ id: "run", clipId: run })]),
        transitions: Object.freeze([Object.freeze({ id: "10000000000000000000000000000001", from: "idle", to: "run", priority: 1,
                parameter: "speed", operator: "greater" as const, value: .1, blendSeconds: .2 })]) })), owner = createAnimationStateRuntime(graph);
    assert.equal(evaluateAnimationState(owner).changed, false);
    setAnimationStateParameter(owner, "speed", 1);
    assert.deepEqual(evaluateAnimationState(owner), { changed: true, sourceState: "idle", targetState: "run", clipId: run, blendSeconds: .2 });
    assert.equal(readAnimationStateSnapshot(owner).state, "run");
    destroyAnimationStateRuntime(owner);
    assert.equal(owner.closed, true);
});
