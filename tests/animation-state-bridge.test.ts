import assert from "node:assert/strict";
import test from "node:test";
import { bridgeAnimationStateToClipPlayer,
compileAnimationStateGraph, createAnimationStateRuntime, setAnimationStateParameter } from "../src/animation/state-graph.ts";
const idle = "a0000000000000000000000000000001", run = "b0000000000000000000000000000002";
test("AX-AGR-007 resolves clips and requests a cross-fade only on state change", () => {
    const graph = compileAnimationStateGraph(Object.freeze({ version: 1 as const, initialState: "idle", parameters: Object.freeze({ speed: 0 }),
        states: Object.freeze([Object.freeze({ id: "idle", clipId: idle }), Object.freeze({ id: "run", clipId: run })]),
        transitions: Object.freeze([Object.freeze({ id: "10000000000000000000000000000001", from: "idle", to: "run", priority: 1,
                parameter: "speed", operator: "greater" as const, value: 0, blendSeconds: .25 })]) }));
    const owner = createAnimationStateRuntime(graph), calls: number[][] = [];
    const catalog = Object.freeze({ [idle]: 0, [run]: 1 });
    bridgeAnimationStateToClipPlayer(owner, catalog, (clip, blend) => calls.push([clip, blend]));
    assert.deepEqual(calls, []);
    setAnimationStateParameter(owner, "speed", 1);
    bridgeAnimationStateToClipPlayer(owner, catalog, (clip, blend) => calls.push([clip, blend]));
    assert.deepEqual(calls, [[1, .25]]);
});
