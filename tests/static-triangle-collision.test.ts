import assert from "node:assert/strict";
import test from "node:test";
import { createHeightfieldTriangleCollision, createStaticTriangleCollision,
destroyStaticTriangleCollision, queryStaticTriangleSphere, readStaticTriangleCollisionSnapshot } from "../src/physics/static-triangle-collision.ts";
const squarePositions = new Float64Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]);
const squareIndices = new Uint32Array([0, 2, 3, 0, 3, 1]);
test("static collision owns input and handles face, edge, vertex, touch, and separation", () => {
    const owner = createStaticTriangleCollision(squarePositions, squareIndices), output = new Float64Array(8);
    squarePositions.fill(99);
    squareIndices.fill(0);
    assert.equal(queryStaticTriangleSphere(owner, 0, 0.25, 0, 0.5, output), 1);
    assert.ok(Math.abs(output[0]! + 0.25) < 1e-12);
    assert.deepEqual(Array.from(output.slice(1, 7)), [0, 1, 0, 0, 0, 0]);
    assert.equal(queryStaticTriangleSphere(owner, 1.3, 0, 0, 0.3, output), 1);
    assert.ok(Math.abs(output[0]!) < 1e-12);
    assert.equal(queryStaticTriangleSphere(owner, 1.2, 0, 1.2, Math.sqrt(0.08), output), 1);
    assert.equal(queryStaticTriangleSphere(owner, 0, 2, 0, 0.5, output), 0);
    destroyStaticTriangleCollision(owner);
});
test("static collision is invariant to triangle block order and winding", () => {
    const positions = new Float64Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]);
    const first = createStaticTriangleCollision(positions, new Uint32Array([0, 2, 3, 0, 3, 1]));
    const second = createStaticTriangleCollision(positions, new Uint32Array([1, 3, 0, 3, 2, 0]));
    assert.equal(readStaticTriangleCollisionSnapshot(first).geometryHash, readStaticTriangleCollisionSnapshot(second).geometryHash);
    const a = new Float64Array(8), b = new Float64Array(8);
    for (let i = 0; i < 1000; i += 1) {
        const x = ((i * 73) % 257) / 64 - 2, z = ((i * 151) % 263) / 64 - 2, y = ((i * 41) % 127) / 64;
        assert.equal(queryStaticTriangleSphere(first, x, y, z, 0.4, a), queryStaticTriangleSphere(second, x, y, z, 0.4, b));
        assert.deepEqual(Array.from(a), Array.from(b));
    }
    destroyStaticTriangleCollision(first);
    destroyStaticTriangleCollision(second);
});
test("flat heightfield has exact shared seams and deterministic alternating diagonals", () => {
    const owner = createHeightfieldTriangleCollision(17, 13, 0.5, 0.25, new Float64Array(17 * 13), "alternating");
    const snapshot = readStaticTriangleCollisionSnapshot(owner), output = new Float64Array(8);
    assert.equal(snapshot.vertexCount, 221);
    assert.equal(snapshot.triangleCount, 384);
    for (let z = 0; z <= 3; z += 0.125)
        for (let x = 0; x <= 8; x += 0.125) {
            assert.equal(queryStaticTriangleSphere(owner, x, 0.1, z, 0.1, output), 1);
            assert.ok(Math.abs(output[0]!) < 1e-10);
            assert.ok(Math.abs(output[4]! - x) < 1e-10 && Math.abs(output[5]!) < 1e-10 && Math.abs(output[6]! - z) < 1e-10);
        }
    destroyStaticTriangleCollision(owner);
});
test("static collision rejects malformed, degenerate, hostile, and oversized inputs completely", () => {
    assert.throws(() => createStaticTriangleCollision(new Float64Array([0, 0, 0]), new Uint32Array([0, 0, 0])), RangeError);
    assert.throws(() => createStaticTriangleCollision(new Float64Array([0, 0, 0, 1, 0, 0, 2, 0, 0]), new Uint32Array([0, 1, 2])), RangeError);
    assert.throws(() => createStaticTriangleCollision(new Float64Array([0, 0, 0, 1, 0, 0, 0, 0, 1]), new Uint32Array([0, 1, 3])), RangeError);
    assert.throws(() => createHeightfieldTriangleCollision(4096, 4096, 1, 1, new Float64Array(0), "alternating"), RangeError);
    assert.throws(() => createHeightfieldTriangleCollision(2, 2, 1, 1, new Float64Array([0, 0, 0, NaN]), "alternating"), RangeError);
});
test("static collision has authentic idempotent teardown and no typed hot construction", () => {
    const owner = createHeightfieldTriangleCollision(64, 64, 1, 1, new Float64Array(4096), "alternating");
    const Original = globalThis.Float64Array;
    let constructions = 0;
    globalThis.Float64Array = class extends Original {
        constructor(...args: ConstructorParameters<typeof Original>) { super(...args); constructions += 1; }
    } as typeof Float64Array;
    const output = new Float64Array(8);
    constructions = 0;
    try {
        for (let i = 0; i < 10000; i += 1)
            queryStaticTriangleSphere(owner, i % 63 + 0.5, 0.25, (i * 7) % 63 + 0.5, 0.5, output);
    }
    finally {
        globalThis.Float64Array = Original;
    }
    assert.equal(constructions, 0);
    const bytes = owner.byteLength;
    assert.ok(bytes > 0 && bytes < 256 * 1024 * 1024);
    destroyStaticTriangleCollision(owner);
    destroyStaticTriangleCollision(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.byteLength, 0);
    assert.equal(owner.nodeCount, 0);
    assert.throws(() => readStaticTriangleCollisionSnapshot(owner), TypeError);
    assert.throws(() => destroyStaticTriangleCollision(Object.freeze({}) as never), TypeError);
});
