import assert from "node:assert/strict";
import test from "node:test";
import { generateCompoundChildContact } from "../src/physics/compound-manifold-generator.ts";
import type { CompoundBodyObservation, CompoundChild } from "../src/physics/compound-contact-observation.ts";
const q = Object.freeze([0, 0, 0, 1]) as readonly [
    number,
    number,
    number,
    number
], id = "a0000000000000000000000000000001";
const body = (x: number, orientation = q): CompoundBodyObservation => Object.freeze({ id,
    position: Object.freeze([x, 0, 0]) as readonly [
        number,
        number,
        number
    ], orientation,
    sleeping: false, children: Object.freeze([]) });
const sphere = Object.freeze({ kind: "sphere", offset: Object.freeze([0, 0, 0]), radius: 1 }) as CompoundChild;
const box = Object.freeze({ kind: "box", offset: Object.freeze([0, 0, 0]), halfExtents: Object.freeze([1, 1, 1]) }) as CompoundChild;
test("AX-PHY-080 generates exact stable sphere manifold data", () => {
    const out = new Float64Array(8);
    assert.equal(generateCompoundChildContact(body(0), sphere, body(1.5), sphere, out), 1);
    assert.deepEqual([...out], [1, 0, 0, .5, .75, 0, 0, 16]);
});
test("AX-PHY-080 executes all OBB SAT axes with A-to-B normal", () => {
    const out = new Float64Array(8), rotated = Object.freeze([0, 0, Math.sin(.3), Math.cos(.3)]) as typeof q;
    assert.equal(generateCompoundChildContact(body(0), box, body(1.5, rotated), box, out), 1);
    assert.ok(out[3]! >= 0);
    assert.ok(out[0]! > 0);
    assert.ok(out[7]! >= 0 && out[7]! < 15);
    assert.equal(generateCompoundChildContact(body(0), box, body(10, rotated), box, out), 0);
});
test("AX-PHY-080 generates sphere OBB contact and validates output", () => {
    const out = new Float64Array(8);
    assert.equal(generateCompoundChildContact(body(0), sphere, body(1.5), box, out), 1);
    assert.ok(out[3]! >= 0);
    assert.throws(() => generateCompoundChildContact(body(0), sphere, body(0), box, new Float64Array(7)), /output/u);
});
