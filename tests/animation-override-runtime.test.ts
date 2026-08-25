import assert from "node:assert/strict";
import test from "node:test";
import type { RigAnimationOverrideSnapshot } from "../src/assets/rig-animation-override.ts";
import type { LoadedGltfScene } from "../src/assets/gltf-types.ts";
import { createSceneGraph } from "../src/scene/scene-graph.ts";
import { createAnimationPlayer, sampleAnimationPlayer } from "../src/animation/player.ts";
import { beginAnimationBlend, createAnimationBlendWorkspace } from "../src/animation/blend.ts";
import { applyAnimationOverridePose, createAnimationOverrideProgram, destroyAnimationOverrideProgram, mapAnimationOverrideTime,
readAnimationOverrideRootMotionAxes, sampleAnimationBlendOverride, sampleAnimationPlayerOverride } from "../src/animation/override-runtime.ts";
const identity = (): Float32Array => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function scene(): LoadedGltfScene {
    const node = (parent: number) => ({ parent, mesh: -1, skin: -1, localMatrix: identity(), translation: new Float32Array(3),
        rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) });
    return { nodes: [node(-1), node(0)], roots: new Uint32Array([0]), meshes: [], materials: [], images: [], skins: [], primitiveCount: 0,
        animations: [{ name: "Move", duration: 2, samplers: [{ times: new Float32Array([0, 2]),
                        values: new Float32Array([0, 0, 0, 2, 0, 0]), components: 3, interpolation: "LINEAR" }],
                channels: [{ sampler: 0, node: 0, path: "translation" }] }] };
}
function snapshot(changes: Partial<RigAnimationOverrideSnapshot> = {}): RigAnimationOverrideSnapshot {
    return Object.freeze({ baseAssetId: "1".repeat(32), topologyHash: "2".repeat(64), restHash: "3".repeat(64), generation: 1,
        joints: Object.freeze([]), clips: Object.freeze([]), masks: Object.freeze([]), events: Object.freeze([]), ...changes });
}
test("ANI-023/026 preserve exact neutral source playback", () => {
    const asset = scene(), first = createAnimationPlayer(asset, createSceneGraph(asset), 0);
    const second = createAnimationPlayer(asset, createSceneGraph(asset), 0);
    sampleAnimationPlayer(first, .75);
    const program = createAnimationOverrideProgram(snapshot(), 0, 2, new Uint32Array([0]), 2);
    assert.equal(sampleAnimationPlayerOverride(second, program, .75), .75);
    assert.deepEqual(second.translations, first.translations);
    assert.equal(program.affectedNodeCount, 0);
    destroyAnimationOverrideProgram(program);
});
test("ANI-024 maps inherited, trimmed loop, and trimmed once clocks", () => {
    const inherited = createAnimationOverrideProgram(snapshot(), 0, 2, new Uint32Array([0]), 2);
    assert.equal(mapAnimationOverrideTime(inherited, 4.5), .5);
    const looped = createAnimationOverrideProgram(snapshot({ clips: Object.freeze([
            Object.freeze({ clip: 0, startSeconds: .5, endSeconds: 1.5, loop: true, rootMotionAxes: 5 })
        ]) }), 0, 2, new Uint32Array([0]), 2);
    assert.equal(mapAnimationOverrideTime(looped, 2.25), .75);
    assert.equal(readAnimationOverrideRootMotionAxes(looped), 5);
    const once = createAnimationOverrideProgram(snapshot({ clips: Object.freeze([
            Object.freeze({ clip: 0, startSeconds: .5, endSeconds: 1.5, loop: false, rootMotionAxes: 0 })
        ]) }), 0, 2, new Uint32Array([0]), 2);
    assert.equal(mapAnimationOverrideTime(once, 10), 1.5);
});
test("ANI-025 applies zero/partial masks and post-sample TRS corrections", () => {
    const asset = scene(), player = createAnimationPlayer(asset, createSceneGraph(asset), 0);
    sampleAnimationPlayer(player, 1);
    const program = createAnimationOverrideProgram(snapshot({ joints: Object.freeze([Object.freeze({ joint: 0, name: "Root",
                translation: Object.freeze([1, 2, 3]), rotation: Object.freeze([0, 0, Math.SQRT1_2, Math.SQRT1_2]),
                scale: Object
                    .freeze([-2, 3, 4]) })]), masks: Object.freeze([Object.freeze({ clip: 0, joint: 0, weight: 0 })]) }), 0, 2, new Uint32Array([0]), 2);
    applyAnimationOverridePose(program, player);
    assert.deepEqual(Array.from(player.translations.subarray(0, 3)), [1, 2, 3]);
    assert.ok(Math.abs(player.rotations[2]! - Math.SQRT1_2) < 1e-6);
    assert.deepEqual(Array.from(player.scales.subarray(0, 3)), [-2, 3, 4]);
    assert.deepEqual(Array.from(player.matrixViews[0]!.subarray(12, 15)), [1, 2, 3]);
});
test("ANI-025 corrects an unanimated joint without rewriting source tracks", () => {
    const asset = scene(), player = createAnimationPlayer(asset, createSceneGraph(asset), 0);
    const sourceValues = asset.animations[0]!.samplers[0]!.values.slice();
    const program = createAnimationOverrideProgram(snapshot({ joints: Object.freeze([Object.freeze({ joint: 0, name: "Child",
                translation: Object
                    .freeze([0, 4, 0]), rotation: Object.freeze([0, 0, 0, 1]), scale: Object.freeze([1, 1, 1]) })]) }), 0, 2, new Uint32Array([1]), 2);
    sampleAnimationPlayerOverride(player, program, 1);
    assert.equal(player.translations[4], 4);
    assert.deepEqual(asset.animations[0]!.samplers[0]!.values, sourceValues);
});
test("ANI-023 rejects duplicate mappings and records before publication", () => {
    assert.throws(() => createAnimationOverrideProgram(snapshot(), 0, 2, new Uint32Array([0, 0]), 2), RangeError);
    const duplicate = Object.freeze([Object.freeze({ clip: 0, joint: 0, weight: .5 }),
        Object.freeze({ clip: 0, joint: 0, weight: .25 })]);
    assert.throws(() => createAnimationOverrideProgram(snapshot({ masks: duplicate }), 0, 2, new Uint32Array([0]), 2), RangeError);
    assert.throws(() => createAnimationOverrideProgram(snapshot(), 0, 0, new Uint32Array([0]), 2), RangeError);
});
test("ANI-029 patches the target before blending and completes without stale pose", () => {
    const base = scene(), asset = { ...base, animations: [base.animations[0]!, { ...base.animations[0]!, name: "Target" }] };
    const graph = createSceneGraph(asset), player = createAnimationPlayer(asset, graph, 0);
    sampleAnimationPlayer(player, 0);
    const workspace = createAnimationBlendWorkspace(asset, graph);
    beginAnimationBlend(workspace, player, 0, 1, .2);
    const program = createAnimationOverrideProgram(snapshot({ joints: Object.freeze([Object.freeze({ joint: 0, name: "Root",
                translation: Object
                    .freeze([2, 0, 0]), rotation: Object.freeze([0, 0, 0, 1]), scale: Object.freeze([1, 1, 1]) })]) }), 1, 2, new Uint32Array([0]), 2);
    assert.equal(sampleAnimationBlendOverride(workspace, .1, program), false);
    assert.ok(workspace.outputTranslations[0]! > 1);
    assert.equal(sampleAnimationBlendOverride(workspace, .1, program), true);
    assert.ok(Math.abs(workspace.outputTranslations[0]! - 2.2) < 1e-6);
    assert.throws(() => sampleAnimationBlendOverride(workspace, .11, program), RangeError);
});
test("ANI-026 performs 10,000 warm samples without typed-array construction and ANI-028 closes", () => {
    const asset = scene(), player = createAnimationPlayer(asset, createSceneGraph(asset), 0);
    const program = createAnimationOverrideProgram(snapshot({ masks: Object.freeze([
            Object.freeze({ clip: 0, joint: 0, weight: .5 })
        ]) }), 0, 2, new Uint32Array([0]), 2);
    sampleAnimationPlayerOverride(player, program, 0);
    const Original = globalThis.Float32Array;
    let allocations = 0;
    Object.defineProperty(globalThis, "Float32Array", { value: new Proxy(Original, {
            construct(target, args) { allocations += 1; return Reflect.construct(target, args); }
        }), configurable: true });
    try {
        for (let index = 0; index < 10000; index += 1)
            sampleAnimationPlayerOverride(player, program, index / 60);
    }
    finally {
        Object.defineProperty(globalThis, "Float32Array", { value: Original, configurable: true });
    }
    assert.equal(allocations, 0);
    destroyAnimationOverrideProgram(program);
    destroyAnimationOverrideProgram(program);
    assert.deepEqual([program.closed, program.nodeCount, program.affectedNodeCount], [true, 0, 0]);
    assert.throws(() => mapAnimationOverrideTime(program, 0), TypeError);
    assert.throws(() => destroyAnimationOverrideProgram(Object.freeze({}) as typeof program), TypeError);
});
