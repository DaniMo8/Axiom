import assert from "node:assert/strict";
import test from "node:test";
import type { RigAnimationOverrideSnapshot } from "../src/assets/rig-animation-override.ts";
import type { LoadedGltfScene } from "../src/assets/gltf-types.ts";
import { beginAnimationBlend, createAnimationBlendWorkspace } from "../src/animation/blend.ts";
import { createAnimationPlayer, sampleAnimationPlayer } from "../src/animation/player.ts";
import { createSceneGraph } from "../src/scene/scene-graph.ts";
import type { SceneEngine } from "../src/app/scene-runtime.ts";
import { beginSceneAnimationOverrideTransition, commitSceneAnimationOverrideTransition,
configureSceneAnimationOverride, destroySceneAnimationOverride, readSceneAnimationOverrideRootMotionAxes, readSceneAnimationOverrideRootNode,
sampleSceneAnimationOverride, sampleSceneAnimationOverrideTransition, selectSceneAnimationOverrideClip } from "../src/app/scene-animation-override.ts";
const identity = (): Float32Array => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function asset(): LoadedGltfScene {
    const node = { parent: -1, mesh: -1, skin: -1, localMatrix: identity(), translation: new Float32Array(3),
        rotation: new Float32Array([0, 0, 0, 1]), scale: new Float32Array([1, 1, 1]) };
    const clip = (name: string, distance: number) => ({ name, duration: 1, samplers: [{ times: new Float32Array([0, 1]),
                values: new Float32Array([0, 0, 0, distance, 0, 0]), components: 3 as const, interpolation: "LINEAR" as const }],
        channels: [{ sampler: 0, node: 0, path: "translation" as const }] });
    return { nodes: [node], roots: new Uint32Array([0]), meshes: [], materials: [], images: [], skins: [], primitiveCount: 0,
        animations: [clip("A", 1), clip("B", 2)] };
}
function snapshot(rootAxes = 0): RigAnimationOverrideSnapshot {
    return Object.freeze({ baseAssetId: "1".repeat(32), topologyHash: "2".repeat(64), restHash: "3".repeat(64), generation: 1,
        joints: Object.freeze([Object.freeze({ joint: 0, name: "Root", translation: Object.freeze([1, 0, 0]),
                rotation: Object.freeze([0, 0, 0, 1]), scale: Object.freeze([1, 1, 1]) })]),
        clips: rootAxes === 0 ? Object.freeze([]) : Object.freeze([Object.freeze({ clip: 0, startSeconds: 0,
                endSeconds: 1, loop: true, rootMotionAxes: rootAxes })]), masks: Object.freeze([]), events: Object.freeze([]) });
}
function engineFixture(): SceneEngine {
    const source = asset(), graph = createSceneGraph(source), player = createAnimationPlayer(source, graph, 0);
    return { asset: source, graph, animationPlayer: player, animationBlend: createAnimationBlendWorkspace(source, graph),
        activeAnimationClip: 0, destroyed: false, rootMotionState: null, rootMotionInPlace: false,
        rootMotionAccumulated: new Float32Array(3) } as unknown as SceneEngine;
}
test("ANI-030/031 configure, sample, replace, and clear current override ownership", () => {
    const engine = engineFixture(), player = engine.animationPlayer!;
    configureSceneAnimationOverride(engine, snapshot(), new Uint32Array([0]));
    assert.equal(readSceneAnimationOverrideRootNode(engine), 0);
    assert.equal(sampleSceneAnimationOverride(engine, player, .5), true);
    assert.equal(player.translations[0], 1.5);
    configureSceneAnimationOverride(engine, snapshot(5), new Uint32Array([0]));
    assert.equal(readSceneAnimationOverrideRootMotionAxes(engine), 5);
    configureSceneAnimationOverride(engine, null);
    assert.equal(sampleSceneAnimationOverride(engine, player, .5), false);
});
test("ANI-032/033/034 carry patched targets through cross-fade completion", () => {
    const engine = engineFixture(), workspace = engine.animationBlend!, player = engine.animationPlayer!;
    configureSceneAnimationOverride(engine, snapshot(), new Uint32Array([0]));
    beginAnimationBlend(workspace, player, 0, 1, .2);
    const target = workspace.targetPlayer!;
    assert.equal(beginSceneAnimationOverrideTransition(engine, 1, target), true);
    assert.equal(sampleSceneAnimationOverrideTransition(engine, workspace, .1), false);
    assert.equal(sampleSceneAnimationOverrideTransition(engine, workspace, .1), true);
    const published = createAnimationPlayer(engine.asset, engine.graph, 1);
    commitSceneAnimationOverrideTransition(engine, 1, published);
    engine.animationPlayer = published;
    engine.activeAnimationClip = 1;
    assert.equal(sampleSceneAnimationOverride(engine, published, .5), true);
    assert.equal(published.translations[0], 2);
});
test("ANI-032 atomically replaces interrupted targets and ANI-035 selects immediately", () => {
    const engine = engineFixture(), workspace = engine.animationBlend!, player = engine.animationPlayer!;
    configureSceneAnimationOverride(engine, snapshot(), new Uint32Array([0]));
    beginAnimationBlend(workspace, player, 0, 1, .2);
    assert.equal(beginSceneAnimationOverrideTransition(engine, 1, workspace.targetPlayer!), true);
    beginAnimationBlend(workspace, player, 0, 0, .2);
    assert.equal(beginSceneAnimationOverrideTransition(engine, 0, workspace.targetPlayer!), true);
    const selected = createAnimationPlayer(engine.asset, engine.graph, 1);
    assert.equal(selectSceneAnimationOverrideClip(engine, 1, selected), true);
    engine.animationPlayer = selected;
    engine.activeAnimationClip = 1;
    assert.equal(sampleSceneAnimationOverride(engine, selected, .25), true);
});
test("ANI-030 failure preserves the former program and active blend", () => {
    const engine = engineFixture(), player = engine.animationPlayer!;
    configureSceneAnimationOverride(engine, snapshot(), new Uint32Array([0]));
    engine.animationBlend!.active = true;
    assert.throws(() => configureSceneAnimationOverride(engine, snapshot(), new Uint32Array([1])), RangeError);
    assert.equal(engine.animationBlend!.active, true);
    assert.equal(sampleSceneAnimationOverride(engine, player, .5), true);
});
test("ANI-037 destroys idempotently and unconfigured transition functions stay inert", () => {
    const engine = engineFixture(), player = engine.animationPlayer!;
    sampleAnimationPlayer(player, 0);
    assert.equal(beginSceneAnimationOverrideTransition(engine, 1, player), false);
    assert.equal(sampleSceneAnimationOverrideTransition(engine, engine.animationBlend!, 0), null);
    assert.equal(selectSceneAnimationOverrideClip(engine, 0, player), false);
    destroySceneAnimationOverride(engine);
    configureSceneAnimationOverride(engine, snapshot(), new Uint32Array([0]));
    destroySceneAnimationOverride(engine);
    destroySceneAnimationOverride(engine);
    assert.equal(readSceneAnimationOverrideRootMotionAxes(engine), 0);
    assert.equal(readSceneAnimationOverrideRootNode(engine), -1);
});
