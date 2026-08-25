import assert from "node:assert/strict";
import test from "node:test";
import { composeAuthoredRuntimeEvent } from "../src/gameplay/event-runtime-definition.ts";
test("AX-EVT-021 composes typed structured condition/effect rows", () => {
    const value = composeAuthoredRuntimeEvent("a"
        .repeat(32), "input.action",
        4, Object.freeze([Object.freeze({ kind: "input" as const, key: "action.use", operator: "active" as const, value: true as const })]),
        Object.freeze([Object.freeze({ lane: "scene" as const, typeId: "scene.route", payload: Object.freeze({ target: "next" }) })]));
    assert.equal(value.conditions.length, 1);
    assert.equal(value.effects[0]!.lane, "scene");
    assert.equal(Object.isFrozen(value), true);
});
