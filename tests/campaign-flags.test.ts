import assert from "node:assert/strict";
import test from "node:test";
import { createCampaignFlagAuthority, destroyCampaignFlagAuthority, readCampaignFlagHistory, readCampaignFlagSnapshot, findCampaignFlagReferences,
readCampaignFlagBranches, replaceCampaignFlagSnapshot, resetCampaignFlags, setCampaignFlag } from "../src/game-data/campaign-flags.ts";
const definitions = Object.freeze([Object.freeze({ id: "story.door", type: "boolean" as const, lifetime: "campaign" as const,
        reset: "campaign" as const, initial: false }), Object.freeze({ id: "world.weather", type: "string" as const,
        lifetime: "global" as const, reset: "scene" as const, initial: "sun" })]);
test("AX-FLG-001–006 type, track, conflict and reset flags", () => {
    const flags = createCampaignFlagAuthority(definitions, 4);
    setCampaignFlag(flags, 0, 1, "story.door", true, "trigger.door");
    assert.equal(readCampaignFlagSnapshot(flags).values["story.door"], true);
    assert.throws(() => setCampaignFlag(flags, 0, 2, "story.door", false, "trigger.door"));
    assert.equal(readCampaignFlagHistory(flags, "story.door", 2)[0]!.source, "trigger.door");
    assert.equal(resetCampaignFlags(flags, "campaign", 2, "scene.transition"), 1);
    assert.equal(readCampaignFlagSnapshot(flags).values["story.door"], false);
    destroyCampaignFlagAuthority(flags);
    assert.equal(flags.closed, true);
});
test("AX-FLG-007–009 project branches, references and snapshot restore are exact", () => {
    const flags = createCampaignFlagAuthority(definitions, 8);
    assert.equal(replaceCampaignFlagSnapshot(flags, 0, 1, Object.freeze({ "story.door": true, "world.weather": "rain" }), "save.restore"), 2);
    assert.deepEqual(readCampaignFlagBranches(flags).find(value => value.id === "story.door")!.sources, ["save.restore"]);
    assert.deepEqual(findCampaignFlagReferences(flags, Object.freeze([Object.freeze({ sourceId: "event.open-door",
            text: "condition story.door" })])).find(value => value.id === "story.door")!.sourceIds, ["event.open-door"]);
    assert.throws(() => replaceCampaignFlagSnapshot(flags, 0, 2, Object.freeze({ "story.door": false, "world.weather": "sun" }), "save.restore"));
});
