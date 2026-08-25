import assert from "node:assert/strict";
import test from "node:test";
import { testAabbContact, testCapsuleCapsuleContact, testPhysicsCapsuleAabb, testPhysicsObbObb,
testPhysicsSphereObb, testSphereAabbContact, testSphereCapsuleContact, testSphereSphereContact } from "../src/physics/analytic-contacts.ts";
test("AX-PHY-015 sphere contacts cover separation, touch, penetration, and symmetry", () => {
    const ab = new Float64Array(4), ba = new Float64Array(4);
    assert.equal(testSphereSphereContact(0, 0, 0, 1, 3, 0, 0, 1, ab), 0);
    assert.equal(ab[0], 1);
    assert.equal(testSphereSphereContact(0, 0, 0, 1, 2, 0, 0, 1, ab), 1);
    assert.equal(ab[0], 0);
    testSphereSphereContact(0, 0, 0, 1, 1, 0, 0, 1, ab);
    testSphereSphereContact(1, 0, 0, 1, 0, 0, 0, 1, ba);
    assert.equal(ab[0], ba[0]);
    assert.equal(ab[1], -ba[1]);
});
test("AX-PHY-016/019 capsule contacts match sampled upper bounds and reverse symmetry", () => {
    let random = 0x27a11;
    const ab = new Float64Array(4), ba = new Float64Array(4);
    for (let sample = 0; sample < 200; sample += 1) {
        const value = () => {
            random = Math.imul(random ^ sample, 16777619) >>> 0;
            return (random
                % 2000) / 100 - 10;
        }, a = [value(), value(), value(), value(), value(), value()], b = [value(), value(), value(), value(), value(), value()];
        testCapsuleCapsuleContact(a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, .5, b[0]!, b[1]!, b[2]!, b[3]!, b[4]!, b[5]!, .75, ab);
        testCapsuleCapsuleContact(b[0]!, b[1]!, b[2]!, b[3]!, b[4]!, b[5]!, .75, a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, .5, ba);
        assert.ok(Math.abs(ab[0]! - ba[0]!) < 1e-10);
        assert.ok(Math.abs(ab[1]! + ba[1]!) < 1e-10 || Math.abs(ab[0]! + 1.25) < 1e-12);
        let upper = Infinity;
        for (let left = 0; left <= 30; left += 1)
            for (let right = 0; right <= 30; right += 1) {
                const s = left / 30, t = right / 30, dx = a[0]! + (a[3]! - a[0]!) * s - b[0]! - (b[3]! - b[0]!) * t,
                dy = a[1]! + (a[4]! - a[1]!) * s - b[1]! - (b[4]! - b[1]!) * t, dz = a[2]! + (a[5]! - a[2]!) * s - b[2]! - (b[5]! - b[2]!) * t;
                upper = Math.min(upper, Math.hypot(dx, dy, dz));
            }
        assert.ok(ab[0]! + 1.25 <= upper + 1e-9);
        testSphereCapsuleContact(a[0]!, a[1]!, a[2]!, .5, b[0]!, b[1]!, b[2]!, b[3]!, b[4]!, b[5]!, .75, ab);
        assert.ok(Number.isFinite(ab[0]));
    }
});
test("AX-PHY-017/018 report inside faces and tangential AABB separation", () => {
    const output = new Float64Array(4);
    assert.equal(testSphereAabbContact(0, 0, 0, .5, -1, -2, -3, 1, 2, 3, output), 1);
    assert.equal(output[0], -1.5);
    assert.equal(output[1], -1);
    assert.equal(testSphereAabbContact(2, 0, 0, .5, -1, -1, -1, 1, 1, 1, output), 0);
    assert.equal(output[0], .5);
    assert.equal(testAabbContact(-1, -1, -1, 1, 1, 1, 2, 3, -1, 4, 5, 1, output), 0);
    assert.equal(output[2], 1);
    assert.equal(testAabbContact(-1, -1, -1, 1, 1, 1, 1, -1, -1, 3, 1, 1, output), 1);
    assert.equal(output[0], 0);
});
test("AX-PHY-015–019 reject atomically and construct no typed arrays when warm", () => {
    const output = new Float64Array([9, 8, 7, 6]);
    assert.throws(() => testSphereSphereContact(0, 0, 0, 0, 1, 0, 0, 1, output), /radius/u);
    assert.deepEqual(output, new Float64Array([9, 8, 7, 6]));
    assert.throws(() => testAabbContact(1, 0, 0, -1, 1, 1, 0, 0, 0, 1, 1, 1, output), /AABB/u);
    assert.deepEqual(output, new Float64Array([9, 8, 7, 6]));
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 100000; index += 1)
            testCapsuleCapsuleContact(0, 0, 0, 0, 1, 0, .5, 1, 0, 0, 1, 1, 0, .5, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
});
test("AX-PHY-033 sphere OBB handles identity, rotation, interior, and warm allocation", () => {
    const output = new Float64Array(4);
    assert.equal(testPhysicsSphereObb(2, 0, 0, .5, 0, 0, 0, 1, 2, 3, 0, 0, 0, 1, output), 0);
    assert.equal(output[0], .5);
    assert.equal(output[1], -1);
    assert.equal(testPhysicsSphereObb(0, 0, 0, .5, 0, 0, 0, 1, 2, 3, 0, 0, 0, 1, output), 1);
    assert.equal(output[0], -1.5);
    const sine = Math.SQRT1_2;
    assert.equal(testPhysicsSphereObb(0, 0, 2, .5, 0, 0, 0, 1, 2, 3, 0, sine, 0, sine, output), 0);
    assert.ok(Math.abs(output[0] - .5) < 1e-12 && Math.abs(output[3] + 1) < 1e-12);
    assert.throws(() => testPhysicsSphereObb(0, 0, 0, .5, 0, 0, 0, 1, 1, 1, 0, 0, 0, 2, output), RangeError);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            testPhysicsSphereObb(2, 0, 0, .5, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
});
test("AX-PHY-034 capsule AABB matches dense distance controls and intersection policy", () => {
    const output = new Float64Array(7);
    assert.equal(testPhysicsCapsuleAabb(-2, 0, 0, 2, 0, 0, .5, -1, -1, -1, 1, 1, 1, output), 1);
    assert.equal(output[0], -.5);
    assert.equal(output[1], -1);
    assert.equal(testPhysicsCapsuleAabb(0, 0, 0, 0, .5, 0, .25, -1, -2, -3, 1, 2, 3, output), 1);
    assert.equal(output[0], -.25);
    assert.equal(output[1], -1);
    let seed = 0x34aabb;
    for (let sample = 0; sample < 500; sample += 1) {
        const value = () => { seed = Math.imul(seed ^ sample, 16777619) >>> 0; return (seed % 800) / 100 - 4; };
        const a = [value(), value(), value()], b = [value(), value(), value()];
        const status = testPhysicsCapsuleAabb(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, .2, -1, -1, -1, 1, 1, 1, output);
        let dense = Infinity;
        for (let step = 0; step <= 2000; step += 1) {
            const t = step / 2000, x = a[0]! + (b[0]! - a[0]!) * t, y = a[1]! + (b[1]! - a[1]!) * t,
            z = a[2]! + (b[2]! - a[2]!) * t, qx = Math.min(1, Math.max(-1, x)), qy = Math.min(1, Math.max(-1, y)), qz = Math.min(1, Math.max(-1, z));
            dense = Math.min(dense, Math.hypot(qx - x, qy - y, qz - z));
        }
        assert.ok(output[0]! <= dense - .2 + 1e-7);
        assert.equal(status, output[0]! <= 0 ? 1 : 0);
    }
    assert.throws(() => testPhysicsCapsuleAabb(0, 0, 0, 1, 0, 0, .5, 1, 0, 0, -1, 1, 1, output), RangeError);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            testPhysicsCapsuleAabb(-2, index % 3, 0, 2, 0, 0, .5, -1, -1, -1, 1, 1, 1, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
});
test("AX-PHY-035 OBB SAT matches independent rotated-box projections", () => {
    const output = new Float64Array(31), reverse = new Float64Array(31);
    const a = new Float64Array([0, 0, 0, 1.5, 1, .75, 0, 0, 0, 1]), b = new Float64Array([4, 0, 0, 1.5, 1, .75, 0, 0, 0, 1]);
    assert.equal(testPhysicsObbObb(a, b, output), 0);
    assert.equal(output[0], 1);
    assert.equal(output[1], 1);
    b[0] = 3;
    assert.equal(testPhysicsObbObb(a, b, output), 1);
    assert.equal(output[0], 0);
    let seed = 0x350bb;
    for (let sample = 0; sample < 5000; sample += 1) {
        seed = Math.imul(seed ^ sample, 16777619) >>> 0;
        const aa = (seed % 6283) / 1000;
        seed = Math.imul(seed, 16777619) >>> 0;
        const ba = (seed % 6283) / 1000;
        seed = Math.imul(seed, 16777619) >>> 0;
        const x = (seed % 8000) / 1000 - 4;
        seed = Math.imul(seed, 16777619) >>> 0;
        const y = (seed % 8000) / 1000 - 4;
        a.set([0, 0, 0, 1.5, 1, .75, 0, 0, Math.sin(aa / 2), Math.cos(aa / 2)]);
        b.set([x, y, 0, 1.5, 1, .75, 0, 0, Math.sin(ba / 2), Math.cos(ba / 2)]);
        const axes = [aa, aa + Math.PI / 2, ba, ba + Math.PI / 2];
        let expected = true;
        for (const angle of axes) {
            const ux = Math.cos(angle), uy = Math.sin(angle), centre = x * ux + y * uy, ra = 1.5 * Math
                .abs(Math.cos(angle - aa)) + Math.abs(Math.sin(angle - aa)), rb = 1.5 * Math.abs(Math.cos(angle - ba)) + Math.abs(Math.sin(angle - ba));
            if (Math.abs(centre) > ra + rb + 1e-12)
                expected = false;
        }
        assert.equal(testPhysicsObbObb(a, b, output) === 1, expected);
        assert.equal(testPhysicsObbObb(b, a, reverse) === 1, expected);
        assert.ok(Math.abs(output[0]! - reverse[0]!) < 1e-9);
        const projected = x * output[1]! + y * output[2]!;
        if (Math.abs(projected) > 1e-10)
            assert.ok(output[1]! * reverse[1]! + output[2]! * reverse[2]! + output[3]! * reverse[3]! < -.999999);
    }
    assert.throws(() => testPhysicsObbObb(a, new Float64Array(9), output), RangeError);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            testPhysicsObbObb(a, b, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
});
