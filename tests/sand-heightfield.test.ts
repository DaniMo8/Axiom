import assert from "node:assert/strict";
import test from "node:test";
import { addSandHeight, createSandHeightfield,
destroySandHeightfield, readSandHeightfieldSnapshot, relaxSandHeightfield, writeSandHeights } from "../src/environment/sand-heightfield.ts";
test("AX-SND-001–006 conserve mass and relax a central pile", () => {
    const sand = createSandHeightfield(1, 30, 100), output = new Float64Array(256);
    addSandHeight(sand, 8, 8, 50);
    relaxSandHeightfield(sand, 256);
    writeSandHeights(sand, output);
    const snapshot = readSandHeightfieldSnapshot(sand);
    assert.ok(Math.abs(snapshot.totalHeight - 50) < 1e-10);
    assert.ok(output[8 * 16 + 7]! > 0);
    assert.equal(snapshot.sourceHeight, 50);
    destroySandHeightfield(sand);
    destroySandHeightfield(sand);
    assert.equal(sand.closed, true);
});
test("AX-SND-002–004 reject atomically and copy without warm construction", () => {
    const sand = createSandHeightfield(1, 30, 1), output = new Float64Array(256);
    addSandHeight(sand, 0, 0, 1);
    const before = readSandHeightfieldSnapshot(sand);
    assert.throws(() => addSandHeight(sand, 0, 0, .1), /source/u);
    assert.deepEqual(readSandHeightfieldSnapshot(sand), before);
    assert.throws(() => relaxSandHeightfield(sand, 0), /iteration/u);
    const original = globalThis.Float64Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float64Array", { configurable: true, writable: true,
        value: new Proxy(original, { construct(target, args, newTarget) { constructions += 1; return Reflect.construct(target, args, newTarget); } }) });
    try {
        for (let index = 0; index < 10000; index += 1)
            writeSandHeights(sand, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float64Array", {
            configurable: true, writable: true, value: original
        });
    }
    assert.equal(constructions, 0);
    destroySandHeightfield(sand);
});
test("AX-SND-001/006 reject hostile and foreign owners", () => {
    assert.throws(() => createSandHeightfield(1, 90, 1), /definition/u);
    assert.throws(() => destroySandHeightfield(Object.freeze({}) as never), TypeError);
});
