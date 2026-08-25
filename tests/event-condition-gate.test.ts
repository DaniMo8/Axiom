import assert from "node:assert/strict";
import test from "node:test";
import { compileEventConditions, evaluateEventConditions } from "../src/gameplay/event-condition-gate.ts";
test("AX-EVT-014/015 gate Data, input and contact deterministically", () => {
    const conditions = compileEventConditions(Object.freeze([Object.freeze({ kind: "data" as const, key: "player.health", operator: "gte" as const, value: 1 }),
        Object.freeze({ kind: "input" as const, key: "action.use", operator: "active" as const, value: true as const }),
        Object.freeze({ kind: "contact" as const, key: "zone.exit", operator: "active" as const, value: true as const })]));
    assert.deepEqual(evaluateEventConditions(conditions,
    Object.freeze({ "player.health": 4 }), new Set(["action.use"]), new Set(["zone.exit"])), { passed: true, failedIndex: -1 });
    assert.deepEqual(evaluateEventConditions(conditions, Object.freeze({ "player.health": 0 }), new Set(), new Set()), { passed: false, failedIndex: 0 });
});
test("AX-EVT-014 rejects numeric ordering against non-number", () => {
    assert.throws(() => compileEventConditions(Object.freeze([Object.freeze({ kind: "data" as const, key: "flag.ready",
            operator: "gte" as const, value: true })])), /invalid/u);
});
