import assert from "node:assert/strict";
import test from "node:test";
import { createTerrainChunkCollision, createTerrainChunkScene, destroyTerrainChunkScene } from "../src/terrain/terrain-scene.ts";
import { allocateTerrainChunk, applyTerrainEdits, createTerrainWorld, destroyTerrainWorld } from "../src/terrain/terrain-world.ts";
import { destroyStaticTriangleCollision, readStaticTriangleCollisionSnapshot } from "../src/physics/static-triangle-collision.ts";
const definition = Object.freeze({ seed: 11, resolution: 33, spacing: 2, chunkCapacity: 2, editCapacity: 64 });
test("AX-TER-009/010 build watertight independent chunk scenes", () => {
    const world = createTerrainWorld(definition), leftHandle = allocateTerrainChunk(world,
    0, 0), rightHandle = allocateTerrainChunk(world, 1, 0), left = createTerrainChunkScene(world, leftHandle), right = createTerrainChunkScene(world,
    rightHandle), leftVertices = left.scene!.meshes[0]!.primitives[0]!.vertices, rightVertices = right.scene!.meshes[0]!.primitives[0]!.vertices;
    assert.equal(left.sampleCount, 1089);
    assert.equal(left.triangleCount, 2048);
    for (let z = 0; z < 33; z += 1) {
        const a = (z * 33 + 32) * 8, b = (z * 33) * 8;
        assert.equal(leftVertices[a + 1], rightVertices[b + 1]);
        assert.deepEqual(Array.from(leftVertices.slice(a + 3, a + 6)), Array.from(rightVertices.slice(b + 3, b + 6)));
    }
    const prior = leftVertices[1];
    applyTerrainEdits(world, Object.freeze([Object.freeze({ globalX: 0, globalZ: 0, deltaMillimetres: 500 })]));
    assert.equal(leftVertices[1], prior);
    destroyTerrainChunkScene(left);
    destroyTerrainChunkScene(left);
    destroyTerrainChunkScene(right);
    assert.equal(left.closed, true);
    destroyTerrainWorld(world);
});
test("AX-TER-011 compiles exact independently owned terrain collision", () => {
    const world = createTerrainWorld(definition), handle
    = allocateTerrainChunk(world, 0, 0), before = createTerrainChunkCollision(world, handle), first = readStaticTriangleCollisionSnapshot(before);
    assert.equal(first.triangleCount, 2048);
    applyTerrainEdits(world, Object.freeze([Object.freeze({ globalX: 16, globalZ: 16, deltaMillimetres: 1000 })]));
    const after = createTerrainChunkCollision(world, handle), second = readStaticTriangleCollisionSnapshot(after);
    assert.notEqual(first.geometryHash, second.geometryHash);
    destroyStaticTriangleCollision(before);
    destroyStaticTriangleCollision(after);
    destroyTerrainWorld(world);
});
test("AX-TER-009 chooses Uint32 beyond the Uint16 vertex ceiling and stays bounded", () => {
    const world = createTerrainWorld(Object.freeze({
        seed: 1, resolution: 257, spacing: .5, chunkCapacity: 1, editCapacity: 1
    })), handle = allocateTerrainChunk(world, -1, 1), scene = createTerrainChunkScene(world, handle);
    assert.ok(scene.scene!.meshes[0]!.primitives[0]!.indices instanceof Uint32Array);
    assert.ok(scene.byteLength < 33554432);
    destroyTerrainChunkScene(scene);
    destroyTerrainWorld(world);
    assert.throws(() => destroyTerrainChunkScene(Object.freeze({}) as never), TypeError);
});
