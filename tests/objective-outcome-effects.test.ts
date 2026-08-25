import assert from "node:assert/strict";
import test from "node:test";
import { composeObjectiveOutcomeEffects } from "../src/gameplay/objective-outcome-effects.ts";
test("AX-EVT-032 composes authored outcome into generic authority lanes", () => {
    const effects = composeObjectiveOutcomeEffects(Object.freeze({
        objectiveId: "1".repeat(32), outcome: "game.win", dataOwnerId: "2".repeat(32), dataDefinitionId: "3".repeat(32), message: "Victory",
        nextSceneId: "00000001-0000-4000-8000-000000000000"
    }));
    assert.deepEqual(effects.map(value => value.lane), ["data", "ui", "scene"]);
    assert.equal((effects[2]!.payload as {
        outcome: string;
    }).outcome, "game.win");
});
