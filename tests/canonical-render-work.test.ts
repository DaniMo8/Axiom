import assert from "node:assert/strict";
import test from "node:test";
import { buildCanonicalRenderWorkQueue, createCanonicalRenderWorkQueue,
destroyCanonicalRenderWorkQueue, readCanonicalRenderWorkMetrics, validateCanonicalRenderWorkQueue } from "../src/render/canonical-render-work.ts";
test("REN-007/008 publish exact stable canonical render-work order", () => {
    const queue = createCanonicalRenderWorkQueue(6), pass = new Uint32Array([1, 0, 0, 0, 0, 0]);
    const program = new Uint32Array([0, 1, 0, 0, 0, 0]), material = new Uint32Array([0, 0, 1, 0, 0, 0]);
    const primitive = new Uint32Array([0, 0, 0, 2, 1, 1]), entity = new Uint32Array([0, 0, 0, 0, 2, 1]);
    assert.equal(buildCanonicalRenderWorkQueue(queue, 6, pass, program, material, primitive, entity), 6);
    assert.deepEqual(Array.from(queue.indices), [5, 4, 3, 2, 1, 0]);
    assert.equal(validateCanonicalRenderWorkQueue(queue, pass, program, material, primitive, entity), true);
    assert.equal(readCanonicalRenderWorkMetrics(queue).generation, 1);
    destroyCanonicalRenderWorkQueue(queue);
    destroyCanonicalRenderWorkQueue(queue);
    assert.equal(queue.closed, true);
});
test("REN-008 validates atomically and supports empty publication", () => {
    const queue = createCanonicalRenderWorkQueue(2), valid = new Uint32Array([0, 1]);
    buildCanonicalRenderWorkQueue(queue, 2, valid, valid, valid, valid, valid);
    const former = Array.from(queue.indices);
    assert.throws(() => buildCanonicalRenderWorkQueue(queue, 2, new Uint32Array([4, 0]), valid, valid, valid, valid), RangeError);
    assert.deepEqual(Array.from(queue.indices), former);
    assert.equal(queue.count, 2);
    assert.throws(() => buildCanonicalRenderWorkQueue(queue, 2, queue.indices, valid, valid, valid, valid), RangeError);
    assert.equal(buildCanonicalRenderWorkQueue(queue, 0, valid, valid, valid, valid, valid), 0);
    assert.equal(queue.count, 0);
    destroyCanonicalRenderWorkQueue(queue);
    assert.throws(() => readCanonicalRenderWorkMetrics(queue), TypeError);
});
test("REN-008 matches comparison sorting at 100,000 items without typed-array construction", () => {
    const count = 100000, queue = createCanonicalRenderWorkQueue(count), pass = new Uint32Array(count), program = new Uint32Array(count);
    const material = new Uint32Array(count), primitive = new Uint32Array(count), entity = new Uint32Array(count);
    let seed = 123;
    for (let item = 0; item < count; item += 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        pass[item] = seed & 3;
        program[item] = seed >>> 2 & 31;
        material[item] = seed >>> 7 & 1023;
        primitive[item] = seed >>> 17 & 4095;
        entity[item] = item % 100000;
    }
    const expected = Array.from({ length: count }, (_, item) => item);
    expected.sort((left, right) => pass[left]! - pass[right]!
        || program[left]! - program[right]! || material[left]! - material[right]! || primitive[left]! - primitive[right]!
        || entity[left]! - entity[right]! || left - right);
    const original = globalThis.Uint32Array;
    let constructions = 0;
    (globalThis as unknown as {
        Uint32Array: Uint32ArrayConstructor;
    }).Uint32Array = new Proxy(original,
    { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } });
    try {
        buildCanonicalRenderWorkQueue(queue, count, pass, program, material, primitive, entity);
    }
    finally {
        (globalThis as unknown as {
            Uint32Array: Uint32ArrayConstructor;
        }).Uint32Array = original;
    }
    assert.equal(constructions, 0);
    assert.deepEqual(Array.from(queue.indices), expected);
    assert.equal(validateCanonicalRenderWorkQueue(queue, pass, program, material, primitive, entity), true);
    destroyCanonicalRenderWorkQueue(queue);
});
test("REN-008 performs 10,000 warm small builds without typed-array construction", () => {
    const queue = createCanonicalRenderWorkQueue(8), key = new Uint32Array(8);
    for (let item = 0; item < 8; item += 1)
        key[item] = 7 - item;
    const zero = new Uint32Array(8), original = globalThis.Uint32Array;
    let constructions = 0;
    (globalThis as unknown as {
        Uint32Array: Uint32ArrayConstructor;
    }).Uint32Array = new Proxy(original,
    { construct(target, argumentsList, newTarget) { constructions += 1; return Reflect.construct(target, argumentsList, newTarget); } });
    try {
        for (let iteration = 0; iteration < 10000; iteration += 1)
            buildCanonicalRenderWorkQueue(queue, 8, zero, zero, zero, zero, key);
    }
    finally {
        (globalThis as unknown as {
            Uint32Array: Uint32ArrayConstructor;
        }).Uint32Array = original;
    }
    assert.equal(constructions, 0);
    assert.equal(queue.generation, 10000);
    destroyCanonicalRenderWorkQueue(queue);
});
