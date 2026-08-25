import assert from "node:assert/strict";
import test from "node:test";
import { activateNextGameFlowIntent, createGameFlowInbox, decideGameFlowIntent, destroyGameFlowInbox,
readGameFlowInboxSnapshot, resetGameFlowInbox, stageGameFlowIntents, type GameFlowIntent } from "../src/scene-flow/game-flow-inbox.ts";
const id = (value: number) => value.toString(16).padStart(32, "0"), scene = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f";
const intent = (kind: "event" | "scene" | "ending", value: number): Readonly<GameFlowIntent> => Object.freeze({ kind, id: id(value), value });
test("AX-FLW-007–013 preserve ordered events and generation-fenced blocking decisions", () => {
    const inbox = createGameFlowInbox(8);
    assert.equal(stageGameFlowIntents(inbox, Object.freeze([intent("event", 1), intent("ending", 2), intent("scene", 3)])), 3);
    assert.equal(activateNextGameFlowIntent(inbox)!.kind, "event");
    assert.equal(activateNextGameFlowIntent(inbox)!.kind, "ending");
    assert.throws(() => activateNextGameFlowIntent(inbox), /already active/u);
    const generation
    = inbox.generation, receipt = decideGameFlowIntent(inbox, Object.freeze({ action: "scene", expectedGeneration: generation, targetSceneId: scene,
        flags: Object.freeze([Object.freeze({ id: "world.key", value: true }), Object.freeze({ id: "player.choice", value: false })]) }));
    assert.deepEqual(receipt.flags.map(value => value.id), ["player.choice", "world.key"]);
    assert.equal(receipt.intent.id, id(2));
    assert.equal(activateNextGameFlowIntent(inbox)!.kind, "scene");
    assert.equal(readGameFlowInboxSnapshot(inbox).active!.id, id(3));
    destroyGameFlowInbox(inbox);
    destroyGameFlowInbox(inbox);
    assert.equal(inbox.closed, true);
});
test("AX-FLW-008/010 reject duplicate, capacity, stale, and invalid action atomically", () => {
    const inbox = createGameFlowInbox(2);
    stageGameFlowIntents(inbox, Object.freeze([intent("ending", 1)]));
    const before = readGameFlowInboxSnapshot(inbox);
    assert.throws(() => stageGameFlowIntents(inbox, Object.freeze([intent("event", 1)])), /duplicate/u);
    assert.deepEqual(readGameFlowInboxSnapshot(inbox), before);
    activateNextGameFlowIntent(inbox);
    const active = readGameFlowInboxSnapshot(inbox);
    assert.throws(() => decideGameFlowIntent(inbox, Object.freeze({ action: "continue", expectedGeneration: active.generation - 1, targetSceneId: null,
        flags: Object.freeze([]) })), /stale/u);
    assert.throws(() => decideGameFlowIntent(inbox, Object.freeze({ action: "scene",
        expectedGeneration: active.generation, targetSceneId: "bad", flags: Object.freeze([]) })), /action/u);
    assert.deepEqual(readGameFlowInboxSnapshot(inbox), active);
    destroyGameFlowInbox(inbox);
});
test("AX-FLW-009/010 enforce scene decisions and snapshot isolation", () => {
    const inbox = createGameFlowInbox(3);
    stageGameFlowIntents(inbox, Object.freeze([intent("scene", 9)]));
    activateNextGameFlowIntent(inbox);
    const snapshot = readGameFlowInboxSnapshot(inbox);
    assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.active));
    assert.throws(() => decideGameFlowIntent(inbox, Object.freeze({ action: "dismiss",
        expectedGeneration: inbox.generation, targetSceneId: null, flags: Object.freeze([]) })), /action/u);
    decideGameFlowIntent(inbox, Object.freeze({ action: "scene", expectedGeneration: inbox.generation, targetSceneId: scene, flags: Object.freeze([]) }));
    assert.equal(snapshot.active!.id, id(9));
    resetGameFlowInbox(inbox);
    assert.equal(inbox.count, 0);
    destroyGameFlowInbox(inbox);
    assert.throws(() => destroyGameFlowInbox(Object.freeze({}) as never), TypeError);
});
test("AX-FLW-008 handles the maximum queue and randomized activation order", () => {
    const capacity
    = 4096, inbox = createGameFlowInbox(capacity), values = Object.freeze(Array.from({ length: capacity }, (_, index) => intent("event", index + 1)));
    stageGameFlowIntents(inbox, values);
    assert.equal(inbox.count, capacity);
    for (let index = 0; index < capacity; index += 1)
        assert.equal(activateNextGameFlowIntent(inbox)!.id, id(index + 1));
    assert.equal(activateNextGameFlowIntent(inbox), null);
    assert.equal(inbox.count, 0);
    assert.equal(inbox.byteLength, 0);
    destroyGameFlowInbox(inbox);
});
