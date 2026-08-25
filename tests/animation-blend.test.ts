import assert from "node:assert/strict";
import test from "node:test";
import { beginAnimationBlend, createAnimationBlendWorkspace, sampleAnimationBlend } from "../src/animation/blend.ts";
import { createAnimationPlayer, sampleAnimationPlayer } from "../src/animation/player.ts";
import type { LoadedGltfScene, SceneAnimation } from "../src/assets/glb-scene.ts";
import { createSceneGraph } from "../src/scene/scene-graph.ts";
const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function clip(name: string, x: number): SceneAnimation {
    return { name, duration: 1, samplers: [{ times: new Float32Array([0, 1]),
                values: new Float32Array([x,
                    0, 0, x, 0, 0]), components: 3, interpolation: "LINEAR" }], channels: [{ sampler: 0, node: 0, path: "translation" }] };
}
function scene(): LoadedGltfScene {
    return { meshes: [], nodes: [{ parent: -1, mesh: -1, skin: -1, localMatrix: identity(),
                translation: new Float32Array(3), rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) }], roots: new Uint32Array([0]),
        materials: [], images: [], primitiveCount: 0, skins: [], animations: [clip("Origin", 0), clip("Right", 10), clip("Left", -10)] };
}
test("ANI-010 through ANI-012 produce a reference half fade and completion", () => {
    const asset = scene(),
    graph = createSceneGraph(asset), current = createAnimationPlayer(asset, graph, 0), workspace = createAnimationBlendWorkspace(asset, graph);
    sampleAnimationPlayer(current, 0);
    beginAnimationBlend(workspace, current, 0, 1, 1);
    for (let step = 0; step < 5; step += 1)
        assert.equal(sampleAnimationBlend(workspace, .1), false);
    assert.ok(Math.abs(graph.localMatrices[12]! - 5) < 1e-6);
    let complete = false;
    for (let step = 0; step < 5; step += 1)
        complete = sampleAnimationBlend(workspace, .1);
    assert.equal(complete, true);
    assert.ok(Math.abs(graph.localMatrices[12]! - 10) < 1e-6);
});
test("ANI-011 interruption begins at the exact visible pose", () => {
    const asset = scene(),
    graph = createSceneGraph(asset), current = createAnimationPlayer(asset, graph, 0), workspace = createAnimationBlendWorkspace(asset, graph);
    sampleAnimationPlayer(current, 0);
    beginAnimationBlend(workspace, current, 0, 1, 1);
    for (let step = 0; step < 5; step += 1)
        sampleAnimationBlend(workspace, .1);
    const visible = graph.localMatrices[12]!;
    beginAnimationBlend(workspace, current, .5, 2, 1);
    sampleAnimationBlend(workspace, 0);
    assert.ok(Math.abs(graph.localMatrices[12]! - visible) < 1e-6);
    for (let step = 0; step < 5; step += 1)
        sampleAnimationBlend(workspace, .1);
    assert.ok(Math.abs(graph.localMatrices[12]! + 2.5) < 1e-6);
});
test("ANI-011 validates atomically and ANI-012 preserves partial masks", () => {
    const asset = scene(),
    graph = createSceneGraph(asset), current = createAnimationPlayer(asset, graph, 0), workspace = createAnimationBlendWorkspace(asset, graph);
    sampleAnimationPlayer(current, 0);
    assert.throws(() => beginAnimationBlend(workspace, current, 0, 9, 1), RangeError);
    assert.equal(workspace.active, false);
    const mask = new Float32Array([.25]);
    beginAnimationBlend(workspace, current, 0, 1, 0, mask);
    assert.equal(sampleAnimationBlend(workspace, 0), false);
    assert.ok(Math.abs(graph.localMatrices[12]! - 2.5) < 1e-6);
    assert.throws(() => sampleAnimationBlend(workspace, .10001), RangeError);
    assert.throws(() => createAnimationBlendWorkspace(asset, { ...graph, nodeCount: 2 }), RangeError);
});
test("ANI-012 performs 10,000 hot samples without typed-array construction", () => {
    const asset = scene(), graph = createSceneGraph(asset),
    current = createAnimationPlayer(asset, graph, 0), workspace = createAnimationBlendWorkspace(asset, graph), original = globalThis.Float32Array;
    sampleAnimationPlayer(current, 0);
    beginAnimationBlend(workspace, current, 0, 1, 10, new Float32Array([.5]));
    let allocations = 0;
    Object.defineProperty(globalThis, "Float32Array",
    { value: new Proxy(original, { construct(target, args) { allocations += 1; return Reflect.construct(target, args); } }), configurable: true });
    try {
        for (let sample = 0; sample < 10000; sample += 1)
            sampleAnimationBlend(workspace, 0);
    }
    finally {
        Object.defineProperty(globalThis, "Float32Array", { value: original, configurable: true });
    }
    assert.equal(allocations, 0);
});
test("ANI-012 normalizes antipodal rotations and blends negative non-uniform scale", () => {
    const source = scene(), target: SceneAnimation = { name: "Transform", duration:
    1, samplers: [{ times: new Float32Array([0, 1]), values: new Float32Array([0, 0, 0, -1, 0, 0, 0, -1]), components: 4, interpolation: "LINEAR" }, {
                times: new Float32Array([0, 1]), values: new Float32Array([-1, 2, .5, -1, 2, .5]), components: 3, interpolation: "LINEAR"
            }], channels: [{ sampler: 0,
                node: 0, path: "rotation" }, { sampler: 1, node: 0, path: "scale" }] }, asset = { ...source, animations: [source.animations[0]!, target] };
    const graph = createSceneGraph(asset), current = createAnimationPlayer(asset, graph, 0), workspace = createAnimationBlendWorkspace(asset, graph);
    sampleAnimationPlayer(current, 0);
    beginAnimationBlend(workspace, current, 0, 1, 1);
    for (let step = 0; step < 5; step += 1)
        sampleAnimationBlend(workspace, .1);
    const rotation = workspace.outputRotationViews[0]!, scale = workspace.outputScaleViews[0]!;
    assert.ok(Math.abs(Math.hypot(...rotation) - 1) < 1e-6);
    assert.ok(Math.abs(rotation[3]! - 1) < 1e-6);
    assert.ok(Math.abs(scale[0]!) < 1e-6);
    assert.ok(Math.abs(scale[1]! - 1.5) < 1e-6);
    assert.ok(Math.abs(scale[2]! - .75) < 1e-6);
    assert.deepEqual(Array.from(workspace.outputTranslations), [0, 0, 0]);
});
test("ANI-011 zero duration completes immediately and enforces maximum duration", () => {
    const asset = scene(),
    graph = createSceneGraph(asset), current = createAnimationPlayer(asset, graph, 0), workspace = createAnimationBlendWorkspace(asset, graph);
    sampleAnimationPlayer(current, 0);
    beginAnimationBlend(workspace, current, 0, 1, 0);
    assert.equal(sampleAnimationBlend(workspace, 0), true);
    assert.equal(graph.localMatrices[12], 10);
    assert.throws(() => beginAnimationBlend(workspace, current, 0, 1, 10.001), RangeError);
});
