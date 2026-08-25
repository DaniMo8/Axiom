import assert from "node:assert/strict";
import test from "node:test";
import { createTerrainLodSelector,
destroyTerrainLodSelector, readTerrainLodSnapshot, updateTerrainLodBlocks, writeActiveTerrainLodBlocks } from "../src/terrain/terrain-lod.ts";
const definition = Object.freeze({ capacity: 4, viewportScale: 1000, thresholdPixels: 1, hysteresisRatio: .1 });
test("AX-TER-012–016 select ordered blocks with a stable hysteresis band", () => {
    const selector = createTerrainLodSelector(definition), output = new Uint32Array(4);
    updateTerrainLodBlocks(selector, Object.freeze([Object.freeze({ block: 2, geometricError: 2, distance: 1000 }),
        Object.freeze({ block: 0, geometricError: 2, distance: 1000 }), Object.freeze({ block: 1, geometricError: 1.05, distance: 1000 })]));
    assert.equal(writeActiveTerrainLodBlocks(selector, output), 2);
    assert.deepEqual(Array.from(output.slice(0, 2)), [0, 2]);
    updateTerrainLodBlocks(selector, Object.freeze([Object.freeze({ block: 0, geometricError: .95, distance: 1000 }),
        Object.freeze({ block: 1, geometricError: 1.05, distance: 1000 })]));
    assert.equal(writeActiveTerrainLodBlocks(selector, output), 2);
    assert.deepEqual(readTerrainLodSnapshot(selector).activeBlocks, [0, 2]);
    destroyTerrainLodSelector(selector);
    destroyTerrainLodSelector(selector);
    assert.equal(selector.closed, true);
    assert.equal(selector.byteLength, 0);
});
test("AX-TER-013 failures preserve prior measurements and output validation is atomic", () => {
    const selector = createTerrainLodSelector(definition), output = new Uint32Array(4);
    updateTerrainLodBlocks(selector, Object.freeze([Object.freeze({ block: 3, geometricError: 4, distance: 1000 })]));
    writeActiveTerrainLodBlocks(selector, output);
    assert.throws(() => updateTerrainLodBlocks(selector, Object.freeze([Object.freeze({ block: 1, geometricError: 2, distance: 1000 }),
        Object.freeze({ block: 1, geometricError: 3, distance: 1000 })])), /duplicate/u);
    assert.throws(() => writeActiveTerrainLodBlocks(selector, new Uint32Array(3)), /small/u);
    assert.deepEqual(readTerrainLodSnapshot(selector).activeBlocks, [3]);
    destroyTerrainLodSelector(selector);
});
test("AX-TER-014 warm selection constructs no typed storage", () => {
    const selector = createTerrainLodSelector(Object.freeze({
        ...definition, capacity: 4096
    })), output = new Uint32Array(4096), original = globalThis.Uint32Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Uint32Array", { configurable: true, writable: true, value: new Proxy(original, { construct(target, args, newTarget) {
                constructions += 1;
                return Reflect.construct(target, args, newTarget);
            } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            writeActiveTerrainLodBlocks(selector, output);
    }
    finally {
        Object.defineProperty(globalThis, "Uint32Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyTerrainLodSelector(selector);
});
