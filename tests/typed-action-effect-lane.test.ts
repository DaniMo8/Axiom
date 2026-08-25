import assert from "node:assert/strict";
import test from "node:test";
import { prepareTypedActionEffectLane } from "../src/gameplay/typed-action-effect-lane.ts";
test("AX-EVT-045 prepares all actions before ordered commit and reverse rollback", () => {
    const trace: string[] = [], authority = Object.freeze({
        prepare: (command: {
            readonly typeId: string;
        }) => { trace.push(`prepare:${command.typeId}`); return command.typeId; },
        commit: (token: string) => { trace.push(`commit:${token}`); }, rollback: (token: string) => { trace.push(`rollback:${token}`); }
    });
    const commands = Object.freeze(["ai.command", "objective.set"].map(typeId => Object.freeze({ lane: "event" as const,
        typeId, payload: Object.freeze({ value: true }) })));
    const candidate = prepareTypedActionEffectLane(authority, commands);
    candidate.commit();
    candidate.rollback();
    assert.deepEqual(trace, ["prepare:ai.command", "prepare:objective.set", "commit:ai.command", "commit:objective.set",
        "rollback:objective.set", "rollback:ai.command"]);
});
