import assert from "node:assert/strict";
import test from "node:test";
import { analyzeSceneRig, repairRigSkinWeights } from "../src/assets/rig-validation.ts";
const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const node = (parent: number, mesh = -1, skin = -1) => ({ parent, mesh, skin, localMatrix: identity(),
    translation: new Float32Array(3), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) });
const skin = (joints: number[]) => ({ joints: new Uint32Array(joints),
    inverseBindMatrices: new Float32Array(joints.flatMap(() => [...identity()])), skeleton: -1 });
const primitive = (weights: number[], joints = weights.map(() => 0)) => ({ skinAttributes: {
        joints: new Uint16Array(joints), weights: new Float32Array(weights)
    } });
const scene = (nodes: unknown[], skins: unknown[], meshes: unknown[]) => ({ nodes, skins, meshes }) as never;
test("AX-ADB-068 reports bounded selected-rig weights without scanning another skin", () => {
    const selected = primitive([.5, .5, 0, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 1, 0, 0]);
    const unrelated = primitive([2, 0, 0, 0]);
    const value = scene([node(-1, 0, 0), node(0), node(-1, 1, 1)], [skin([0, 1]), skin([2])], [{ primitives: [selected] }, { primitives: [unrelated] }]);
    assert.deepEqual(analyzeSceneRig(value, 0), Object.freeze({ jointCount: 2, rootJointCount: 1,
        weightedVertexCount: 1, zeroWeightVertexCount: 1, nonNormalizedVertexCount: 0, maximumInfluences: 2, valid: false }));
    selected.skinAttributes.weights[4] = .25;
    selected.skinAttributes.weights[5] = .25;
    assert.equal(analyzeSceneRig(value, 0).nonNormalizedVertexCount, 1);
});
test("AX-ADB-068 deduplicates shared meshes, permits multiple roots, and follows non-joint ancestors", () => {
    const value = scene([node(-1), node(0, 0, 0), node(-1), node(2, 0, 0)], [skin([1, 3])], [{ primitives: [primitive([1, 0, 0, 0])] }]);
    assert.deepEqual(analyzeSceneRig(value, 0), Object.freeze({ jointCount: 2, rootJointCount: 2,
        weightedVertexCount: 1, zeroWeightVertexCount: 0, nonNormalizedVertexCount: 0, maximumInfluences: 1, valid: true }));
});
test("AX-ADB-068 rejects cycles, invalid matrices, brands, ordinals, and influence ranges", () => {
    assert.throws(() => analyzeSceneRig(scene([node(1, 0, 0), node(0)], [skin([0, 1])], [{ primitives: [primitive([1, 0, 0, 0])] }]), 0), /cycle/u);
    const badMatrix = node(-1, 0, 0);
    badMatrix.localMatrix[15] = 2;
    assert.throws(() => analyzeSceneRig(scene([badMatrix], [skin([0])], [{ primitives: [] }]), 0), /rest transform/u);
    assert.throws(() => analyzeSceneRig(scene([node(-1, 0, 0)], [{ ...skin([0]), joints: new Uint16Array([0]) }], [{ primitives: [] }]), 0), TypeError);
    assert.throws(() => analyzeSceneRig(scene([node(-1)], [skin([0, 0])], []), 0), /hierarchy/u);
    assert.throws(() => analyzeSceneRig(scene([node(-1)], [{ ...skin([0]), inverseBindMatrices: new Float32Array(15) }], []), 0), /inverse bind/u);
    assert.throws(() => analyzeSceneRig(scene([node(-1, 0, 0)], [skin([0])], [{ primitives: [primitive([1, 0, 0, 0], [1, 0, 0, 0])] }]), 0), /influence/u);
    assert.equal(analyzeSceneRig(scene([node(-1, 0, 0)], [skin([0])], [{ primitives: [primitive([1.25, 0, 0, 0])] }]), 0).nonNormalizedVertexCount, 1);
});
test("AX-ADB-068 rejects sparse and accessor-owned input without invoking accessors", () => {
    let calls = 0;
    const hostile = {} as Record<string, unknown>;
    Object.defineProperty(hostile, "skins", { get: () => { calls += 1; return []; } });
    Object.defineProperties(hostile, { nodes: { value: [node(-1)] }, meshes: { value: [] } });
    assert.throws(() => analyzeSceneRig(hostile as never, 0), TypeError);
    assert.equal(calls, 0);
    const sparse = new Array(2);
    sparse[0] = node(-1);
    assert.throws(() => analyzeSceneRig(scene(sparse, [skin([0])], []), 0), /dense/u);
    const throwing = new Proxy([], { ownKeys: () => { throw new Error("host code"); } });
    assert.throws(() => analyzeSceneRig(scene(throwing, [skin([0])], []), 0), TypeError);
    const ancestorCycle = scene([node(1), node(0), node(0, 0, 0)], [skin([2])], [{ primitives: [] }]);
    assert.throws(() => analyzeSceneRig(ancestorCycle, 0), /cycle/u);
});
test("AX-ADB-068 applies exact zero and normalization thresholds", () => {
    const exactZero = Math.fround(1e-6),
    normalizedHalf = Math.fround(.500049), beyondHalf = Math.fround(.5001), value = scene([node(-1, 0, 0)], [skin([0])], [{ primitives: [primitive([
                    exactZero, 0, 0, 0, normalizedHalf, normalizedHalf, 0, 0, beyondHalf, beyondHalf, 0, 0
                ])] }]);
    const report = analyzeSceneRig(value, 0);
    assert.equal(report.zeroWeightVertexCount, 1);
    assert.equal(report.weightedVertexCount, 2);
    assert.equal(report.nonNormalizedVertexCount, 1);
});
test("AX-ADB-068 rejects each outer and joint capacity before traversal", () => {
    const oneNode = node(-1), oneSkin = skin([0]), oneMesh = { primitives: [] };
    assert.throws(() => analyzeSceneRig(scene(Array(65536).fill(oneNode), [oneSkin], []), 0), /capacity/u);
    assert.throws(() => analyzeSceneRig(scene([oneNode], Array(257).fill(oneSkin), []), 0), /capacity/u);
    assert.throws(() => analyzeSceneRig(scene([oneNode], [oneSkin], Array(65536).fill(oneMesh)), 0), /capacity/u);
    assert.throws(() => analyzeSceneRig(scene([oneNode], [{ ...oneSkin, joints: new Uint32Array(65536) }], []), 0), /capacity/u);
});
test("AX-ADB-069 repairs into independent deterministic Float32 owners", () => {
    const joints = new Uint16Array([1, 0, 0, 0, 1, 0, 0, 0]);
    const weights = new Float32Array([.25, .25, 0, 0, 0, 0, 0, 0]);
    const result = repairRigSkinWeights({ joints, weights }, 2);
    assert.equal(result.repairedVertexCount, 2);
    assert.deepEqual(Array.from(result.attributes.weights), [.5, .5, 0, 0, 1, 0, 0, 0]);
    assert.notEqual(result.attributes.weights, weights);
    result.attributes.weights[0] = .75;
    assert.deepEqual(Array.from(weights), [.25, .25, 0, 0, 0, 0, 0, 0]);
    joints[0] = 2;
    assert.throws(() => repairRigSkinWeights({ joints, weights }, 2), /influence/u);
});
test("AX-ADB-069 preserves normalized bytes and rejects hostile or excessive inputs", () => {
    const weights = new Float32Array([1, -0, 0, 0]), joints = new Uint16Array(4), result = repairRigSkinWeights({ joints, weights }, 1);
    assert.equal(result.repairedVertexCount, 0);
    assert.equal(Object.is(result.attributes.weights[1], -0), false);
    let calls = 0;
    const hostile = { weights } as Record<string, unknown>;
    Object.defineProperty(hostile, "joints", { get: () => { calls += 1; return joints; } });
    assert.throws(() => repairRigSkinWeights(hostile as never, 1), TypeError);
    assert.equal(calls, 0);
    assert.throws(() => repairRigSkinWeights({ joints, weights }, 65536), /input/u);
    assert.throws(() => repairRigSkinWeights({ joints, weights: new Float32Array([Infinity, 0, 0, 0]) }, 1), /influence/u);
    class ForeignJoints extends Uint16Array {
    }
    assert.throws(() => repairRigSkinWeights({ joints: new ForeignJoints(4), weights }, 1), TypeError);
    assert.throws(() => repairRigSkinWeights({ joints: new Uint16Array(4194304),
        weights: new Float32Array(4194304) }, 1), /capacity/u);
    if (typeof SharedArrayBuffer === "function")
        assert.throws(() => repairRigSkinWeights({
            joints: new Uint16Array(new SharedArrayBuffer(8)), weights: new Float32Array(4)
        }, 1), TypeError);
    const detached = new Uint16Array(4);
    structuredClone(detached.buffer, { transfer: [detached.buffer] });
    assert.throws(() => repairRigSkinWeights({ joints: detached, weights }, 1), TypeError);
});
test("AX-ADB-069 uses the greatest lane and stable lowest-lane tie for Float32 residual", () => {
    const result = repairRigSkinWeights({ joints: new Uint16Array(4), weights: new Float32Array([.2, .2, .2, .2]) }, 1);
    assert.equal(result.repairedVertexCount, 1);
    assert.equal(result.attributes.weights[0], Math.fround(1 - result.attributes.weights[1]!
        - result.attributes.weights[2]! - result.attributes.weights[3]!));
    assert.ok(Math.abs(Array.from(result.attributes.weights).reduce((sum, value) => sum + value, 0) - 1) <= 1e-6);
    assert.deepEqual(Array.from(repairRigSkinWeights({ joints: new Uint16Array(4),
        weights: new Float32Array([1.25, 0, 0, 0]) }, 1).attributes.weights), [1, 0, 0, 0]);
});
test("AX-ADB-068 resolves a large joint chain in linear editor time", () => {
    const count = 20000, nodes
    = Array.from({ length: count }, (_, index) => node(index - 1)), joints = new Uint32Array(count), inverseBindMatrices = new Float32Array(count * 16);
    for (let index = 0; index < count; index += 1) {
        joints[index] = index;
        inverseBindMatrices.set(identity(), index * 16);
    }
    const started = performance.now(), report = analyzeSceneRig(scene(nodes, [{ joints, inverseBindMatrices, skeleton: -1 }], []), 0);
    assert.equal(report.rootJointCount, 1);
    assert.ok(performance.now() - started < 5000);
});
