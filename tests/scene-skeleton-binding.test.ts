import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseGlb, parseGltfScene, type DecodedGltfScene } from "../src/assets/glb-scene.ts";
import { copySceneSkeletonNodeIndices, copySceneSkeletonSkinOrdinals, createSceneSkeletonBinding,
deriveSceneSkeletonSignatures, destroySceneSkeletonBinding, mapSceneSkeletonRebase } from "../src/assets/scene-skeleton-binding.ts";
const digest = async (bytes: Uint8Array): Promise<ArrayBuffer> => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
function matrix(tx = 0): Float32Array {
    const value = new Float32Array(16);
    value[0] = 1;
    value[5] = 1;
    value[10] = 1;
    value[15] = 1;
    value[12] = tx;
    return value;
}
function synthetic(parents: number[], joints: number[]): DecodedGltfScene {
    const nodes = parents.map((parent, index) => ({ parent, mesh: -1, skin: -1, localMatrix: matrix(index),
        translation: new Float32Array(3), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) }));
    return { nodes, skins: [{ joints: new Uint32Array(joints), inverseBindMatrices: new Float32Array(joints.length * 16), skeleton: -1 }],
        meshes: [], roots: new Uint32Array([0]), materials: [], images: [], primitiveCount: 0, animations: [], decodedImages: [] };
}
test("AST-021/022/023 stably reorder shuffled joints across intervening nodes", () => {
    const binding = createSceneSkeletonBinding(synthetic([-1, 0, 1, 0], [2, 0, 3]), 0);
    const ordinals = copySceneSkeletonSkinOrdinals(binding, new Uint16Array(3));
    const nodes = copySceneSkeletonNodeIndices(binding, new Uint32Array(3));
    assert.deepEqual(Array.from(ordinals), [1, 2, 0]);
    assert.deepEqual(Array.from(nodes), [0, 3, 2]);
    ordinals.fill(99);
    assert.deepEqual(Array.from(copySceneSkeletonSkinOrdinals(binding, new Uint16Array(3))), [1, 2, 0]);
    destroySceneSkeletonBinding(binding);
});
test("AST-021/025 bind and hash the real pool character skin", async () => {
    const source = await readFile("assets/workbench/axiom_pool_workbench.glb"), container = parseGlb(source.buffer
        .slice(source.byteOffset, source.byteOffset + source.byteLength) as ArrayBuffer), loaded = parseGltfScene(container.document, container.binary);
    const binding = createSceneSkeletonBinding({ ...loaded, decodedImages: [] }, 0);
    assert.equal(binding.jointCount, 65);
    const signatures = await deriveSceneSkeletonSignatures(binding, digest);
    assert.match(signatures.topologyHash, /^[0-9a-f]{64}$/u);
    assert.notEqual(signatures.topologyHash, signatures.restHash);
    destroySceneSkeletonBinding(binding);
});
test("AST-026 maps equivalent shuffled and parent-first scene bindings", () => {
    const shuffled = createSceneSkeletonBinding(synthetic([-1, 0, 1, 0], [2, 0, 3]), 0);
    const ordered = createSceneSkeletonBinding(synthetic([-1, 0, 1, 0], [0, 3, 2]), 0);
    const mapping = new Uint16Array(3), report = mapSceneSkeletonRebase(shuffled, ordered, mapping);
    assert.deepEqual(report, { status: "exact", restMismatchCount: 0 });
    assert.deepEqual(Array.from(mapping), [0, 1, 2]);
});
test("AST-021 rejects duplicate, missing, cyclic, and malformed joint owners", () => {
    assert.throws(() => createSceneSkeletonBinding(synthetic([-1], [0, 0]), 0), RangeError);
    assert.throws(() => createSceneSkeletonBinding(synthetic([-1], [1]), 0), RangeError);
    assert.throws(() => createSceneSkeletonBinding(synthetic([1, 0], [0, 1]), 0), RangeError);
    const malformed = synthetic([-1], [0]);
    (malformed.nodes[0] as {
        localMatrix: Float32Array;
    }).localMatrix = new Float32Array(15);
    assert.throws(() => createSceneSkeletonBinding(malformed, 0), RangeError);
});
test("AST-021 handles a maximum reversed 1024-joint chain iteratively", () => {
    const parents = new Array<number>(1024), joints = new Array<number>(1024);
    parents[0] = -1;
    for (let index = 1; index < 1024; index += 1)
        parents[index] = index - 1;
    for (let index = 0; index < 1024; index += 1)
        joints[index] = 1023 - index;
    const binding = createSceneSkeletonBinding(synthetic(parents, joints), 0);
    const nodes = copySceneSkeletonNodeIndices(binding, new Uint32Array(1024));
    assert.equal(nodes[0], 0);
    assert.equal(nodes[1023], 1023);
    destroySceneSkeletonBinding(binding);
});
test("AST-024 closes child ownership and rejects closed or foreign bindings", () => {
    const binding = createSceneSkeletonBinding(synthetic([-1], [0]), 0);
    destroySceneSkeletonBinding(binding);
    destroySceneSkeletonBinding(binding);
    assert.deepEqual([binding.closed, binding.jointCount], [true, 0]);
    assert.throws(() => copySceneSkeletonNodeIndices(binding, new Uint32Array(1)), TypeError);
    assert.throws(() => destroySceneSkeletonBinding(Object.freeze({}) as typeof binding), TypeError);
});
