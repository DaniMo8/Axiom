import assert from "node:assert/strict";
import test from "node:test";
import { cancelAuthoredEvent,
createEventTimeScheduler, destroyEventTimeScheduler, drainDueAuthoredEvents, scheduleAuthoredEvent } from "../src/gameplay/event-time-scheduler.ts";
const id = (value: string) => value.repeat(32);
test("AX-EVT-009–013 schedule, cancel and bounded-drain deterministically", () => {
    const owner = createEventTimeScheduler();
    scheduleAuthoredEvent(owner, id("b"), "time.elapsed", 4);
    scheduleAuthoredEvent(owner, id("a"), "input.action", 4);
    scheduleAuthoredEvent(owner, id("c"), "data.changed", 9);
    assert.equal(cancelAuthoredEvent(owner, id("c")), true);
    assert.deepEqual(drainDueAuthoredEvents(owner, 4, 1).map(value => value.eventId), [id("a")]);
    assert.deepEqual(drainDueAuthoredEvents(owner, 4, 4).map(value => value.eventId), [id("b")]);
    destroyEventTimeScheduler(owner);
});
test("AX-EVT-010 rejects duplicate IDs", () => {
    const owner = createEventTimeScheduler();
    scheduleAuthoredEvent(owner, id("a"), "contact.enter", 0);
    assert.throws(() => scheduleAuthoredEvent(owner, id("a"), "ui.click", 1), /invalid/u);
    destroyEventTimeScheduler(owner);
});
