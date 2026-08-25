import type { SceneEngine } from "../app/scene-runtime.ts";
import { commitSceneEngineReplacement } from "../app/scene-handoff.ts";
import { createSceneRollbackToken, type SceneRollbackFlag, type SceneRollbackTokenV2 } from "./scene-rollback-token.ts";
export interface SceneFlowState {
    readonly kind: "axiom-scene-flow-state";
}
export interface SceneFlowCommit {
    readonly engine: SceneEngine;
    readonly rollbackToken: SceneRollbackTokenV2;
    readonly currentToken: SceneRollbackTokenV2;
}
export interface SceneFlowFlagCommit {
    readonly rollbackToken: SceneRollbackTokenV2;
    readonly currentToken: SceneRollbackTokenV2;
}
interface SceneFlowPrivate {
    token: SceneRollbackTokenV2 | null;
}
const sceneFlowStates = new WeakMap<SceneFlowState, SceneFlowPrivate>();
function requireSceneFlowState(state: SceneFlowState): SceneFlowPrivate {
    if (typeof state !== "object" || state === null || !Object.isFrozen(state))
        throw new TypeError("scene flow state is foreign");
    const owned = sceneFlowStates.get(state);
    if (owned === undefined)
        throw new TypeError("scene flow state is foreign");
    if (owned.token === null)
        throw new Error("scene flow state is closed");
    return owned;
}
/** AX-FLW-004 */
export function createSceneFlowState(sceneId: string, generation: number, flags: readonly Readonly<SceneRollbackFlag>[]): SceneFlowState {
    const token = createSceneRollbackToken(sceneId, generation, flags);
    const facade = Object.freeze({ kind: "axiom-scene-flow-state" as const });
    sceneFlowStates.set(facade, { token });
    return facade;
}
/** AX-FLW-005 */
export function readSceneFlowState(state: SceneFlowState): SceneRollbackTokenV2 {
    return requireSceneFlowState(state).token!;
}
/** AX-FLW-006 */
export function destroySceneFlowState(state: SceneFlowState): void {
    if (typeof state !== "object" || state === null || !Object.isFrozen(state))
        throw new TypeError("scene flow state is foreign");
    const owned = sceneFlowStates.get(state);
    if (owned === undefined)
        throw new TypeError("scene flow state is foreign");
    owned.token = null;
}
/** AX-FLW-018 */
export function commitSceneFlowFlags(state:
SceneFlowState, expectedGeneration: number, flags: readonly Readonly<SceneRollbackFlag>[]): Readonly<SceneFlowFlagCommit> {
    const owned = requireSceneFlowState(state), rollbackToken = owned.token!;
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration < 0)
        throw new RangeError("scene flow expected generation is invalid");
    if (rollbackToken.generation !== expectedGeneration)
        throw new Error("scene flow flag commit is stale");
    if (expectedGeneration === Number.MAX_SAFE_INTEGER)
        throw new Error("scene flow generation is exhausted");
    const currentToken = createSceneRollbackToken(rollbackToken.sceneId, expectedGeneration + 1, flags);
    owned.token = currentToken;
    return Object.freeze({ rollbackToken, currentToken });
}
/** AX-APP-063 */
export function commitSceneFlowEngineReplacement(state: SceneFlowState, expectedGeneration: number, targetSceneId:
string, targetFlags: readonly Readonly<SceneRollbackFlag>[], source: SceneEngine, target: SceneEngine, time: number): Readonly<SceneFlowCommit> {
    const owned = requireSceneFlowState(state), rollbackToken = owned.token!;
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration < 0)
        throw new RangeError("scene flow expected generation is invalid");
    if (rollbackToken.generation !== expectedGeneration)
        throw new Error("scene flow commit is stale");
    if (expectedGeneration === Number.MAX_SAFE_INTEGER)
        throw new Error("scene flow generation is exhausted");
    const currentToken = createSceneRollbackToken(targetSceneId, expectedGeneration + 1, targetFlags);
    const engine = commitSceneEngineReplacement(source, target, time);
    owned.token = currentToken;
    return Object.freeze({ engine, rollbackToken, currentToken });
}
