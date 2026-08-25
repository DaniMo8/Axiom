import assert from "node:assert/strict";
import test from "node:test";
import { preparePresentationEffectLane } from "../src/gameplay/presentation-effect-lane.ts";
test("AX-EVT-024 commits and reverses injected Scene/UI presentation state", () => {
    const values = new Map<string, boolean | number | string>([["hud.visible", false]]),
    authority = Object.freeze({ read: (key: string) => values.get(key)!, write: (key: string, value: boolean | number | string) => values.set(key,
    value) }), candidate = preparePresentationEffectLane("ui", authority, Object.freeze([Object.freeze({ lane: "ui" as const, typeId: "ui.set",
            payload: Object.freeze({ key: "hud.visible", value: true }) })]));
    candidate.commit();
    assert.equal(values.get("hud.visible"), true);
    candidate.rollback();
    assert.equal(values.get("hud.visible"), false);
});
