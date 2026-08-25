import type { RigAnimationOverrideSnapshot } from "../assets/rig-animation-override.ts";
import { mat4FromTrs } from "../math/mat4.ts";
import { quatSlerp } from "../math/quat.ts";
import type { AnimationBlendWorkspace } from "./blend.ts";
import { sampleAnimationPlayer, type AnimationPlayer } from "./player.ts";
export interface AnimationOverrideProgram {
    readonly nodeCount: number;
    readonly affectedNodeCount: number;
    readonly generation: number;
    readonly sourceDuration: number;
    readonly closed: boolean;
}
interface ProgramState {
    baseAssetId: string;
    topologyHash: string;
    restHash: string;
    readonly clip: number;
    sourceDuration: number;
    start: number;
    end: number;
    explicitPolicy: boolean;
    loop: boolean;
    rootAxes: number;
    nodeCount: number;
    nodes: Uint32Array;
    weights: Float32Array;
    corrections: Float32Array;
    generation: number;
    closed: boolean;
}
const programStates = new WeakMap<AnimationOverrideProgram, ProgramState>();
const PROGRAM_ID = /^[0-9a-f]{32}$/u, PROGRAM_HASH = /^[0-9a-f]{64}$/u;
function requireAnimationOverrideProgram(program: AnimationOverrideProgram): ProgramState {
    const state = programStates.get(program);
    if (state === undefined || !Object.isFrozen(program) || state.closed)
        throw new TypeError("animation override program is closed or foreign");
    return state;
}
function slerpAnimationOverrideRotation(player: AnimationPlayer, node: number, weight: number): void {
    const offset = node * 4, out = player.rotationViews[node]!;
    let ax = player.baseRotations[offset]!, ay = player.baseRotations[offset + 1]!, az = player.baseRotations[offset + 2]!;
    let aw = player.baseRotations[offset + 3]!, bx = out[0]!, by = out[1]!, bz = out[2]!, bw = out[3]!;
    const al = Math.hypot(ax, ay, az, aw), bl = Math.hypot(bx, by, bz, bw);
    if (al <= 1e-12 || bl <= 1e-12)
        throw new RangeError("animation override rotation is zero");
    ax /= al;
    ay /= al;
    az /= al;
    aw /= al;
    bx /= bl;
    by /= bl;
    bz /= bl;
    bw /= bl;
    let dot = ax * bx + ay * by + az * bz + aw * bw;
    if (dot < 0) {
        dot = -dot;
        bx = -bx;
        by = -by;
        bz = -bz;
        bw = -bw;
    }
    let left: number, right: number;
    if (dot > .9995) {
        left = 1 - weight;
        right = weight;
    }
    else {
        const angle = Math.acos(Math.min(1, dot)), inverse = 1 / Math.sin(angle);
        left = Math.sin((1 - weight) * angle) * inverse;
        right = Math.sin(weight * angle) * inverse;
    }
    let x = ax * left + bx * right, y = ay * left + by * right;
    let z = az * left + bz * right, w = aw * left + bw * right;
    const length = Math.hypot(x, y, z, w);
    x /= length;
    y /= length;
    z /= length;
    w /= length;
    out[0] = x;
    out[1] = y;
    out[2] = z;
    out[3] = w;
}
/** AX-ANI-023 */
export function createAnimationOverrideProgram(snapshot:
RigAnimationOverrideSnapshot, clip: number, sourceDuration: number, jointNodes: Uint32Array, nodeCount: number): AnimationOverrideProgram {
    if (snapshot === null || typeof snapshot !== "object" || !Object.isFrozen(snapshot) || !PROGRAM_ID.test(snapshot.baseAssetId)
        || !PROGRAM_HASH.test(snapshot.topologyHash) || !PROGRAM_HASH.test(snapshot.restHash)
        || !Number.isSafeInteger(snapshot.generation) || snapshot.generation < 0 || !Number.isInteger(clip) || clip < 0 || clip > 255
        || !Number.isFinite(sourceDuration) || sourceDuration <= 0 || sourceDuration > 86400 || !(jointNodes instanceof Uint32Array)
        || jointNodes.length < 1 || jointNodes.length > 1024 || !Number.isInteger(nodeCount) || nodeCount < 1 || nodeCount > 65535) {
        throw new RangeError("animation override program input is invalid");
    }
    const nodeSeen = new Uint8Array(nodeCount);
    for (const node of jointNodes) {
        if (node >= nodeCount || nodeSeen[node] !== 0)
            throw new RangeError("animation override joint mapping is invalid");
        nodeSeen[node] = 1;
    }
    const weights = new Float32Array(jointNodes.length);
    weights.fill(1);
    const corrections = new Float32Array(jointNodes.length * 10);
    for (let joint = 0; joint < jointNodes.length; joint += 1) {
        corrections[joint * 10 + 6] = 1;
        corrections[joint * 10 + 7] = 1;
        corrections[joint * 10 + 8] = 1;
        corrections[joint * 10 + 9] = 1;
    }
    const jointSeen = new Uint8Array(jointNodes.length);
    for (const entry of snapshot.joints) {
        if (entry === null || typeof entry !== "object" || !Number.isInteger(entry.joint) || entry.joint < 0
            || entry.joint >= jointNodes.length || jointSeen[entry.joint] !== 0 || typeof entry.name !== "string"
            || !Array.isArray(entry.translation) || entry.translation.length !== 3 || !Array.isArray(entry.rotation)
            || entry.rotation.length !== 4 || !Array.isArray(entry.scale) || entry.scale.length !== 3) {
            throw new RangeError("animation override joint record is invalid");
        }
        const values = [...entry.translation, ...entry.rotation, ...entry.scale];
        if (values.some(value => !Number.isFinite(value)))
            throw new RangeError("animation override joint values are invalid");
        const rotationLength = Math.hypot(...entry.rotation);
        if (Math.abs(rotationLength - 1) > .0001 || entry.scale.some(value => Math.abs(value) < .001 || Math.abs(value) > 1000)) {
            throw new RangeError("animation override joint transform is invalid");
        }
        jointSeen[entry.joint] = 1;
        corrections.set(values, entry.joint * 10);
    }
    const maskSeen = new Set<number>();
    for (const entry of snapshot.masks) {
        if (entry === null || typeof entry !== "object" || !Number.isInteger(entry.clip) || entry.clip < 0 || entry.clip > 255
            || !Number.isInteger(entry.joint) || entry.joint < 0 || entry.joint >= jointNodes.length || !Number.isFinite(entry.weight)
            || entry.weight < 0 || entry.weight > 1)
            throw new RangeError("animation override mask record is invalid");
        const key = entry.clip * 1024 + entry.joint;
        if (maskSeen.has(key))
            throw new RangeError("animation override mask record is duplicate");
        maskSeen.add(key);
        if (entry.clip === clip)
            weights[entry.joint] = Math.fround(entry.weight);
    }
    let start = 0, end = sourceDuration, loop = true, rootAxes = 0, explicitPolicy = false;
    const clipSeen = new Set<number>();
    for (const entry of snapshot.clips) {
        if (entry === null || typeof entry !== "object" || !Number.isInteger(entry.clip) || entry.clip < 0 || entry.clip > 255
            || clipSeen.has(entry.clip) || !Number.isFinite(entry.startSeconds) || !Number.isFinite(entry.endSeconds)
            || entry.startSeconds < 0 || entry.startSeconds >= entry.endSeconds || entry.endSeconds > sourceDuration
            || typeof entry.loop !== "boolean" || !Number.isInteger(entry.rootMotionAxes) || entry.rootMotionAxes < 0
            || entry.rootMotionAxes > 7)
            throw new RangeError("animation override clip record is invalid");
        clipSeen.add(entry.clip);
        if (entry.clip === clip) {
            start = entry.startSeconds;
            end = entry.endSeconds;
            loop = entry.loop;
            rootAxes = entry.rootMotionAxes;
            explicitPolicy = true;
        }
    }
    const affected: number[] = [];
    for (let joint = 0; joint < jointNodes.length; joint += 1) {
        const offset = joint * 10, correction = corrections;
        if (weights[joint] !== 1 || correction[offset] !== 0 || correction[offset + 1] !== 0 || correction[offset + 2] !== 0
            || correction[offset + 3] !== 0 || correction[offset + 4] !== 0 || correction[offset + 5] !== 0
            || correction[offset + 6] !== 1 || correction[offset + 7] !== 1 || correction[offset + 8] !== 1
            || correction[offset + 9] !== 1)
            affected.push(joint);
    }
    const nodes = new Uint32Array(affected.length), sparseWeights = new Float32Array(affected.length);
    const sparseCorrections = new Float32Array(affected.length * 10);
    for (let index = 0; index < affected.length; index += 1) {
        const joint = affected[index]!;
        nodes[index] = jointNodes[joint]!;
        sparseWeights[index] = weights[joint]!;
        sparseCorrections.set(corrections.subarray(joint * 10, joint * 10 + 10), index * 10);
    }
    const state: ProgramState = { baseAssetId: snapshot.baseAssetId, topologyHash: snapshot.topologyHash,
        restHash: snapshot.restHash, clip, sourceDuration, start, end, explicitPolicy, loop, rootAxes, nodeCount,
        nodes, weights: sparseWeights, corrections: sparseCorrections, generation: snapshot.generation, closed: false };
    let facade: AnimationOverrideProgram;
    facade = Object.freeze(Object.defineProperties({}, {
        nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodeCount },
        affectedNodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodes.length },
        generation: { enumerable: true, get: () => state.closed ? 0 : state.generation },
        sourceDuration: { enumerable: true, get: () => state.closed ? 0 : state.sourceDuration },
        closed: { enumerable: true, get: () => state.closed },
    })) as AnimationOverrideProgram;
    programStates.set(facade, state);
    return facade;
}
/** AX-ANI-024 */
export function mapAnimationOverrideTime(program: AnimationOverrideProgram, absoluteTime: number): number {
    const state = requireAnimationOverrideProgram(program);
    if (!Number.isFinite(absoluteTime) || absoluteTime < 0)
        throw new RangeError("animation override time is invalid");
    if (!state.explicitPolicy)
        return absoluteTime % state.sourceDuration;
    const duration = state.end - state.start;
    return state.loop ? state.start + absoluteTime % duration : Math.min(state.end, state.start + absoluteTime);
}
/** AX-ANI-025 */
export function applyAnimationOverridePose(program: AnimationOverrideProgram, player: AnimationPlayer): void {
    const state = requireAnimationOverrideProgram(program);
    if (player === null || typeof player !== "object" || player.duration !== state.sourceDuration
        || player.translations.length !== state.nodeCount * 3 || player.rotations.length !== state.nodeCount * 4
        || player.scales.length !== state.nodeCount * 3 || player.matrixViews.length !== state.nodeCount) {
        throw new RangeError("animation override player is incompatible");
    }
    for (const node of state.nodes)
        if (node >= state.nodeCount)
            throw new RangeError("animation override node is invalid");
    for (let index = 0; index < state.nodes.length; index += 1) {
        const node = state.nodes[index]!, weight = state.weights[index]!, correctionOffset = index * 10;
        const translationOffset = node * 3, rotationOffset = node * 4;
        for (let component = 0; component < 3; component += 1) {
            player.translations[translationOffset + component] = player.baseTranslations[translationOffset + component]!
                + (player.translations[translationOffset + component]! - player.baseTranslations[translationOffset + component]!) * weight;
            player.scales[translationOffset + component] = player.baseScales[translationOffset + component]!
                + (player.scales[translationOffset + component]! - player.baseScales[translationOffset + component]!) * weight;
        }
        if (weight !== 1)
            slerpAnimationOverrideRotation(player, node, weight);
        player.translations[translationOffset] = player.translations[translationOffset]! + state.corrections[correctionOffset]!;
        player.translations[translationOffset + 1] = player.translations[translationOffset + 1]!
            + state.corrections[correctionOffset + 1]!;
        player.translations[translationOffset + 2] = player.translations[translationOffset + 2]!
            + state.corrections[correctionOffset + 2]!;
        const x = player.rotations[rotationOffset]!, y = player.rotations[rotationOffset + 1]!;
        const z = player.rotations[rotationOffset + 2]!, w = player.rotations[rotationOffset + 3]!;
        const cx = state.corrections[correctionOffset + 3]!, cy = state.corrections[correctionOffset + 4]!;
        const cz = state.corrections[correctionOffset + 5]!, cw = state.corrections[correctionOffset + 6]!;
        player.rotations[rotationOffset] = w * cx + x * cw + y * cz - z * cy;
        player.rotations[rotationOffset + 1] = w * cy - x * cz + y * cw + z * cx;
        player.rotations[rotationOffset + 2] = w * cz + x * cy - y * cx + z * cw;
        player.rotations[rotationOffset + 3] = w * cw - x * cx - y * cy - z * cz;
        player.scales[translationOffset] = player.scales[translationOffset]! * state.corrections[correctionOffset + 7]!;
        player.scales[translationOffset + 1] = player.scales[translationOffset + 1]!
            * state.corrections[correctionOffset + 8]!;
        player.scales[translationOffset + 2] = player.scales[translationOffset + 2]!
            * state.corrections[correctionOffset + 9]!;
        mat4FromTrs(player.matrixViews[node]!, player.translationViews[node]!, player.rotationViews[node]!, player.scaleViews[node]!);
    }
}
/** AX-ANI-026 */
export function sampleAnimationPlayerOverride(player: AnimationPlayer, program: AnimationOverrideProgram, absoluteTime: number): number {
    let sourceTime = mapAnimationOverrideTime(program, absoluteTime);
    if (sourceTime === player.duration)
        sourceTime = player.duration - Number.EPSILON * Math.max(1, player.duration);
    sampleAnimationPlayer(player, sourceTime);
    applyAnimationOverridePose(program, player);
    return sourceTime;
}
/** AX-ANI-027 */
export function readAnimationOverrideRootMotionAxes(program: AnimationOverrideProgram): number {
    return requireAnimationOverrideProgram(program).rootAxes;
}
/** AX-ANI-029 */
export function sampleAnimationBlendOverride(workspace: AnimationBlendWorkspace, deltaSeconds: number, program: AnimationOverrideProgram): boolean {
    const state = requireAnimationOverrideProgram(program), player = workspace.targetPlayer;
    if (!workspace.active || player === null || workspace.targetClip !== state.clip || player.duration !== state.sourceDuration
        || player.translations.length !== state.nodeCount * 3 || !Number.isFinite(deltaSeconds) || deltaSeconds < 0
        || deltaSeconds > .1)
        throw new RangeError("animation override blend input is invalid");
    workspace.elapsed = Math.min(workspace.duration, workspace.elapsed + deltaSeconds);
    if (workspace.duration - workspace.elapsed <= 1e-12)
        workspace.elapsed = workspace.duration;
    workspace.targetTime += deltaSeconds;
    let sourceTime = mapAnimationOverrideTime(program, workspace.targetTime);
    if (sourceTime === player.duration)
        sourceTime = player.duration - Number.EPSILON * Math.max(1, player.duration);
    sampleAnimationPlayer(player, sourceTime);
    applyAnimationOverridePose(program, player);
    const progress = workspace.duration === 0 ? 1 : workspace.elapsed / workspace.duration;
    const smooth = progress * progress * (3 - 2 * progress);
    let fullyMasked = true;
    for (let index = 0; index < workspace.dirtyCount; index += 1) {
        const node = workspace.dirtyNodes[index]!, weight = smooth * workspace.nodeMask[node]!;
        if (workspace.nodeMask[node] !== 1)
            fullyMasked = false;
        const translation = workspace.outputTranslationViews[node]!, sourceTranslation = workspace.sourceTranslationViews[node]!;
        const targetTranslation = player.translationViews[node]!, scale = workspace.outputScaleViews[node]!;
        const sourceScaleOffset = node * 3, targetScale = player.scaleViews[node]!;
        for (let component = 0; component < 3; component += 1) {
            translation[component] = sourceTranslation[component]!
                + (targetTranslation[component]! - sourceTranslation[component]!) * weight;
            scale[component] = workspace.sourceScales[sourceScaleOffset + component]!
                + (targetScale[component]! - workspace.sourceScales[sourceScaleOffset + component]!) * weight;
        }
        quatSlerp(workspace.outputRotationViews[node]!, workspace.sourceRotationViews[node]!, player.rotationViews[node]!, weight);
        mat4FromTrs(workspace.outputMatrixViews[node]!, translation, workspace.outputRotationViews[node]!, scale);
    }
    return progress === 1 && fullyMasked;
}
/** AX-ANI-028 */
export function destroyAnimationOverrideProgram(program: AnimationOverrideProgram): void {
    const state = programStates.get(program);
    if (state === undefined || !Object.isFrozen(program))
        throw new TypeError("animation override program is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.baseAssetId = "";
    state.topologyHash = "";
    state.restHash = "";
    state.sourceDuration = 0;
    state.nodeCount = 0;
    state.nodes = new Uint32Array(0);
    state.weights = new Float32Array(0);
    state.corrections = new Float32Array(0);
    state.generation = 0;
}
