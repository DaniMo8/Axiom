import assert from "node:assert/strict";
import test from "node:test";
import { createTriangleBvh,
destroyTriangleBvh, intersectTriangleBvhRay, readTriangleBvhMetrics, validateTriangleBvh } from "../src/interaction/triangle-bvh.ts";
import { intersectIndexedTriangleRay } from "../src/interaction/triangle-picking.ts";
function grid(size: number, shuffled: boolean): {
    vertices: Float32Array;
    indices: Uint32Array;
} {
    const vertices = new Float32Array(size * size * 3), triangleCount = (size - 1) * (size - 1) * 2;
    for (let y = 0; y < size; y += 1)
        for (let x = 0; x < size; x += 1) {
            const offset = (y * size + x) * 3;
            vertices[offset] = x;
            vertices[offset + 1] = y;
        }
    const source = new Uint32Array(triangleCount * 3);
    let cursor = 0;
    for (let y = 0; y < size - 1; y += 1)
        for (let x = 0; x < size - 1; x += 1) {
            const a = y * size + x, b = a + 1, c = a + size, d = c + 1;
            source[cursor++] = a;
            source[cursor++] = b;
            source[cursor++] = d;
            source[cursor++] = a;
            source[cursor++] = d;
            source[cursor++] = c;
        }
    if (!shuffled)
        return { vertices, indices: source };
    const indices = new Uint32Array(source.length), order = new Uint32Array(triangleCount);
    for (let triangle = 0; triangle < triangleCount; triangle += 1)
        order[triangle] = triangle;
    let random = 0x12345678;
    for (let index = triangleCount - 1; index > 0; index -= 1) {
        random = Math.imul(random ^ random >>> 15, 0x2c1b3c6d) >>> 0;
        const other = random % (index + 1), former = order[index]!;
        order[index] = order[other]!;
        order[other] = former;
    }
    for (let triangle = 0; triangle < triangleCount; triangle += 1)
        indices.set(source.subarray(order[triangle]! * 3, order[triangle]! * 3 + 3), triangle * 3);
    return { vertices, indices };
}
test("RAY-004 through RAY-008 own an exact order-invariant median BVH", () => {
    for (const shuffled of [false, true]) {
        const geometry = grid(101, shuffled), bvh = createTriangleBvh(geometry.vertices, geometry.indices, 3, 0, 8);
        assert.ok(Object.isFrozen(bvh));
        assert.equal(bvh.triangleCount, 20000);
        assert.ok(bvh.byteLength <= 20000 * 20 + 176);
        assert.equal(validateTriangleBvh(bvh), true);
        const output
        = new Float64Array(5), hit = intersectTriangleBvhRay(bvh, new Float32Array([50.25, 50.37, 10]), new Float32Array([0, 0, -1]), 1e-8, 0, output);
        assert.equal(hit, true);
        assert.equal(output[1], 10);
        assert.ok(output[0]! >= 0 && output[0]! < 20000);
        const metrics = readTriangleBvhMetrics(bvh);
        assert.ok(Object.isFrozen(metrics));
        assert.ok(metrics.triangleVisits <= 16);
        assert.ok(metrics.nodeVisits > 0);
        assert.equal(metrics.byteLength, bvh.byteLength);
        destroyTriangleBvh(bvh);
        destroyTriangleBvh(bvh);
        assert.equal(bvh.closed, true);
        assert.equal(bvh.byteLength, 0);
        assert.throws(() => validateTriangleBvh(bvh), TypeError);
    }
});
test("RAY-005 exactly matches linear refinement over deterministic rays", () => {
    const geometry = grid(18, true), bvh = createTriangleBvh(geometry.vertices, geometry.indices, 3, 0, 12);
    const actual = new Float64Array(5), candidate = new Float64Array(4);
    let random = 0xabcdef01;
    for (let sample = 0; sample < 100; sample += 1) {
        random = Math.imul(random ^ random >>> 16, 0x45d9f3b) >>> 0;
        const x = (random % 2000) / 100 - 1.5;
        random = Math.imul(random ^ random >>> 16, 0x45d9f3b) >>> 0;
        const y = (random % 2000) / 100 - 1.5;
        const origin = new Float32Array([x, y, 3]), direction = new Float32Array([0, 0, -2]);
        let triangle = -1, best = Infinity;
        for (let index = 0; index < geometry.indices.length / 3; index += 1)
            if (intersectIndexedTriangleRay(origin, direction, geometry.vertices, geometry.indices, index, 3, 0, 1e-8, 0, candidate)
                && (candidate[0]! < best || candidate[0] === best && index < triangle)) {
                triangle = index;
                best = candidate[0]!;
            }
        const hit = intersectTriangleBvhRay(bvh, origin, direction, 1e-8, 0, actual);
        assert.equal(hit, triangle >= 0);
        if (hit) {
            assert.equal(actual[0], triangle);
            assert.equal(actual[1], best);
        }
    }
    destroyTriangleBvh(bvh);
});
test("RAY-004/005 validate atomically and preserve misses", () => {
    const vertices = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices = new Uint16Array([0, 1, 2]);
    assert.throws(() => createTriangleBvh(vertices, indices, 3, 0, 7), RangeError);
    assert.throws(() => createTriangleBvh(vertices, new Uint16Array([0, 1, 9]), 3, 0, 8), RangeError);
    const malformed = vertices.slice();
    malformed[2] = NaN;
    assert.throws(() => createTriangleBvh(malformed, indices, 3, 0, 8), RangeError);
    const bvh = createTriangleBvh(vertices, indices, 3, 0, 8), output = new Float64Array([7, 7, 7, 7, 7]);
    assert.equal(intersectTriangleBvhRay(bvh, new Float32Array([2, 2, 1]), new Float32Array([0, 0, -1]), 1e-8, 0, output), false);
    assert.deepEqual(Array.from(output), [7, 7, 7, 7, 7]);
    assert.throws(() => intersectTriangleBvhRay(bvh, new Float32Array(3), new Float32Array(3), 1e-8, 0, output), RangeError);
    assert.deepEqual(Array.from(output), [7, 7, 7, 7, 7]);
    assert.throws(() => destroyTriangleBvh({} as never), TypeError);
    destroyTriangleBvh(bvh);
});
test("RAY-005 performs 10000 warm exact queries without typed-array construction", () => {
    const geometry = grid(20, false), bvh = createTriangleBvh(geometry.vertices, geometry.indices, 3, 0, 8);
    const origin = new Float32Array([9.25, 9.25, 2]), direction = new Float32Array([0, 0, -1]), output = new Float64Array(5);
    intersectTriangleBvhRay(bvh, origin, direction, 1e-8, 0, output);
    const constructors: Array<[
        keyof typeof globalThis,
        unknown
    ]> = [["Float32Array", globalThis.Float32Array],
        ["Float64Array", globalThis.Float64Array], ["Int32Array", globalThis.Int32Array], ["Uint32Array", globalThis.Uint32Array]];
    let constructions = 0;
    try {
        for (const [name, original] of constructors)
            (globalThis as Record<string, unknown>)[name] = new Proxy(original as Function,
            { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } });
        for (let iteration = 0; iteration < 10000; iteration += 1)
            assert.equal(intersectTriangleBvhRay(bvh, origin, direction, 1e-8, 0, output), true);
    }
    finally {
        for (const [name, original] of constructors)
            (globalThis as Record<string, unknown>)[name] = original;
    }
    assert.equal(constructions, 0);
    destroyTriangleBvh(bvh);
});
test("RAY-004/005 accept interleaved Uint16 geometry and select deterministic ties under culling", () => {
    const vertices = new Float32Array([9, 0, 0, 0, 9, 1, 0, 0, 9, 0, 1, 0, 9, 0, 0, 0, 9, 1, 0, 0, 9, 0, 1, 0]);
    const indices = new Uint16Array([0, 1, 2, 3, 4, 5]), bvh = createTriangleBvh(vertices, indices, 4, 1, 8);
    const origin = new Float32Array([.25, .25, 2]), direction = new Float32Array([0, 0, -2]), output = new Float64Array(5);
    assert.equal(intersectTriangleBvhRay(bvh, origin, direction, 1e-8, 0, output), true);
    assert.deepEqual(Array.from(output), [0, 1, .25, .25, 1]);
    assert.equal(intersectTriangleBvhRay(bvh, origin, direction, 1e-8, 1, output), true);
    assert.equal(intersectTriangleBvhRay(bvh, origin, direction, 1e-8, 2, output), false);
    destroyTriangleBvh(bvh);
});
test("RAY-004 accepts exactly 2000000 triangles within its persistent byte bound", () => {
    const vertices = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices = new Uint32Array(6000000);
    for (let offset = 0; offset < indices.length; offset += 3) {
        indices[offset] = 0;
        indices[offset + 1] = 1;
        indices[offset + 2] = 2;
    }
    const bvh = createTriangleBvh(vertices, indices, 3, 0, 32);
    assert.equal(bvh.triangleCount, 2000000);
    assert.ok(bvh.byteLength <= 2000000 * 20 + 176);
    assert.equal(validateTriangleBvh(bvh), true);
    destroyTriangleBvh(bvh);
    assert.throws(() => createTriangleBvh(vertices, new Uint32Array(6000003), 3, 0, 32), RangeError);
});
