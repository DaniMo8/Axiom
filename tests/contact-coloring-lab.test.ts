import assert from "node:assert/strict";
import test from "node:test";
import { colorContactConstraints, measureContactColoring } from "../experiments/contact-coloring-lab.ts";
test("M27 canonical contact colors are independent and reorder-identical", () => {
    const result = measureContactColoring();
    assert.equal(result.conflictCount, 0);
    assert.equal(result.forwardHash, result.reverseHash);
    assert.ok(result.colorBytes / result.constraintCount <= 1);
    assert.ok(result.colorCount <= 4);
});
test("M27 contact coloring handles empty and maximum-degree star controls", () => {
    const empty = colorContactConstraints(1, []);
    assert.equal(empty.colorCount, 0);
    const star = colorContactConstraints(5, [
        { bodyA: 0, bodyB: 1, id: 0 }, { bodyA: 0, bodyB: 2, id: 1 },
        { bodyA: 0, bodyB: 3, id: 2 }, { bodyA: 0, bodyB: 4, id: 3 }
    ]);
    assert.equal(star.colorCount, 4);
});
test("M27 contact coloring rejects malformed bodies, duplicate IDs, and color overflow", () => {
    assert.throws(() => colorContactConstraints(2, [{ bodyA: 0, bodyB: 0, id: 0 }]), RangeError);
    assert.throws(() => colorContactConstraints(3, [
        { bodyA: 0, bodyB: 1, id: 0 }, { bodyA: 1, bodyB: 2, id: 0 }
    ]), RangeError);
    const star = Array.from({ length: 65 }, (_, index) => ({ bodyA: 0, bodyB: index + 1, id: index }));
    assert.throws(() => colorContactConstraints(66, star), /color ceiling/);
});
