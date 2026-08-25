import type { LoadedGltfScene } from "../assets/glb-scene.ts";
import { mat4FromTrs } from "../math/mat4.ts";
import { quatSlerp } from "../math/quat.ts";
import { createSceneGraph, type SceneGraph } from "../scene/scene-graph.ts";
import { createAnimationPlayer, sampleAnimationPlayer, type AnimationPlayer } from "./player.ts";
export interface AdditiveAnimationWorkspace {
    readonly graph: SceneGraph;
    readonly additivePlayer: AnimationPlayer;
    readonly referenceTranslations: Float32Array;
    readonly referenceRotations: Float32Array;
    readonly referenceScales: Float32Array;
    readonly nodeMask: Float32Array;
    readonly deltaRotation: Float32Array;
    readonly weightedRotation: Float32Array;
    readonly identityRotation: Float32Array;
}
/** AX-ANI-016 */
export function createAdditiveAnimationWorkspace(scene:
LoadedGltfScene, graph: SceneGraph, additiveClip: number, referenceClip: number, referenceTime: number): AdditiveAnimationWorkspace {
    if (graph.nodeCount !== scene
        .nodes.length || !Number.isInteger(additiveClip) || additiveClip < 0 || additiveClip >= scene.animations.length || !Number.isInteger(referenceClip)
        || referenceClip < -1 || referenceClip >= scene.animations.length || !Number.isFinite(referenceTime) || referenceTime < 0 || referenceTime > 600000)
        throw new RangeError("additive animation workspace input is invalid");
    const additivePlayer = createAnimationPlayer(scene, createSceneGraph(scene), additiveClip);
    let referenceTranslations = additivePlayer.baseTranslations.slice();
    let referenceRotations = additivePlayer.baseRotations.slice();
    let referenceScales = additivePlayer.baseScales.slice();
    if (referenceClip >= 0) {
        const referencePlayer = createAnimationPlayer(scene, createSceneGraph(scene), referenceClip);
        sampleAnimationPlayer(referencePlayer, referenceTime);
        referenceTranslations = referencePlayer.translations.slice();
        referenceRotations = referencePlayer.rotations.slice();
        referenceScales = referencePlayer.scales.slice();
    }
    return { graph, additivePlayer, referenceTranslations, referenceRotations, referenceScales, nodeMask: new Float32Array(graph
            .nodeCount), deltaRotation: new Float32Array(4), weightedRotation: new Float32Array(4), identityRotation: new Float32Array([0, 0, 0, 1]) };
}
/** AX-ANI-017 */
export function applyAdditiveAnimation(workspace:
AdditiveAnimationWorkspace, basePlayer: AnimationPlayer, additiveTime: number, layerWeight: number, nodeMask?: Float32Array): void {
    const nodeCount = workspace.graph.nodeCount;
    if (basePlayer
        .translations.length !== nodeCount * 3 || basePlayer.rotations.length !== nodeCount * 4 || basePlayer.scales.length !== nodeCount * 3
        || !Number.isFinite(additiveTime) || additiveTime < 0 || additiveTime > 1e12 || !Number.isFinite(layerWeight) || layerWeight < 0 || layerWeight > 1)
        throw new RangeError("additive animation input is invalid");
    if (nodeMask !== undefined) {
        if (!(nodeMask instanceof Float32Array) || nodeMask.length !== nodeCount || nodeMask
            .buffer === basePlayer.translations.buffer || nodeMask.buffer === basePlayer.rotations.buffer || nodeMask.buffer === basePlayer.scales.buffer)
            throw new RangeError("additive animation mask storage is invalid");
        for (const value of nodeMask)
            if (!Number.isFinite(value) || value < 0 || value > 1)
                throw new RangeError("additive animation mask value is invalid");
    }
    sampleAnimationPlayer(workspace.additivePlayer, additiveTime);
    for (const node of workspace.additivePlayer.targetNodes) {
        const weight = layerWeight * (nodeMask?.[node] ?? 1);
        const translationOffset = node * 3;
        const rotationOffset = node * 4;
        for (let component = 0; component < 3; component += 1) {
            const componentOffset = translationOffset + component;
            basePlayer.translations[componentOffset] = basePlayer.translations[componentOffset]! + weight * (workspace
                .additivePlayer.translations[componentOffset]! - workspace.referenceTranslations[componentOffset]!);
            basePlayer.scales[componentOffset] = basePlayer
                .scales[componentOffset]! + weight * (workspace.additivePlayer.scales[componentOffset]! - workspace.referenceScales[componentOffset]!);
        }
        const rx = workspace.referenceRotations[rotationOffset]!, ry = workspace.referenceRotations[rotationOffset
            + 1]!, rz = workspace.referenceRotations[rotationOffset + 2]!, rw = workspace.referenceRotations[rotationOffset + 3]!;
        const ax = workspace.additivePlayer.rotations[rotationOffset]!, ay = workspace.additivePlayer.rotations[rotationOffset
            + 1]!, az = workspace.additivePlayer.rotations[rotationOffset + 2]!, aw = workspace.additivePlayer.rotations[rotationOffset + 3]!;
        const referenceLengthSquared = rx * rx + ry * ry + rz * rz + rw * rw;
        workspace.deltaRotation[0] = (rw * ax - rx * aw - ry * az + rz * ay) / referenceLengthSquared;
        workspace.deltaRotation[1] = (rw * ay + rx * az - ry * aw - rz * ax) / referenceLengthSquared;
        workspace.deltaRotation[2] = (rw * az - rx * ay + ry * ax - rz * aw) / referenceLengthSquared;
        workspace.deltaRotation[3] = (rw * aw + rx * ax + ry * ay + rz * az) / referenceLengthSquared;
        quatSlerp(workspace.weightedRotation, workspace.identityRotation, workspace.deltaRotation, weight);
        const bx = basePlayer.rotations[rotationOffset]!,
        by = basePlayer.rotations[rotationOffset + 1]!, bz = basePlayer.rotations[rotationOffset + 2]!, bw = basePlayer.rotations[rotationOffset + 3]!;
        const dx
        = workspace.weightedRotation[0]!, dy = workspace.weightedRotation[1]!, dz = workspace.weightedRotation[2]!, dw = workspace.weightedRotation[3]!;
        let ox = bw * dx + bx * dw + by * dz
            - bz * dy, oy = bw * dy - bx * dz + by * dw + bz * dx, oz = bw * dz + bx * dy - by * dx + bz * dw, ow = bw * dw - bx * dx - by * dy - bz * dz;
        const length = Math.hypot(ox, oy, oz, ow);
        ox /= length;
        oy /= length;
        oz /= length;
        ow /= length;
        basePlayer.rotations[rotationOffset] = ox;
        basePlayer.rotations[rotationOffset + 1] = oy;
        basePlayer.rotations[rotationOffset + 2] = oz;
        basePlayer.rotations[rotationOffset + 3] = ow;
        mat4FromTrs(basePlayer.matrixViews[node]!, basePlayer.translationViews[node]!, basePlayer.rotationViews[node]!, basePlayer.scaleViews[node]!);
    }
}
