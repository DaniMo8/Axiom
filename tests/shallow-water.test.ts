import assert from "node:assert/strict";
import test from "node:test";
import { addShallowWater, createShallowWaterTile,
destroyShallowWaterTile, readShallowWaterSnapshot, stepShallowWater, writeShallowWaterDepths } from "../src/environment/shallow-water.ts";
test("AX-WAT-001–006 conserve closed-tile mass and spread sources", () => {
    const tile = createShallowWaterTile(1, 10), output = new Float64Array(256);
    addShallowWater(tile, 8, 8, 4);
    for (let step = 0; step < 600; step += 1)
        stepShallowWater(tile, 1 / 60);
    writeShallowWaterDepths(tile, output);
    const snapshot = readShallowWaterSnapshot(tile);
    assert.ok(Math.abs(snapshot.totalDepth - 4) < 1e-12);
    assert.ok(output[8 * 16 + 7]! > 0);
    assert.equal(snapshot.sourceDepth, 4);
    destroyShallowWaterTile(tile);
    destroyShallowWaterTile(tile);
    assert.equal(tile.closed, true);
});
test("AX-WAT-002–004 reject atomically and publish without warm construction", () => {
    const tile = createShallowWaterTile(1, 1), output = new Float64Array(256);
    addShallowWater(tile, 0, 0, 1);
    const before = readShallowWaterSnapshot(tile);
    assert.throws(() => addShallowWater(tile, 0, 0, .1), /source/u);
    assert.deepEqual(readShallowWaterSnapshot(tile), before);
    assert.throws(() => stepShallowWater(tile, 1), /delta/u);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true, value: new Proxy(original, { construct(target, args, newTarget) {
                constructions += 1;
                return Reflect.construct(target, args, newTarget);
            } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            writeShallowWaterDepths(tile, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
            value: original });
    }
    assert.equal(constructions, 0);
    destroyShallowWaterTile(tile);
});
test("AX-WAT-001/006 reject hostile and foreign owners", () => {
    assert.throws(() => createShallowWaterTile(0, 1), /definition/u);
    assert.throws(() => destroyShallowWaterTile(Object.freeze({}) as never), TypeError);
});
