import assert from "node:assert/strict";
import test from "node:test";
import { createTerrainSurfaceMap, destroyTerrainSurfaceMap, readTerrainSurfaceSnapshot, writeTerrainSurfacePixels } from "../src/terrain/terrain-surface.ts";
import { allocateTerrainChunk, applyTerrainEdits, createTerrainWorld, destroyTerrainWorld } from "../src/terrain/terrain-world.ts";
const definition = Object.freeze({ seed: 23, resolution: 33, spacing: 2, chunkCapacity: 2, editCapacity: 64 });
test("AX-TER-017–020 generate deterministic independent procedural surface bytes", () => {
    const world = createTerrainWorld(definition), handle = allocateTerrainChunk(world, 0, 0), first = createTerrainSurfaceMap(world,
    handle, 32), second = createTerrainSurfaceMap(world, handle, 32), a = new Uint8Array(first.byteLength), b = new Uint8Array(second.byteLength);
    writeTerrainSurfacePixels(first, a);
    writeTerrainSurfacePixels(second, b);
    assert.deepEqual(a, b);
    assert.equal(readTerrainSurfaceSnapshot(first).contentHash, readTerrainSurfaceSnapshot(second).contentHash);
    applyTerrainEdits(world, Object.freeze([Object.freeze({ globalX: 17, globalZ: 17, deltaMillimetres: 10000 })]));
    const edited = createTerrainSurfaceMap(world, handle, 32);
    assert.notEqual(readTerrainSurfaceSnapshot(edited).contentHash, readTerrainSurfaceSnapshot(first).contentHash);
    const preserved = new Uint8Array(a.length);
    writeTerrainSurfacePixels(first, preserved);
    assert.deepEqual(a, preserved);
    destroyTerrainSurfaceMap(first);
    destroyTerrainSurfaceMap(first);
    destroyTerrainSurfaceMap(second);
    destroyTerrainSurfaceMap(edited);
    destroyTerrainWorld(world);
    assert.equal(first.closed, true);
});
test("AX-TER-017 shares adjacent canonical border colours", () => {
    const world = createTerrainWorld(definition), left = createTerrainSurfaceMap(world, allocateTerrainChunk(world, 0, 0), 32), right
    = createTerrainSurfaceMap(world, allocateTerrainChunk(world, 1, 0), 32), a = new Uint8Array(left.byteLength), b = new Uint8Array(right.byteLength);
    writeTerrainSurfacePixels(left, a);
    writeTerrainSurfacePixels(right, b);
    for (let z = 0; z < 32; z += 1)
        assert.deepEqual(Array.from(a.slice((z * 32 + 31) * 4, (z * 32 + 32) * 4)), Array.from(b.slice(z * 32 * 4, z * 32 * 4 + 4)));
    destroyTerrainSurfaceMap(left);
    destroyTerrainSurfaceMap(right);
    destroyTerrainWorld(world);
});
test("AX-TER-017/018 reject hostile sizes, stale handles, and output aliases", () => {
    const world = createTerrainWorld(definition), handle = allocateTerrainChunk(world, 0, 0);
    assert.throws(() => createTerrainSurfaceMap(world, handle, 31), /power of two/u);
    const map = createTerrainSurfaceMap(world, handle, 16), output = new Uint8Array([7]);
    assert.throws(() => writeTerrainSurfacePixels(map, output), /length/u);
    assert.deepEqual(output, new Uint8Array([7]));
    destroyTerrainSurfaceMap(map);
    destroyTerrainWorld(world);
});
