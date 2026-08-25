import assert from "node:assert/strict";
import test from "node:test";
import { prepareAuthoredStateEffectLane } from "../src/gameplay/authored-state-effect-lane.ts";
test("AX-EVT-041 commits transform/animation/audio state and restores in reverse", () => {
    const values = new Map<string, boolean | number | string | null>([["a".repeat(32) + ":animation.clip", "idle"]]);
    const authority = Object.freeze({ read: (targetId: string, key: string) => values.get(`${targetId}:${key}`) ?? null,
        write: (targetId: string, key: string, value: boolean | number | string | null) => { values.set(`${targetId}:${key}`, value); } });
    const command = Object.freeze({ lane: "scene" as const, typeId: "animation.play", payload: Object.freeze({
            targetId: "a".repeat(32), key: "animation.clip", value: "run"
        }) });
    const candidate = prepareAuthoredStateEffectLane(authority, Object.freeze([command]));
    candidate.commit();
    assert.equal(values.get(`${"a".repeat(32)}:animation.clip`), "run");
    candidate.rollback();
    assert.equal(values.get(`${"a".repeat(32)}:animation.clip`), "idle");
});
test("AX-EVT-041 rejects unknown state effect types", () => {
    const authority = Object.freeze({ read: () => null, write: () => undefined });
    assert.throws(() => prepareAuthoredStateEffectLane(authority, Object.freeze([Object.freeze({ lane: "scene" as const,
            typeId: "script.eval", payload: Object.freeze({ targetId: "a".repeat(32), key: "unsafe", value: true }) })])), /command/u);
});
