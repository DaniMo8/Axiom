import assert from "node:assert/strict";
import test from "node:test";
import { compileEventNodeRuntimeAuthority, lowerEventNodeRuntimeAuthority } from "../src/gameplay/event-node-runtime-authority.ts";
test("AX-EVT-047/048 compile and exactly lower stable-node runtime records", () => {
    const nodeId = "1".repeat(32), records = compileEventNodeRuntimeAuthority(Object.freeze([Object.freeze({ nodeId, dueTick: 3,
            conditions: Object.freeze([Object.freeze({ kind: "data" as const, key: "score", operator: "gte" as const, value: 10 })]),
            effects: Object.freeze([]) })])), nodes = Object.freeze([Object.freeze({ id: nodeId, typeId: "flow.entry",
            targetEntityId: null, nextIds: Object.freeze([]) })]);
    const lowered = lowerEventNodeRuntimeAuthority(nodes, records);
    assert.equal(lowered[0]!.dueTick, 3);
    assert.equal(lowered[0]!.conditions[0]!.value, 10);
    assert.throws(() => lowerEventNodeRuntimeAuthority(Object.freeze([]), records), /exactly cover/u);
});
