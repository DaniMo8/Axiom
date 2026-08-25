import type { RigAnimationOverrideSnapshot } from "../assets/rig-animation-override.ts";
import { createAnimationOverrideProgram, destroyAnimationOverrideProgram, readAnimationOverrideRootMotionAxes,
sampleAnimationBlendOverride, sampleAnimationPlayerOverride, type AnimationOverrideProgram } from "../animation/override-runtime.ts";
import type { AnimationBlendWorkspace } from "../animation/blend.ts";
import type { AnimationPlayer } from "../animation/player.ts";
import { createRootMotionState, type RootMotionState } from "../animation/root-motion.ts";
import type { SceneEngine } from "./scene-runtime.ts";
interface SceneOverrideState {
    readonly snapshot: RigAnimationOverrideSnapshot;
    readonly jointNodes: Uint32Array;
    current: AnimationOverrideProgram;
    currentPlayer: AnimationPlayer;
    currentClip: number;
    target: AnimationOverrideProgram | null;
    targetPlayer: AnimationPlayer | null;
    targetClip: number;
}
const sceneOverrideStates = new WeakMap<SceneEngine, SceneOverrideState>();
function createSceneAnimationOverrideProgram(engine:
SceneEngine, snapshot: RigAnimationOverrideSnapshot, jointNodes: Uint32Array, clip: number): AnimationOverrideProgram {
    if (!Number.isInteger(clip) || clip < 0 || clip >= engine.asset.animations.length) {
        throw new RangeError("scene animation override clip is invalid");
    }
    return createAnimationOverrideProgram(snapshot, clip, engine.asset.animations[clip]!.duration, jointNodes, engine.graph.nodeCount);
}
function validateSceneAnimationOverrideRootMotion(program: AnimationOverrideProgram, player: AnimationPlayer, rootNode: number): void {
    if (readAnimationOverrideRootMotionAxes(program) === 0)
        return;
    let tracks = 0;
    for (const track of player.tracks)
        if (track.node === rootNode && track.path === "translation")
            tracks += 1;
    if (tracks !== 1)
        throw new RangeError("scene animation override root motion track is invalid");
}
function createSceneAnimationOverrideRootMotion(program: AnimationOverrideProgram, player: AnimationPlayer, rootNode: number): RootMotionState | null {
    const axes = readAnimationOverrideRootMotionAxes(program);
    if (axes === 0)
        return null;
    return createRootMotionState(player, rootNode, new Uint8Array([axes & 1 ? 1 : 0, axes & 2 ? 1 : 0, axes & 4 ? 1 : 0]));
}
/** AX-ANI-030 */
export function configureSceneAnimationOverride(engine: SceneEngine, snapshot: RigAnimationOverrideSnapshot | null, jointNodes?: Uint32Array): void {
    if (engine === null || typeof engine !== "object" || engine.destroyed)
        throw new TypeError("scene animation override engine is unavailable");
    if (snapshot === null) {
        destroySceneAnimationOverride(engine);
        return;
    }
    if (!(jointNodes instanceof Uint32Array) || engine.animationPlayer === null || engine.activeAnimationClip < 0) {
        throw new RangeError("scene animation override configuration is invalid");
    }
    const mapping = jointNodes.slice(), candidate = createSceneAnimationOverrideProgram(engine, snapshot, mapping, engine.activeAnimationClip);
    try {
        validateSceneAnimationOverrideRootMotion(candidate, engine.animationPlayer, mapping[0]!);
    }
    catch (error) {
        destroyAnimationOverrideProgram(candidate);
        throw error;
    }
    let rootMotion: RootMotionState | null;
    try {
        rootMotion = createSceneAnimationOverrideRootMotion(candidate, engine.animationPlayer, mapping[0]!);
    }
    catch (error) {
        destroyAnimationOverrideProgram(candidate);
        throw error;
    }
    const former = sceneOverrideStates.get(engine);
    const state: SceneOverrideState = { snapshot, jointNodes: mapping, current: candidate,
        currentPlayer: engine.animationPlayer, currentClip: engine.activeAnimationClip,
        target: null, targetPlayer: null, targetClip: -1 };
    if (engine.animationBlend?.active === true) {
        engine.animationBlend.active = false;
        engine.animationBlend.targetPlayer = null;
        engine.animationBlend.targetGraph = null;
    }
    sceneOverrideStates.set(engine, state);
    engine.rootMotionState = rootMotion;
    engine.rootMotionInPlace = rootMotion !== null;
    engine.rootMotionAccumulated.fill(0);
    if (former !== undefined) {
        destroyAnimationOverrideProgram(former.current);
        if (former.target !== null)
            destroyAnimationOverrideProgram(former.target);
    }
}
/** AX-ANI-031 */
export function sampleSceneAnimationOverride(engine: SceneEngine, player: AnimationPlayer, absoluteTime: number): boolean {
    const state = sceneOverrideStates.get(engine);
    if (state === undefined)
        return false;
    if (state.currentPlayer !== player || state.currentClip !== engine.activeAnimationClip) {
        throw new RangeError("scene animation override current player is stale");
    }
    sampleAnimationPlayerOverride(player, state.current, absoluteTime);
    return true;
}
/** AX-ANI-032 */
export function beginSceneAnimationOverrideTransition(engine: SceneEngine, targetClip: number, targetPlayer: AnimationPlayer): boolean {
    const state = sceneOverrideStates.get(engine);
    if (state === undefined)
        return false;
    const candidate = createSceneAnimationOverrideProgram(engine, state.snapshot, state.jointNodes, targetClip);
    try {
        validateSceneAnimationOverrideRootMotion(candidate, targetPlayer, state.jointNodes[0]!);
    }
    catch (error) {
        destroyAnimationOverrideProgram(candidate);
        throw error;
    }
    if (candidate.sourceDuration !== targetPlayer.duration) {
        destroyAnimationOverrideProgram(candidate);
        throw new RangeError("scene animation override target player is incompatible");
    }
    if (state.target !== null)
        destroyAnimationOverrideProgram(state.target);
    state.target = candidate;
    state.targetPlayer = targetPlayer;
    state.targetClip = targetClip;
    return true;
}
/** AX-ANI-033 */
export function sampleSceneAnimationOverrideTransition(engine: SceneEngine, workspace: AnimationBlendWorkspace, deltaSeconds: number): boolean | null {
    const state = sceneOverrideStates.get(engine);
    if (state === undefined)
        return null;
    if (state.target === null || state.targetPlayer !== workspace.targetPlayer || state.targetClip !== workspace.targetClip) {
        throw new RangeError("scene animation override transition is stale");
    }
    return sampleAnimationBlendOverride(workspace, deltaSeconds, state.target);
}
/** AX-ANI-034 */
export function commitSceneAnimationOverrideTransition(engine: SceneEngine, targetClip: number, player: AnimationPlayer): void {
    const state = sceneOverrideStates.get(engine);
    if (state === undefined || state.target === null || state.targetClip !== targetClip || player.duration !== state.target.sourceDuration) {
        throw new RangeError("scene animation override transition commit is invalid");
    }
    const candidate = createSceneAnimationOverrideProgram(engine, state.snapshot, state.jointNodes, targetClip);
    try {
        validateSceneAnimationOverrideRootMotion(candidate, player, state.jointNodes[0]!);
    }
    catch (error) {
        destroyAnimationOverrideProgram(candidate);
        throw error;
    }
    let rootMotion: RootMotionState | null;
    try {
        rootMotion = createSceneAnimationOverrideRootMotion(candidate, player, state.jointNodes[0]!);
    }
    catch (error) {
        destroyAnimationOverrideProgram(candidate);
        throw error;
    }
    destroyAnimationOverrideProgram(state.current);
    destroyAnimationOverrideProgram(state.target);
    state.current = candidate;
    state.currentPlayer = player;
    state.currentClip = targetClip;
    state.target = null;
    state.targetPlayer = null;
    state.targetClip = -1;
    engine.rootMotionState = rootMotion;
    engine.rootMotionInPlace = rootMotion !== null;
    engine.rootMotionAccumulated.fill(0);
}
/** AX-ANI-035 */
export function selectSceneAnimationOverrideClip(engine: SceneEngine, clip: number, player: AnimationPlayer): boolean {
    const state = sceneOverrideStates.get(engine);
    if (state === undefined)
        return false;
    const candidate = createSceneAnimationOverrideProgram(engine, state.snapshot, state.jointNodes, clip);
    try {
        validateSceneAnimationOverrideRootMotion(candidate, player, state.jointNodes[0]!);
    }
    catch (error) {
        destroyAnimationOverrideProgram(candidate);
        throw error;
    }
    let rootMotion: RootMotionState | null;
    try {
        rootMotion = createSceneAnimationOverrideRootMotion(candidate, player, state.jointNodes[0]!);
    }
    catch (error) {
        destroyAnimationOverrideProgram(candidate);
        throw error;
    }
    if (candidate.sourceDuration !== player.duration) {
        destroyAnimationOverrideProgram(candidate);
        throw new RangeError("selected animation override player is incompatible");
    }
    destroyAnimationOverrideProgram(state.current);
    if (state.target !== null)
        destroyAnimationOverrideProgram(state.target);
    state.current = candidate;
    state.currentPlayer = player;
    state.currentClip = clip;
    state.target = null;
    state.targetPlayer = null;
    state.targetClip = -1;
    engine.rootMotionState = rootMotion;
    engine.rootMotionInPlace = rootMotion !== null;
    engine.rootMotionAccumulated.fill(0);
    return true;
}
/** AX-ANI-036 */
export function readSceneAnimationOverrideRootMotionAxes(engine: SceneEngine): number {
    const state = sceneOverrideStates.get(engine);
    return state === undefined ? 0 : readAnimationOverrideRootMotionAxes(state.current);
}
/** AX-ANI-038 */
export function readSceneAnimationOverrideRootNode(engine: SceneEngine): number {
    const state = sceneOverrideStates.get(engine);
    return state === undefined ? -1 : state.jointNodes[0]!;
}
/** AX-ANI-037 */
export function destroySceneAnimationOverride(engine: SceneEngine): void {
    const state = sceneOverrideStates.get(engine);
    if (state === undefined)
        return;
    destroyAnimationOverrideProgram(state.current);
    if (state.target !== null)
        destroyAnimationOverrideProgram(state.target);
    sceneOverrideStates.delete(engine);
    engine.rootMotionState = null;
    engine.rootMotionAccumulated.fill(0);
}
