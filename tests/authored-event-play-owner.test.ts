import assert from "node:assert/strict";
import test from "node:test";
import { createAuthoredEventPlayOwner, destroyAuthoredEventPlayOwner,
publishAuthoredEventConditions, readAuthoredEventConditions, serviceAuthoredEventPlayOwner } from "../src/gameplay/authored-event-play-owner.ts";
import type { EffectLaneCommand, EffectLanePreparer } from "../src/gameplay/effect-transaction-coordinator.ts";
test("AX-EVT-049-053 Play owns lowering, live conditions and reversible lane preparation", () => {
    const nodeId = "1".repeat(32), nodes = Object.freeze([Object.freeze({ id: nodeId, typeId: "input.activate",
            targetEntityId: null, nextIds: Object.freeze([]) })]), records = Object.freeze([Object.freeze({ nodeId, dueTick: 2,
            conditions: Object.freeze([Object.freeze({ kind: "input" as const, key: "player.interact", operator: "active" as const,
                    value: true as const })]), effects: Object.freeze([Object.freeze({ lane: "ui" as const, typeId: "ui.message",
                    payload: Object.freeze({ text: "Opened" }) })]) })]), committed: string[] = [];
    const prepare = Object.freeze((commands: readonly EffectLaneCommand[]) => {
        const prior = committed.length;
        return Object.freeze({ commit: () => { committed.push(...commands.map(command => command.typeId)); },
            rollback: () => { committed.length = prior; } });
    }) as EffectLanePreparer;
    const owner = createAuthoredEventPlayOwner(nodes, records, 8, Object.freeze({ data: prepare, spawn: prepare, scene: prepare, ui: prepare }));
    assert.equal(serviceAuthoredEventPlayOwner(owner, 1, 4).length, 0);
    const published = publishAuthoredEventConditions(owner, 0, Object.freeze({ "player.health": 4 }), Object.freeze(["player.interact"]), Object.freeze([]));
    assert.equal(published.generation, 1);
    assert.equal(readAuthoredEventConditions(owner).inputs.has("player.interact"), true);
    assert.equal(serviceAuthoredEventPlayOwner(owner, 2, 4)[0]!.passed, true);
    assert.deepEqual(committed, ["ui.message"]);
    assert.throws(() => publishAuthoredEventConditions(owner, 0, Object.freeze({}), Object.freeze([]), Object.freeze([])), /stale/u);
    destroyAuthoredEventPlayOwner(owner);
    assert.equal(owner.closed, true);
});
