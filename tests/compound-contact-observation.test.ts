import assert from "node:assert/strict";
import test from "node:test";
import { publishCompoundContactObservations, type CompoundBodyObservation, type CompoundChild } from "../src/physics/compound-contact-observation.ts";
import { createPhysicsEventStream, readPhysicsEvents } from "../src/physics/physics-event-stream.ts";
const q = Object.freeze([0, 0, Math.sin(Math.PI / 8), Math.cos(Math.PI / 8)]) as readonly [
    number,
    number,
    number,
    number
];
const sphere = Object.freeze({ kind: "sphere" as const, offset: Object.freeze([0, 0, 0]) as readonly [
        number,
        number,
        number
    ], radius: .5 });
const box = Object.freeze({ kind: "box" as const, offset: Object.freeze([0, 0, 0]) as readonly [
        number,
        number,
        number
    ],
    halfExtents: Object.freeze([1, .25, .25]) as readonly [
        number,
        number,
        number
    ] });
function body(id: string, x: number, child: CompoundChild = box): CompoundBodyObservation {
    return Object.freeze({ id, position: Object.freeze([x, 0, 0]) as readonly [
            number,
            number,
            number
        ],
        orientation: q, sleeping: false, children: Object.freeze([child]) });
}
const a = "a0000000000000000000000000000001", b = "b0000000000000000000000000000002";
test("AX-PHY-079 detects reordered oriented box and sphere compound overlaps", () => {
    const stream = createPhysicsEventStream(8, 4);
    assert.equal(publishCompoundContactObservations(stream, 1, Object.freeze([body(b, .25), body(a, 0)])), 1);
    assert.deepEqual(readPhysicsEvents(stream).map(event => [event.kind, event.bodyA, event.bodyB]), [["contact-began", a, b]]);
    assert.equal(publishCompoundContactObservations(stream, 2, Object.freeze([body(a, 0, sphere), body(b, .7)])), 1);
    assert.equal(readPhysicsEvents(stream)[0]!.kind, "contact-persisted");
    publishCompoundContactObservations(stream, 3, Object.freeze([body(a, 0), body(b, 10)]));
    assert.equal(readPhysicsEvents(stream)[0]!.kind, "contact-ended");
});
test("AX-PHY-079 handles compound child pairs once per body pair", () => {
    const compound = Object.freeze({ ...body(a, 0), children: Object.freeze([sphere, box]) });
    const stream = createPhysicsEventStream(8, 4);
    publishCompoundContactObservations(stream, 1, Object.freeze([compound, body(b, .25, sphere)]));
    assert.equal(readPhysicsEvents(stream).filter(event => event.kind === "contact-began").length, 1);
});
test("AX-PHY-079 rejects duplicates before event publication", () => {
    const stream = createPhysicsEventStream(8, 4), value = body(a, 0);
    assert.throws(() => publishCompoundContactObservations(stream, 1, Object.freeze([value, value])), /duplicate/u);
    assert.equal(stream.tick, 0);
});
