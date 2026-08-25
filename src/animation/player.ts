import type { LoadedGltfScene, SceneAnimationSampler, SceneSkin } from "../assets/glb-scene.ts";
import { mat4FromTrs, mat4InvertAffine, mat4Multiply } from "../math/mat4.ts";
import { quatSlerp } from "../math/quat.ts";
import type { SceneGraph } from "../scene/scene-graph.ts";
import { findAnimationInterval } from "./sampling.ts";
interface RuntimeTrack {
    readonly node: number;
    readonly path: "translation" | "rotation" | "scale";
    readonly sampler: SceneAnimationSampler;
    readonly values: readonly Float32Array[];
}
export interface AnimationPlayer {
    readonly duration: number;
    readonly tracks: readonly RuntimeTrack[];
    readonly targetNodes: Uint32Array;
    readonly baseTranslations: Float32Array;
    readonly baseRotations: Float32Array;
    readonly baseScales: Float32Array;
    readonly translations: Float32Array;
    readonly rotations: Float32Array;
    readonly scales: Float32Array;
    readonly translationViews: readonly Float32Array[];
    readonly rotationViews: readonly Float32Array[];
    readonly scaleViews: readonly Float32Array[];
    readonly matrixViews: readonly Float32Array[];
    readonly interval: Uint32Array;
}
/** AX-ANI-002 */
export function createAnimationPlayer(scene: LoadedGltfScene, graph: SceneGraph, clipIndex: number): AnimationPlayer {
    if (!Number.isInteger(clipIndex) || clipIndex < 0 || clipIndex >= scene.animations.length || graph.nodeCount !== scene.nodes.length)
        throw new RangeError("animation player input is invalid");
    const clip = scene.animations[clipIndex]!;
    if (!(clip.duration > 0))
        throw new RangeError("animation duration must be positive");
    const n = scene.nodes.length, baseTranslations = new Float32Array(n * 3), baseRotations = new Float32Array(n * 4), baseScales = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
        baseTranslations.set(scene.nodes[i]!.translation, i * 3);
        baseRotations.set(scene.nodes[i]!.rotation, i * 4);
        baseScales.set(scene.nodes[i]!.scale, i * 3);
    }
    const translations = baseTranslations.slice(), rotations = baseRotations.slice(), scales = baseScales.slice(),
    translationViews: Float32Array[] = [], rotationViews: Float32Array[] = [], scaleViews: Float32Array[] = [], matrixViews: Float32Array[] = [];
    for (let i = 0; i < n; i += 1) {
        translationViews.push(translations.subarray(i * 3, i * 3 + 3));
        rotationViews.push(rotations.subarray(i * 4, i * 4 + 4));
        scaleViews.push(scales.subarray(i * 3, i * 3 + 3));
        matrixViews.push(graph.localMatrices.subarray(i * 16, i * 16 + 16));
    }
    const nodeSet = new Set<number>(), tracks: RuntimeTrack[] = clip.channels.map(channel => {
        nodeSet.add(channel.node);
        const sampler = clip.samplers[channel.sampler]!, values: Float32Array[] = [];
        for (let key = 0; key < sampler.values.length / sampler.components; key += 1)
            values.push(sampler.values
                .subarray(key * sampler.components, (key + 1) * sampler.components));
        return { node: channel.node, path: channel.path, sampler, values };
    });
    return { duration: clip.duration, tracks, targetNodes: new Uint32Array([...nodeSet]), baseTranslations, baseRotations,
        baseScales, translations, rotations, scales, translationViews, rotationViews, scaleViews, matrixViews, interval: new Uint32Array(2) };
}
/** AX-ANI-003 */
export function sampleAnimationPlayer(player: AnimationPlayer, timeSeconds: number): void {
    if (!Number.isFinite(timeSeconds) || timeSeconds < 0)
        throw new RangeError("animation time is invalid");
    const time = timeSeconds % player.duration;
    for (const node of player.targetNodes) {
        for (let c = 0; c < 3; c += 1) {
            player.translations[node * 3 + c] = player.baseTranslations[node * 3 + c]!;
            player.scales[node * 3 + c] = player.baseScales[node * 3 + c]!;
        }
        for (let c = 0; c < 4; c += 1)
            player.rotations[node * 4 + c] = player.baseRotations[node * 4 + c]!;
    }
    for (const track of player.tracks) {
        const alpha = findAnimationInterval(track.sampler.times, time,
        player.interval), lo = player.interval[0]!, hi = player.interval[1]!, components = track.sampler.components, out = track.path === "rotation" ?
            player.rotationViews[track.node]! : track.path === "translation" ? player.translationViews[track.node]! : player.scaleViews[track.node]!;
        if (track.sampler.interpolation === "STEP" || lo === hi)
            out.set(track.values[(track.sampler.interpolation === "CUBICSPLINE" ? lo * 3 + 1 : lo)]!);
        else if (track.sampler.interpolation === "LINEAR") {
            if (track.path === "rotation")
                quatSlerp(out, track.values[lo]!, track.values[hi]!, alpha);
            else
                for (let c = 0; c < components; c += 1)
                    out[c] = track.values[lo]![c]! + (track.values[hi]![c]! - track.values[lo]![c]!) * alpha;
        }
        else {
            const dt = track.sampler.times[hi]! - track
                .sampler.times[lo]!, t2 = alpha * alpha, t3 = t2 * alpha, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + alpha, h01 = -2 * t3 + 3 * t2, h11 = t3
                - t2, a = track.values[lo * 3 + 1]!, outTan = track.values[lo * 3 + 2]!, b = track.values[hi * 3 + 1]!, inTan = track.values[hi * 3]!;
            for (let c = 0; c < components; c += 1)
                out[c] = h00 * a[c]! + h10 * dt * outTan[c]! + h01 * b[c]! + h11 * dt * inTan[c]!;
            if (track.path === "rotation") {
                const length = Math.hypot(out[0]!, out[1]!, out[2]!, out[3]!);
                if (length <= 1e-12)
                    throw new RangeError("cubic rotation produced zero quaternion");
                for (let c = 0; c < 4; c += 1)
                    out[c] = out[c]! / length;
            }
        }
    }
    for (const node of player.targetNodes)
        mat4FromTrs(player.matrixViews[node]!, player.translationViews[node]!, player.rotationViews[node]!, player.scaleViews[node]!);
}
export interface JointPalette {
    readonly matrices: Float32Array;
    readonly matrixViews: readonly Float32Array[];
    readonly jointWorldViews: readonly Float32Array[];
    readonly inverseBindViews: readonly Float32Array[];
    readonly meshWorld: Float32Array;
    readonly meshInverse: Float32Array;
    readonly scratch: Float32Array;
}
/** AX-ANI-004 */
export function createJointPalette(skin: SceneSkin, graph: SceneGraph, meshNode: number): JointPalette {
    if (skin.joints.length < 1 || skin.joints.length > 96 || !Number.isInteger(meshNode) || meshNode < 0 || meshNode >= graph.nodeCount)
        throw new RangeError("joint palette input is invalid");
    const matrices = new Float32Array(skin
        .joints.length * 16), matrixViews: Float32Array[] = [], jointWorldViews: Float32Array[] = [], inverseBindViews: Float32Array[] = [];
    for (let i = 0; i < skin.joints.length; i += 1) {
        const joint = skin.joints[i]!;
        if (joint >= graph.nodeCount)
            throw new RangeError("palette joint is invalid");
        matrixViews.push(matrices.subarray(i * 16, i * 16 + 16));
        jointWorldViews.push(graph.worldMatrices.subarray(joint * 16, joint * 16 + 16));
        inverseBindViews.push(skin.inverseBindMatrices.subarray(i * 16, i * 16 + 16));
    }
    return { matrices, matrixViews, jointWorldViews, inverseBindViews,
        meshWorld: graph.worldMatrices.subarray(meshNode * 16, meshNode * 16 + 16), meshInverse: new Float32Array(16), scratch: new Float32Array(16) };
}
/** AX-ANI-005 */
export function updateJointPalette(palette: JointPalette): Float32Array {
    mat4InvertAffine(palette.meshInverse, palette.meshWorld);
    for (let i = 0; i < palette.matrixViews.length; i += 1) {
        mat4Multiply(palette.scratch, palette.jointWorldViews[i]!, palette.inverseBindViews[i]!);
        mat4Multiply(palette.matrixViews[i]!, palette.meshInverse, palette.scratch);
    }
    return palette.matrices;
}
