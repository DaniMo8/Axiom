import assert from "node:assert/strict";
import test from "node:test";
import { prepareEventChainEffectLane } from "../src/gameplay/event-chain-effect-lane.ts";
import { createEventTimeScheduler, destroyEventTimeScheduler, drainDueAuthoredEvents } from "../src/gameplay/event-time-scheduler.ts";
test("AX-EVT-025 commits and reverses chained scheduling", () => {
    const scheduler = createEventTimeScheduler(), id = "a"
        .repeat(32), candidate = prepareEventChainEffectLane(scheduler, Object.freeze([Object.freeze({ lane: "event" as const, typeId: "event.schedule",
            payload: Object.freeze({ eventId: id, kind: "scene.loaded", dueTick: 4 }) })]));
    candidate.commit();
    assert.equal(scheduler.pendingCount, 1);
    candidate.rollback();
    assert.equal(drainDueAuthoredEvents(scheduler, 4, 1).length, 0);
    destroyEventTimeScheduler(scheduler);
});
