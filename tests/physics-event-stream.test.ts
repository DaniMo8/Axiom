import assert from "node:assert/strict";
import test from "node:test";
import { createPhysicsEventStream,
destroyPhysicsEventStream, readPhysicsEvents, readPhysicsEventStreamSnapshot, updatePhysicsEventStream } from "../src/physics/physics-event-stream.ts";
const a = "a0000000000000000000000000000001", b = "b0000000000000000000000000000002";
const contact = (bodyA: string, bodyB: string) => Object.freeze({ bodyA, bodyB });
const sleep = (bodyId: string, sleeping: boolean) => Object.freeze({ bodyId, sleeping });
test("AX-PHY-074–078 publish deterministic contact and settle transitions", () => {
    const stream = createPhysicsEventStream(4, 4);
    updatePhysicsEventStream(stream, 1, Object.freeze([contact(b, a)]), Object.freeze([sleep(a, false), sleep(b, false)]));
    assert.deepEqual(readPhysicsEvents(stream).map(event => event.kind), ["contact-began"]);
    updatePhysicsEventStream(stream, 2, Object.freeze([contact(a, b)]), Object.freeze([sleep(b, true), sleep(a, false)]));
    assert.deepEqual(readPhysicsEvents(stream).map(event => event.kind), ["body-settled", "contact-persisted"]);
    updatePhysicsEventStream(stream, 3, Object.freeze([]), Object.freeze([sleep(a, false), sleep(b, false)]));
    assert.deepEqual(readPhysicsEvents(stream).map(event => event.kind), ["body-woke", "contact-ended"]);
    assert.deepEqual(readPhysicsEventStreamSnapshot(stream), { tick: 3, generation: 3, contactCount: 0, bodyCount: 2,
        eventCount: 2, byteLength: 192 });
    destroyPhysicsEventStream(stream);
    destroyPhysicsEventStream(stream);
    assert.equal(stream.closed, true);
    assert.equal(stream.byteLength, 0);
});
test("AX-PHY-075 rejects duplicates and preserves prior publication atomically", () => {
    const stream = createPhysicsEventStream(2, 2);
    updatePhysicsEventStream(stream, 1, Object.freeze([contact(a, b)]), Object.freeze([]));
    const before = readPhysicsEvents(stream);
    assert.throws(() => updatePhysicsEventStream(stream, 2, Object.freeze([contact(a, b), contact(b, a)]), Object.freeze([])), /duplicate/u);
    assert.equal(stream.tick, 1);
    assert.deepEqual(readPhysicsEvents(stream), before);
    assert.throws(() => updatePhysicsEventStream(stream, 3, Object.freeze([]), Object.freeze([])), /update/u);
});
test("AX-PHY-074–075 reject malformed bounds and ownership", () => {
    assert.throws(() => createPhysicsEventStream(0, 1), /capacity/u);
    const stream = createPhysicsEventStream(1, 1);
    assert.throws(() => updatePhysicsEventStream(stream, 1, [contact(a, b)], Object.freeze([])), /update/u);
    assert.throws(() => updatePhysicsEventStream(stream, 1, Object.freeze([contact(a, a)]), Object.freeze([])), /contact/u);
});
