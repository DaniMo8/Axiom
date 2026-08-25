import assert from "node:assert/strict";
import test from "node:test";
import { composeAuthoredRuntimeEvent } from "../src/gameplay/event-runtime-definition.ts";
import { createEventDebugSession,
destroyEventDebugSession, seekEventDebugSession, setEventDebugBreakpoint, stepEventDebugSession } from "../src/gameplay/event-debug-session.ts";
const empty = Object.freeze([]);
const event = (id: string, tick: number) => composeAuthoredRuntimeEvent(id, "test.event", tick, empty, empty);
const context = Object.freeze({ data: Object.freeze({}), inputs: Object.freeze(new Set<string>()),
    contacts: Object.freeze(new Set<string>()) });
test("AX-EVT-035..039 sort, seek, break and step without executing effects", () => {
    const later = event("b".repeat(32), 8), first = event("a".repeat(32), 2);
    const owner = createEventDebugSession(Object.freeze([later, first]));
    setEventDebugBreakpoint(owner, later.id, true);
    assert.equal(stepEventDebugSession(owner, context).eventId, first.id);
    seekEventDebugSession(owner, later.id);
    const receipt = stepEventDebugSession(owner, context);
    assert.equal(receipt.breakpoint, true);
    assert.equal(receipt.complete, true);
    destroyEventDebugSession(owner);
    assert.throws(() => stepEventDebugSession(owner, context), /closed/u);
});
