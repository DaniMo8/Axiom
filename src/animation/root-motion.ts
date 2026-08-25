import { mat4FromTrs } from "../math/mat4.ts";
import type { AnimationPlayer } from "./player.ts";
export interface RootMotionState {
    readonly player: AnimationPlayer;
    readonly rootNode: number;
    readonly axisMask: Uint8Array;
    readonly start: Float32Array;
    readonly end: Float32Array;
    readonly previous: Float64Array;
    readonly delta: Float32Array;
    previousTime: number;
    initialized: boolean;
}
/** AX-ANI-018 */
export function createRootMotionState(player: AnimationPlayer, rootNode: number, axisMask: Uint8Array): RootMotionState {
    if (!Number.isInteger(rootNode)
        || rootNode < 0 || rootNode >= player.translations.length / 3 || !(axisMask instanceof Uint8Array) || axisMask.length !== 3 || ((axisMask[0]
        ?? 0) | (axisMask[1] ?? 0) | (axisMask[2] ?? 0)) === 0 || (axisMask[0] ?? 2) > 1 || (axisMask[1] ?? 2) > 1 || (axisMask[2] ?? 2) > 1)
        throw new RangeError("root motion state input is invalid");
    const tracks = player.tracks.filter((track) => track.node === rootNode && track.path === "translation");
    if (tracks.length !== 1)
        throw new RangeError("root motion node must own exactly one translation track");
    const track = tracks[0]!, last = track.sampler.times.length
        - 1, startKey = track.sampler.interpolation === "CUBICSPLINE" ? 1 : 0, endKey = track.sampler.interpolation === "CUBICSPLINE" ? last * 3 + 1 : last;
    return { player, rootNode, axisMask: axisMask.slice(), start: track.values[startKey]!
            .slice(), end: track.values[endKey]!.slice(), previous: new Float64Array(3), delta: new Float32Array(3), previousTime: 0, initialized: false };
}
/** AX-ANI-019 */
export function extractRootMotion(state: RootMotionState, player: AnimationPlayer, absoluteTime: number, inPlace: boolean): Float32Array {
    if (player !== state.player || !Number.isFinite(absoluteTime) || absoluteTime < 0 || absoluteTime > 1e12 || typeof inPlace !== "boolean")
        throw new RangeError("root motion sample input is invalid");
    const cycle = Math.floor(absoluteTime / player.duration), offset = state.rootNode * 3, reset = !state.initialized || absoluteTime < state.previousTime;
    for (let component = 0; component < 3; component += 1) {
        const enabled = state.axisMask[component] === 1;
        const current = player.translations[offset + component]! + cycle * (state.end[component]! - state.start[component]!);
        state.delta[component] = enabled && !reset ? current - state.previous[component]! : 0;
        state.previous[component] = current;
        if (inPlace && enabled)
            player.translations[offset + component] = state.start[component]!;
    }
    state.previousTime = absoluteTime;
    state.initialized = true;
    if (inPlace)
        mat4FromTrs(player.matrixViews[state
            .rootNode]!, player.translationViews[state.rootNode]!, player.rotationViews[state.rootNode]!, player.scaleViews[state.rootNode]!);
    return state.delta;
}
