import assert from "node:assert/strict";
import test from "node:test";
import { createPhysicsConvexWorkspace, destroyPhysicsConvexWorkspace, testPhysicsConvexDistance } from "../src/physics/convex-distance.ts";
function box(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, reverse = false): Float64Array {
    const values: number[] = [];
    for (const z of [-hz, hz])
        for (const y of [-hy, hy])
            for (const x of [-hx, hx])
                values.push(cx + x, cy + y, cz + z);
    if (reverse) {
        const reordered: number[] = [];
        for (let index = values.length - 3; index >= 0; index -= 3)
            reordered.push(values[index]!, values[index + 1]!, values[index + 2]!);
        return Float64Array.from(reordered);
    }
    return Float64Array.from(values);
}
test("AX-PHY-036–038 convex distance returns exact box separation, witnesses, overlap, and lifecycle", () => {
    const owner = createPhysicsConvexWorkspace(256, 32), output = new Float64Array(10), a = box(0, 0, 0, 1, 1, 1), b = box(4, 0, 0, 1, 1, 1);
    assert.equal(testPhysicsConvexDistance(owner, a, 8, b, 8, output), 0);
    assert.ok(Math.abs(output[0]! - 2) < 1e-10);
    assert.ok(Math.abs(output[1]! - 1) < 1e-10);
    assert.ok(Math.abs(output[4]! - 1) < 1e-10);
    assert.ok(Math.abs(output[7]! - 3) < 1e-10);
    assert.equal(testPhysicsConvexDistance(owner, a, 8, box(1, 0, 0, 1, 1, 1), 8, output), 1);
    assert.equal(output[0], 0);
    const bytes = owner.byteLength;
    assert.ok(bytes > 0 && bytes < 65536);
    destroyPhysicsConvexWorkspace(owner);
    destroyPhysicsConvexWorkspace(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.byteLength, 0);
    assert.throws(() => testPhysicsConvexDistance(owner, a, 8, b, 8, output), TypeError);
});
test("AX-PHY-037 matches randomized axis-aligned box distance and vertex reorder", () => {
    const owner = createPhysicsConvexWorkspace(16, 32), first = new Float64Array(10), second = new Float64Array(10);
    let seed = 0x37c0de;
    for (let sample = 0; sample < 10000; sample += 1) {
        seed = Math.imul(seed ^ sample, 16777619) >>> 0;
        const x = (seed % 10000) / 1000 - 5;
        seed = Math.imul(seed, 16777619) >>> 0;
        const y = (seed % 10000) / 1000 - 5;
        seed = Math.imul(seed, 16777619) >>> 0;
        const z = (seed % 10000) / 1000 - 5;
        const a = box(0, 0, 0, 1, 1, 1), b = box(x, y, z, .5, .75, 1.25), reordered = box(x, y, z, .5, .75, 1.25, true);
        const gx
        = Math.max(0, Math.abs(x) - 1.5), gy = Math.max(0, Math.abs(y) - 1.75), gz = Math.max(0, Math.abs(z) - 2.25), expected = Math.hypot(gx, gy, gz);
        const status = testPhysicsConvexDistance(owner, a, 8, b, 8, first), reorderedStatus = testPhysicsConvexDistance(owner, a, 8, reordered, 8, second);
        assert.notEqual(status, -1);
        assert.notEqual(reorderedStatus, -1);
        assert.ok(Math.abs(first[0]! - expected) < 1e-7);
        assert.ok(Math.abs(second[0]! - expected) < 1e-7);
        assert.equal(status, expected <= 1e-9 ? 1 : 0);
        assert.equal(reorderedStatus, status);
    }
    destroyPhysicsConvexWorkspace(owner);
});
test("AX-PHY-037 rejects malformed authority atomically and allocates no typed hot storage", () => {
    const owner = createPhysicsConvexWorkspace(8, 16), a = box(0, 0, 0, 1, 1, 1), b = box(3, 0, 0, 1, 1, 1), output = new Float64Array(10);
    assert.throws(() => testPhysicsConvexDistance(owner, a, 3, b, 8, output), RangeError);
    assert.throws(() => testPhysicsConvexDistance(owner, a, 8, b, 8, new Float64Array(9)), RangeError);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            assert.notEqual(testPhysicsConvexDistance(owner, a, 8, b, 8, output), -1);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyPhysicsConvexWorkspace(owner);
    assert.throws(() => destroyPhysicsConvexWorkspace(Object.freeze({}) as never), TypeError);
});
test("AX-PHY-037 matches rotated-box SAT and coordinate-canonical reorder", () => {
    const owner = createPhysicsConvexWorkspace(16, 64), output = new Float64Array(10), reorderedOutput = new Float64Array(10);
    let seed = 0x37a7;
    const rotated = (cx: number, cy: number, angle: number, reverse = false) => {
        const values: number[] = [], cosine = Math.cos(angle), sine = Math.sin(angle);
        for (const z of [-.75, .75])
            for (const y of [-1, 1])
                for (const x of [-1.5, 1.5])
                    values.push(cx + x * cosine - y * sine, cy + x * sine + y * cosine, z);
        if (reverse) {
            const copy: number[] = [];
            for (let index = values.length - 3; index >= 0; index -= 3)
                copy.push(values[index]!, values[index + 1]!, values[index + 2]!);
            return Float64Array.from(copy);
        }
        return Float64Array.from(values);
    };
    for (let sample = 0; sample < 5000; sample += 1) {
        seed = Math.imul(seed ^ sample, 16777619) >>> 0;
        const aa = (seed % 6283) / 1000;
        seed = Math.imul(seed, 16777619) >>> 0;
        const ba = (seed % 6283) / 1000;
        seed = Math.imul(seed, 16777619) >>> 0;
        const x = (seed % 9000) / 1000 - 4.5;
        seed = Math.imul(seed, 16777619) >>> 0;
        const y = (seed % 9000) / 1000 - 4.5;
        let expected = true;
        for (const axis of [aa, aa + Math.PI / 2, ba, ba + Math.PI / 2]) {
            const projection = x * Math.cos(axis) + y * Math.sin(axis), ra = 1.5 * Math
                .abs(Math.cos(axis - aa)) + Math.abs(Math.sin(axis - aa)), rb = 1.5 * Math.abs(Math.cos(axis - ba)) + Math.abs(Math.sin(axis - ba));
            if (Math.abs(projection) > ra + rb + 1e-9)
                expected = false;
        }
        const a = rotated(0, 0, aa), b = rotated(x, y, ba), reverse = rotated(x, y, ba, true);
        assert.equal(testPhysicsConvexDistance(owner, a, 8, b, 8, output) === 1, expected);
        assert.equal(testPhysicsConvexDistance(owner, a, 8, reverse, 8, reorderedOutput) === 1, expected);
        assert.ok(Math.abs(output[0]! - reorderedOutput[0]!) < 1e-8);
    }
    destroyPhysicsConvexWorkspace(owner);
});
