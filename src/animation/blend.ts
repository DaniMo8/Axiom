import type { LoadedGltfScene } from "../assets/glb-scene.ts";
import { mat4FromTrs } from "../math/mat4.ts";
import { quatSlerp } from "../math/quat.ts";
import { createSceneGraph, type SceneGraph } from "../scene/scene-graph.ts";
import { createAnimationPlayer, sampleAnimationPlayer, type AnimationPlayer } from "./player.ts";
export interface AnimationBlendWorkspace {
    readonly scene: LoadedGltfScene;
    readonly graph: SceneGraph;
    readonly sourceTranslations: Float32Array;
    readonly sourceRotations: Float32Array;
    readonly sourceScales: Float32Array;
    readonly outputTranslations: Float32Array;
    readonly outputRotations: Float32Array;
    readonly outputScales: Float32Array;
    readonly sourceTranslationViews: readonly Float32Array[];
    readonly sourceRotationViews: readonly Float32Array[];
    readonly outputTranslationViews: readonly Float32Array[];
    readonly outputRotationViews: readonly Float32Array[];
    readonly outputScaleViews: readonly Float32Array[];
    readonly outputMatrixViews: readonly Float32Array[];
    readonly nodeMask: Float32Array;
    readonly membership: Uint8Array;
    readonly dirtyNodes: Uint32Array;
    targetPlayer: AnimationPlayer | null;
    targetGraph: SceneGraph | null;
    targetClip: number;
    dirtyCount: number;
    duration: number;
    elapsed: number;
    targetTime: number;
    active: boolean;
}
/** AX-ANI-010 */
export function createAnimationBlendWorkspace(scene: LoadedGltfScene, graph: SceneGraph): AnimationBlendWorkspace {
    const count = scene.nodes.length;
    if (count < 1 || count !== graph.nodeCount)
        throw new RangeError("animation blend scene and graph do not match");
    const sourceTranslations = new Float32Array(count * 3), sourceRotations = new Float32Array(count * 4), sourceScales
    = new Float32Array(count * 3), outputTranslations = new Float32Array(count * 3), outputRotations = new Float32Array(count * 4), outputScales
    = new Float32Array(count * 3), sourceTranslationViews: Float32Array[] = [], sourceRotationViews: Float32Array[] = [], outputTranslationViews:
    Float32Array[] = [], outputRotationViews: Float32Array[] = [], outputScaleViews: Float32Array[] = [], outputMatrixViews: Float32Array[] = [];
    for (let node = 0; node < count; node += 1) {
        const source = scene.nodes[node]!;
        outputTranslations.set(source.translation, node * 3);
        outputRotations.set(source.rotation, node * 4);
        outputScales.set(source.scale, node * 3);
        sourceTranslations.set(source.translation, node * 3);
        sourceRotations.set(source.rotation, node * 4);
        sourceScales.set(source.scale, node * 3);
        sourceTranslationViews.push(sourceTranslations.subarray(node * 3, node * 3 + 3));
        sourceRotationViews.push(sourceRotations.subarray(node * 4, node * 4 + 4));
        outputTranslationViews.push(outputTranslations.subarray(node * 3, node * 3 + 3));
        outputRotationViews.push(outputRotations.subarray(node * 4, node * 4 + 4));
        outputScaleViews.push(outputScales.subarray(node * 3, node * 3 + 3));
        outputMatrixViews.push(graph.localMatrices.subarray(node * 16, node * 16 + 16));
    }
    return { scene, graph, sourceTranslations, sourceRotations, sourceScales,
        outputTranslations, outputRotations, outputScales, sourceTranslationViews, sourceRotationViews, outputTranslationViews, outputRotationViews,
        outputScaleViews, outputMatrixViews, nodeMask: new Float32Array(count), membership: new Uint8Array(count), dirtyNodes: new Uint32Array(count),
        targetPlayer: null, targetGraph: null, targetClip: -1, dirtyCount: 0, duration: 0, elapsed: 0, targetTime: 0, active: false };
}
/** AX-ANI-011 */
export function beginAnimationBlend(workspace:
AnimationBlendWorkspace, currentPlayer: AnimationPlayer, currentTime: number, targetClip: number, duration: number, nodeMask?: Float32Array): void {
    const count = workspace.graph.nodeCount;
    if (!Number.isFinite(currentTime) || currentTime < 0 || currentTime > 1e12 || !Number.isInteger(targetClip)
        || targetClip < 0 || targetClip >= workspace.scene.animations.length || !Number.isFinite(duration) || duration < 0 || duration > 10)
        throw new RangeError("animation blend input is invalid");
    if (nodeMask !== undefined) {
        if (!(nodeMask instanceof Float32Array) || nodeMask.length !== count)
            throw new RangeError("animation blend mask storage is invalid");
        for (const value of nodeMask)
            if (!Number.isFinite(value) || value < 0 || value > 1)
                throw new RangeError("animation blend mask value is invalid");
    }
    const targetGraph = createSceneGraph(workspace.scene), targetPlayer = createAnimationPlayer(workspace.scene, targetGraph, targetClip);
    sampleAnimationPlayer(targetPlayer, 0);
    if (workspace.active) {
        workspace.sourceTranslations.set(workspace.outputTranslations);
        workspace.sourceRotations.set(workspace.outputRotations);
        workspace.sourceScales.set(workspace.outputScales);
    }
    else {
        workspace.sourceTranslations.set(currentPlayer.translations);
        workspace.sourceRotations.set(currentPlayer.rotations);
        workspace.sourceScales.set(currentPlayer.scales);
        workspace.outputTranslations.set(currentPlayer.translations);
        workspace.outputRotations.set(currentPlayer.rotations);
        workspace.outputScales.set(currentPlayer.scales);
    }
    workspace.nodeMask.fill(1);
    if (nodeMask !== undefined)
        workspace.nodeMask.set(nodeMask);
    workspace.membership.fill(0);
    let dirtyCount = 0;
    const previousCount = workspace.active ? workspace.dirtyCount : 0;
    for (let i = 0; i < previousCount; i += 1) {
        const node = workspace.dirtyNodes[i]!;
        if (workspace.membership[node] === 0) {
            workspace.membership[node] = 1;
            workspace.dirtyNodes[dirtyCount++] = node;
        }
    }
    if (!workspace.active)
        for (const node of currentPlayer.targetNodes)
            if (workspace.membership[node] === 0) {
                workspace.membership[node] = 1;
                workspace.dirtyNodes[dirtyCount++] = node;
            }
    for (const node of targetPlayer.targetNodes)
        if (workspace.membership[node] === 0) {
            workspace.membership[node] = 1;
            workspace.dirtyNodes[dirtyCount++] = node;
        }
    workspace.targetGraph = targetGraph;
    workspace.targetPlayer = targetPlayer;
    workspace.targetClip = targetClip;
    workspace.dirtyCount = dirtyCount;
    workspace.duration = duration;
    workspace.elapsed = 0;
    workspace.targetTime = 0;
    workspace.active = true;
    if (duration === 0)
        sampleAnimationBlend(workspace, 0);
}
/** AX-ANI-012 */
export function sampleAnimationBlend(workspace: AnimationBlendWorkspace, deltaSeconds: number): boolean {
    if (!workspace.active || workspace.targetPlayer === null || !Number.isFinite(deltaSeconds) || deltaSeconds < 0 || deltaSeconds > .1)
        throw new RangeError("animation blend sample input is invalid");
    workspace.elapsed = Math.min(workspace.duration, workspace.elapsed + deltaSeconds);
    if (workspace.duration - workspace.elapsed <= 1e-12)
        workspace.elapsed = workspace.duration;
    workspace.targetTime += deltaSeconds;
    sampleAnimationPlayer(workspace.targetPlayer, workspace.targetTime);
    const progress = workspace.duration === 0 ? 1 : workspace.elapsed / workspace.duration, smooth = progress * progress * (3 - 2 * progress);
    let fullyMasked = true;
    for (let index = 0; index < workspace.dirtyCount; index += 1) {
        const node = workspace.dirtyNodes[index]!, weight = smooth * workspace.nodeMask[node]!;
        if (workspace.nodeMask[node] !== 1)
            fullyMasked = false;
        const translation = workspace.outputTranslationViews[node]!,
        sourceTranslation = workspace.sourceTranslationViews[node]!, targetTranslation = workspace.targetPlayer.translationViews[node]!,
        scale = workspace.outputScaleViews[node]!, sourceScaleOffset = node * 3, targetScale = workspace.targetPlayer.scaleViews[node]!;
        for (let component = 0; component < 3; component += 1) {
            translation[component] = sourceTranslation[component]! + (targetTranslation[component]! - sourceTranslation[component]!) * weight;
            scale[component] = workspace
                .sourceScales[sourceScaleOffset + component]! + (targetScale[component]! - workspace.sourceScales[sourceScaleOffset + component]!) * weight;
        }
        quatSlerp(workspace.outputRotationViews[node]!, workspace.sourceRotationViews[node]!, workspace.targetPlayer.rotationViews[node]!, weight);
        mat4FromTrs(workspace.outputMatrixViews[node]!, translation, workspace.outputRotationViews[node]!, scale);
    }
    return progress === 1 && fullyMasked;
}
