import assert from "node:assert/strict";
import test from "node:test";
import { projectGameFlowWorkspace, simulateGameFlowWithoutEffects } from "../experiments/game-flow-workspace-projection-lab.ts";

const sid = (n: number) => `01890f3e-7b2c-7${(n & 0xfff).toString(16).padStart(3, "0")}-8abc-${n.toString(16).padStart(12, "0")}`;
const node = (n: number, start = false) => Object.freeze({ sceneId: sid(n), name: `Scene ${n}`, start });
const route = (n: number, source = n, target = n + 1) => Object.freeze({
    routeId: sid(1000 + n), sourceSceneId: sid(source), targetSceneId: sid(target), label: `Route ${n}`,
    conditions: Object.freeze(n === 1 ? [Object.freeze({ dataId: sid(2001), operator: "equals" as const, value: true })] : []),
    loading: "stream" as const, rollback: "return-to-source" as const });

test("graph and list expose identical stable Scene IDs and complete route policy", () => {
    const view = projectGameFlowWorkspace(Object.freeze([node(2), node(1, true)]), Object.freeze([route(1)]));
    assert.deepEqual(view.graphNodeIds, view.listNodeIds);
    assert.match(view.nodes[0]!.accessibleName, /Scene ID/u);
    assert.match(view.routes[0]!.accessibleName, /Route ID.*when.*loading.*rollback/u);
    assert.deepEqual(view.problems, []);
    assert.ok(Object.isFrozen(view.routes[0]!.conditions));
});

test("Problems use exact resource IDs and explain missing start and targets", () => {
    const view = projectGameFlowWorkspace(Object.freeze([node(1)]), Object.freeze([route(1, 1, 2)]));
    assert.deepEqual(view.problems.map(p => p.resourceId), [sid(1001), "game-flow"]);
    assert.match(view.problems[0]!.message, /Target Scene ID/u);
});

test("simulation evaluates conditions and loading/rollback without invoking effects", () => {
    let effects = 0;
    const values = Object.freeze(Object.defineProperty({ [sid(2001)]: true }, "effect", { get: () => ++effects }));
    const view = projectGameFlowWorkspace(Object.freeze([node(1, true), node(2)]), Object.freeze([route(1)]));
    const trace = simulateGameFlowWithoutEffects(view, sid(1), values);
    assert.deepEqual(trace.map(step => step.outcome), ["start", "transition", "blocked"]);
    assert.equal(effects, 0);
    assert.ok(trace.every(step => /no effects|without effects/u.test(step.explanation)));
});

test("4,096-node graph/list projection stays within the provisional 50 ms cold budget", () => {
    const nodes = Object.freeze(Array.from({ length: 4096 }, (_, i) => node(i + 1, i === 0)));
    const routes = Object.freeze(Array.from({ length: 4095 }, (_, i) => route(i + 1)));
    const started = Date.now(), view = projectGameFlowWorkspace(nodes, routes), elapsed = Date.now() - started;
    assert.equal(view.nodes.length, 4096);
    assert.equal(view.routes.length, 4095);
    assert.ok(elapsed <= 50, `projection ${elapsed.toFixed(3)} ms exceeded 50 ms`);
});
