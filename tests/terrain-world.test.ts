import assert from "node:assert/strict";
import test from "node:test";
import { allocateTerrainChunk, applyTerrainEdits, createTerrainWorld, destroyTerrainWorld,
readTerrainWorldSnapshot, releaseTerrainChunk, sampleTerrainHeight, writeTerrainChunkHeights } from "../src/terrain/terrain-world.ts";
const definition = (chunkCapacity = 4, editCapacity = 1024) => Object.freeze({ seed: 0xa71029, resolution: 33, spacing: 1, chunkCapacity, editCapacity });
test("AX-TER-001–008 own exact shared edges, corners, edits, and resident grids", () => {
    const world = createTerrainWorld(definition()),
    west = allocateTerrainChunk(world, 0, 0), east = allocateTerrainChunk(world, 1, 0), north = allocateTerrainChunk(world, 0, 1);
    for (let sample = 0; sample < 33; sample += 1) {
        assert.equal(sampleTerrainHeight(world, 0, 0, 32, sample), sampleTerrainHeight(world, 1, 0, 0, sample));
        assert.equal(sampleTerrainHeight(world, 0, 0, sample, 32), sampleTerrainHeight(world, 0, 1, sample, 0));
    }
    const before = sampleTerrainHeight(world, 0, 0, 32, 32), receipt = applyTerrainEdits(world, Object.freeze([
        Object.freeze({ globalX: 32, globalZ: 32, deltaMillimetres: 750 })
    ]));
    assert.equal(receipt.affectedChunkCount, 3);
    assert.equal(sampleTerrainHeight(world, 1, 0, 0, 32), before + .75);
    assert.equal(sampleTerrainHeight(world, 0, 1, 32, 0), before + .75);
    const output = new Int32Array(1089);
    assert.equal(writeTerrainChunkHeights(world, east, output), 1089);
    assert.equal(output[32 * 33], (before + .75) * 1000);
    releaseTerrainChunk(world, east);
    const replacement = allocateTerrainChunk(world, 1, 0);
    assert.equal(sampleTerrainHeight(world, 1, 0, 0, 32), before + .75);
    assert.throws(() => writeTerrainChunkHeights(world, east, output), /stale/u);
    releaseTerrainChunk(world, replacement);
    releaseTerrainChunk(world, west);
    releaseTerrainChunk(world, north);
    destroyTerrainWorld(world);
    destroyTerrainWorld(world);
    assert.equal(world.closed, true);
});
test("AX-TER-004 is failure atomic and edit-order invariant", () => {
    const left = createTerrainWorld(definition()), right = createTerrainWorld(definition()),
    edits = Object.freeze(Array.from({ length: 1000 }, (_, index) => Object.freeze({ globalX: index % 100, globalZ: Math.floor(index / 100),
        deltaMillimetres: index % 17 - 8 }))), reversed = Object.freeze([...edits].reverse());
    applyTerrainEdits(left, edits);
    applyTerrainEdits(right, reversed);
    assert.deepEqual(readTerrainWorldSnapshot(left).edits, readTerrainWorldSnapshot(right).edits);
    const before = readTerrainWorldSnapshot(left);
    assert.throws(() => applyTerrainEdits(left, Object.freeze([Object.freeze({ globalX: 1, globalZ: 1, deltaMillimetres: 1 }),
        Object.freeze({ globalX: 1, globalZ: 1, deltaMillimetres: 2 })])), /duplicate/u);
    assert.deepEqual(readTerrainWorldSnapshot(left), before);
    destroyTerrainWorld(left);
    destroyTerrainWorld(right);
});
test("AX-TER-005/006 warm sampling and publication construct no typed storage", () => {
    const world
    = createTerrainWorld(definition()), handle = allocateTerrainChunk(world, -1, -1), output = new Int32Array(1089), original = globalThis.Int32Array;
    let constructions = 0;
    Object.defineProperty(globalThis, "Int32Array", { configurable: true, writable: true, value: new Proxy(original, { construct(target, args, newTarget) {
                constructions += 1;
                return Reflect.construct(target, args, newTarget);
            } }) });
    try {
        for (let index = 0; index < 10000; index += 1) {
            sampleTerrainHeight(world, -1, -1, index % 33, (index * 7) % 33);
            writeTerrainChunkHeights(world, handle, output);
        }
    }
    finally {
        Object.defineProperty(globalThis, "Int32Array", { configurable: true, writable: true, value: original });
    }
    assert.equal(constructions, 0);
    destroyTerrainWorld(world);
});
test("AX-TER-001 enforces hostile coordinates and the 256 MiB ownership ceiling", () => {
    assert.throws(() => createTerrainWorld(Object.freeze({
        seed: 0, resolution: 257, spacing: 1, chunkCapacity: 4096, editCapacity: 1048576
    })), /256 MiB/u);
    const world = createTerrainWorld(definition(1, 1)), handle = allocateTerrainChunk(world, 1048575, -1048576);
    assert.ok(Number.isSafeInteger(handle));
    assert.throws(() => allocateTerrainChunk(world, 0, 0), /capacity/u);
    const before = new Int32Array([9]);
    assert.throws(() => writeTerrainChunkHeights(world, handle, before), /output/u);
    assert.deepEqual(before, new Int32Array([9]));
    assert.throws(() => applyTerrainEdits(world, Object.freeze([Object.freeze({ globalX: 0, globalZ: 0, deltaMillimetres: 1000001 })])), /invalid/u);
    destroyTerrainWorld(world);
    assert.throws(() => destroyTerrainWorld(Object.freeze({}) as never), TypeError);
});
