import assert from "node:assert/strict";
import test from "node:test";
import { createJointInfluenceBounds, updateJointInfluenceBound } from "../src/animation/bounds.ts";
import type { ScenePrimitive, SceneSkin } from "../src/assets/glb-scene.ts";
const identity = (): Float32Array => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function fixture(): {
    primitive: ScenePrimitive;
    skin: SceneSkin;
} {
    const vertices = new Float32Array([
        -1, -2, -3, 0, 0, 0, 0, 0,
        1, 2, 3, 0, 0, 0, 0, 0,
    ]);
    return {
        primitive: { vertices, indices: new Uint16Array([0, 1, 1]), material: -1, boundingCenter: new Float32Array(3), boundingRadius:
        4, skinAttributes: { joints: new Uint16Array([0, 1, 0, 0, 0, 1, 0, 0]), weights: new Float32Array([.5, .5, 0, 0, .25, .75, 0, 0]) } },
        skin: { joints: new Uint32Array([0, 1]), inverseBindMatrices: new Float32Array([...identity(), ...identity()]), skeleton: -1 },
    };
}
test("ANI-014 and ANI-015 conservatively contain canonical multi-influence skinning", () => {
    const { primitive, skin } = fixture(), bounds = createJointInfluenceBounds(primitive, skin), matrices = new Float32Array([...identity(), ...identity()]);
    matrices[16 + 12] = 4;
    const center = new Float32Array(3), radius = updateJointInfluenceBound(center, bounds, matrices);
    assert.deepEqual([...bounds.used], [1, 1]);
    for (let vertex = 0; vertex < 2; vertex += 1) {
        const o = vertex * 8, io = vertex * 4, x = primitive
            .vertices[o]!, y = primitive.vertices[o + 1]!, z = primitive.vertices[o + 2]!, skinnedX = x + 4 * primitive.skinAttributes!.weights[io + 1]!;
        assert.ok(Math.hypot(skinnedX - center[0]!, y - center[1]!, z - center[2]!) <= radius + 1e-6);
    }
});
test("ANI-015 handles translation and negative non-uniform scale", () => {
    const { primitive, skin } = fixture(), bounds = createJointInfluenceBounds(primitive, skin), matrices = new Float32Array([...identity(), ...identity()]);
    for (let joint = 0; joint < 2; joint += 1) {
        const o = joint * 16;
        matrices[o] = -2;
        matrices[o + 5] = 3;
        matrices[o + 10] = -.5;
        matrices[o + 12] = 7;
        matrices[o + 13] = -4;
        matrices[o + 14] = 2;
    }
    const center = new Float32Array(3), radius = updateJointInfluenceBound(center, bounds, matrices);
    assert.deepEqual([...center], [7, -4, 2]);
    assert.ok(radius >= Math.hypot(2, 6, 1.5));
});
test("ANI-014 rejects malformed influences and matrices", () => {
    const { primitive, skin } = fixture();
    const weights = primitive.skinAttributes!.weights.slice();
    weights[0] = -.1;
    assert.throws(() => createJointInfluenceBounds({ ...primitive, skinAttributes: { joints: primitive.skinAttributes!.joints, weights } }, skin), RangeError);
    const matrices = skin.inverseBindMatrices.slice();
    matrices[3] = 1;
    assert.throws(() => createJointInfluenceBounds(primitive, { ...skin, inverseBindMatrices: matrices }), RangeError);
});
test("ANI-015 validates atomically", () => {
    const { primitive, skin } = fixture(), bounds
    = createJointInfluenceBounds(primitive, skin), output = new Float32Array([9, 8, 7]), matrices = new Float32Array([...identity(), ...identity()]);
    matrices[0] = Number.NaN;
    assert.throws(() => updateJointInfluenceBound(output, bounds, matrices), RangeError);
    assert.deepEqual([...output], [9, 8, 7]);
    assert.throws(() => updateJointInfluenceBound(bounds.centers.subarray(0, 3), bounds, new Float32Array([...identity(), ...identity()])), RangeError);
});
