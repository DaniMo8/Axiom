import assert from "node:assert/strict";
import test from "node:test";
import { createEventRetryPolicy, destroyEventRetryPolicy, readEventDeadLetters, recordEventFailure } from "../src/gameplay/event-retry-policy.ts";
test("AX-EVT-027–030 back off deterministically then bound dead letters", () => {
    const owner = createEventRetryPolicy(2, 4, 1), id = "a".repeat(32);
    assert.deepEqual(recordEventFailure(owner, id, 10, "failed"), { retry: true, attempt: 1, dueTick: 14, deadLettered: false });
    assert.equal(recordEventFailure(owner, id, 14, "failed").dueTick, 22);
    assert.equal(recordEventFailure(owner, id, 22, "failed").deadLettered, true);
    assert.equal(readEventDeadLetters(owner)[0]!.attempt, 3);
    destroyEventRetryPolicy(owner);
});
