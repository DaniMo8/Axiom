import assert from "node:assert/strict";
import test from "node:test";
import { allocateEnvironmentTile, applyEnvironmentCommands, createEnvironmentAtlas,
destroyEnvironmentAtlas, readEnvironmentAtlasSnapshot, releaseEnvironmentTile, writeEnvironmentSample } from "../src/environment/environment-atlas.ts";
const command = (handle: number, x = 0, z = 0) => Object.freeze({ handle, x, z, windX: 4, windZ: -2, wetness: .25, heat: 100, disturbance: .5 });
test("AX-ENV-001–007 own transactional five-channel sparse tiles", () => {
    const atlas = createEnvironmentAtlas(2), left = allocateEnvironmentTile(atlas, 0, 0), right = allocateEnvironmentTile(atlas,
    1, 0), receipt = applyEnvironmentCommands(atlas, Object.freeze([command(right, 15, 15), command(left)])), output = new Float32Array(5);
    assert.equal(receipt.commandCount, 2);
    assert.equal(writeEnvironmentSample(atlas, left, 0, 0, output), 5);
    assert.deepEqual(output, new Float32Array([4, -2, .25, 100, .5]));
    assert.deepEqual(readEnvironmentAtlasSnapshot(atlas).tiles.map(value => value.tileX), [0, 1]);
    releaseEnvironmentTile(atlas, left);
    assert.throws(() => writeEnvironmentSample(atlas, left, 0, 0, output), /invalid|stale/u);
    destroyEnvironmentAtlas(atlas);
    destroyEnvironmentAtlas(atlas);
    assert.equal(atlas.closed, true);
});
test("AX-ENV-004 is failure atomic and clamps physical channel ranges", () => {
    const atlas = createEnvironmentAtlas(1), handle = allocateEnvironmentTile(atlas, 0, 0), output = new Float32Array(5);
    applyEnvironmentCommands(atlas, Object.freeze([Object.freeze({ ...command(handle), windX: 1000, wetness: 1000, heat: 1000 })]));
    writeEnvironmentSample(atlas, handle, 0, 0, output);
    assert.deepEqual(output, new Float32Array([100, -2, 1, 1000, .5]));
    const before = output.slice();
    assert.throws(() => applyEnvironmentCommands(atlas, Object.freeze([command(handle, 1, 1), command(handle, 1, 1)])), /duplicate/u);
    writeEnvironmentSample(atlas, handle, 0, 0, output);
    assert.deepEqual(output, before);
    destroyEnvironmentAtlas(atlas);
});
test("AX-ENV-005 warm sampling constructs no typed storage", () => {
    const atlas = createEnvironmentAtlas(1),
    handle = allocateEnvironmentTile(atlas, -1048576, 1048575), output = new Float32Array(5), original = globalThis.Float32Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Float32Array", {
        configurable: true, writable: true, value: new Proxy(original, { construct(target, args, newTarget) {
                constructions += 1;
                return Reflect.construct(target, args, newTarget);
            } })
    });
    try {
        for (let index = 0; index < 10000; index += 1)
            writeEnvironmentSample(atlas, handle, index % 16, (index >>> 4) % 16, output);
    }
    finally {
        Object.defineProperty(globalThis, "Float32Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyEnvironmentAtlas(atlas);
});
test("AX-ENV-001–007 reject capacity, duplicates, stale and foreign ownership", () => {
    assert.throws(() => createEnvironmentAtlas(129), /capacity/u);
    const atlas = createEnvironmentAtlas(1), handle = allocateEnvironmentTile(atlas, 0, 0);
    assert.throws(() => allocateEnvironmentTile(atlas, 0, 0), /duplicate/u);
    releaseEnvironmentTile(atlas, handle);
    assert.throws(() => releaseEnvironmentTile(atlas, handle), /stale/u);
    destroyEnvironmentAtlas(atlas);
    assert.throws(() => destroyEnvironmentAtlas(Object.freeze({}) as never), TypeError);
});
