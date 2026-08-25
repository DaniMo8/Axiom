import assert from "node:assert/strict";
import test from "node:test";
import { compileAuthoredAiBindings, destroyAuthoredAiBindings, projectAuthoredAiDebug, readAuthoredAiPatrolWaypoint } from "../src/ai/authored-ai-bindings.ts";
const id = (value: string) => value.repeat(32);
test("AX-AI-010/011 compile canonical references and cycle patrol commands", () => {
    const bindings = compileAuthoredAiBindings(Object.freeze([Object.freeze({ stateId: id("2"), blackboardKey: "target.visible",
            perceptionChannel: "sight", navigationTargetId: id("9"), patrolWaypointIds: Object.freeze([id("3"), id("4")]) })]));
    assert.equal(bindings.bindingCount, 1);
    assert.equal(bindings.waypointCount, 2);
    assert.equal(readAuthoredAiPatrolWaypoint(bindings, id("2"), 2), id("3"));
    destroyAuthoredAiBindings(bindings);
});
test("AX-AI-013 joins scheduler-shaped snapshots to bound navigation targets", () => {
    const bindings = compileAuthoredAiBindings(Object.freeze([Object.freeze({ stateId: id("2"), blackboardKey: "target.visible",
            perceptionChannel: "sight", navigationTargetId: null, patrolWaypointIds: Object
                .freeze([id("3"), id("4")]) })])), rows = projectAuthoredAiDebug(bindings, Object.freeze([Object.freeze({ id: id("b"), stateId: id("2") }),
        Object.freeze({ id: id("a"), stateId: id("8") })]), 1);
    assert.deepEqual(rows.map(row => [row.agentId, row.nextNavigationTargetId]), [[id("a"), null], [id("b"), id("4")]]);
    destroyAuthoredAiBindings(bindings);
});
test("AX-AI-010 rejects duplicate states and patrol waypoints", () => {
    const item = Object.freeze({ stateId: id("2"), blackboardKey: "target.visible", perceptionChannel: "sight",
        navigationTargetId: null, patrolWaypointIds: Object.freeze([id("3"), id("3")]) });
    assert.throws(() => compileAuthoredAiBindings(Object.freeze([item])), /invalid/u);
});
