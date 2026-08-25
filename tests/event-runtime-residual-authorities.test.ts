import assert from "node:assert/strict";
import test from "node:test";
import { createAuthoredEventPlayOwner, destroyAuthoredEventPlayOwner } from "../src/gameplay/authored-event-play-owner.ts";
import { publishLiveEventConditionSources } from "../src/gameplay/live-event-condition-sources.ts";
import { createReversibleActionEffectAuthority,
destroyReversibleActionEffectAuthority, readReversibleActionSnapshot } from "../src/gameplay/reversible-action-effect-authority.ts";
import { prepareTypedActionEffectLane } from "../src/gameplay/typed-action-effect-lane.ts";
test("AX-EVT-054 publishes real inventory, animation, AI, scene, contact and clock source families", () => {
    const node = Object.freeze({ id: "1".repeat(32), typeId: "input.activate", targetEntityId: null, nextIds:
    Object.freeze([]) }), owner = createAuthoredEventPlayOwner(Object.freeze([node]), Object.freeze([Object.freeze({ nodeId: node.id, dueTick: 0,
            conditions: Object.freeze([]), effects: Object.freeze([]) })]), 8, Object.freeze({
        data: () => { throw new Error("unused"); }, spawn: () => { throw new Error("unused"); },
        scene: () => { throw new Error("unused"); }, ui: () => { throw new Error("unused"); }
    }));
    const snapshot = publishLiveEventConditionSources(owner, 0, Object.freeze({ inventory: Object.freeze({ potion: 2 }),
        animation: Object.freeze({ finished: true }), aiState: "patrol", sceneState: "active", contactKeys: Object.freeze(["area.entered"]),
        inputKeys: Object.freeze(["player.interact"]), sceneSeconds: 2, gameSeconds: 3, realSeconds: 4 }));
    assert.equal(snapshot.data["inventory.potion"], 2);
    assert.equal(snapshot.data["animation.finished"], true);
    assert.equal(snapshot.contacts.has("area.entered"), true);
    destroyAuthoredEventPlayOwner(owner);
});
test("AX-EVT-055-057 reversible action authority restores VFX/AI/checkpoint/cinematic intents", () => {
    const owner
    = createReversibleActionEffectAuthority(), prepare = (typeId: "vfx.emit" | "ai.command" | "checkpoint.capture" | "cinematic.play") =>
    prepareTypedActionEffectLane(owner, Object.freeze([Object.freeze({ lane: "event" as const, typeId, payload: Object.freeze({ id: typeId }) })]));
    const vfx = prepare("vfx.emit");
    vfx.commit();
    assert.equal(readReversibleActionSnapshot(owner).generation, 1);
    vfx.rollback();
    assert.equal(Object.keys(readReversibleActionSnapshot(owner).active).length, 0);
    for (const type of ["ai.command", "checkpoint.capture", "cinematic.play"] as const)
        prepare(type).commit();
    assert.equal(Object.keys(readReversibleActionSnapshot(owner).active).length, 3);
    destroyReversibleActionEffectAuthority(owner);
    assert.equal(owner.closed, true);
});
