import { createCausalTrace, destroyCausalTrace, readCausalTraceSnapshot, type CausalTrace, type CausalTraceSnapshot } from "../gameplay/causal-trace.ts";
import { createTriggerProgram, destroyTriggerProgram } from "../gameplay/trigger-program.ts";
import { createTriggerRuntime, destroyTriggerRuntime, drainTriggerIntents, encodeTriggerRuntimeState,
forkTriggerRuntime, readTriggerRuntimeSnapshot, resetTriggerRuntime, restoreTriggerRuntimeState, readTriggerObjectiveState, setTriggerObjectiveState,
type ObjectiveState, type TriggerCascadeReceipt, type TriggerRuntime, type TriggerRuntimeSnapshot } from "../gameplay/trigger-runtime.ts";
import { commitWorkspaceTriggerState, copyWorkspaceTriggerState, generateWorkspaceProjectId, type ProjectWorkspace } from "../project/project-workspace.ts";
import { executeGameDataCoordinatorTriggers,
type GameDataCoordinator, type GameDataCoordinatorMode, type GameDataCoordinatorStat } from "./game-data-coordinator.ts";
export interface GameTriggerCoordinator {
    readonly mode: GameDataCoordinatorMode;
    readonly closed: boolean;
}
export interface GameTriggerCoordinatorSnapshot {
    readonly mode: GameDataCoordinatorMode;
    readonly runtime: TriggerRuntimeSnapshot;
    readonly causal: CausalTraceSnapshot;
}
interface Bundle {
    readonly runtime: TriggerRuntime;
    readonly trace: CausalTrace;
}
interface State {
    data: GameDataCoordinator | null;
    authoring: TriggerRuntime | null;
    play: TriggerRuntime | null;
    trace: CausalTrace | null;
    workspace: ProjectWorkspace | null;
    entryId: string | null;
    mode: GameDataCoordinatorMode;
    tick: number;
    closed: boolean;
}
const states = new WeakMap<GameTriggerCoordinator, State>(), id = (value: number): string => value.toString(16).padStart(32, "0");
function requireCoordinator(owner: GameTriggerCoordinator): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.data === null || state.authoring === null || state.trace === null || state.workspace === null
        || !Object.isFrozen(owner))
        throw new TypeError("game-trigger coordinator is closed or foreign");
    return state;
}
function createDefaultBundle(): Bundle {
    const program = createTriggerProgram(Object.freeze([
        Object.freeze({ id: id(0x101), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
        Object.freeze({ id: id(0x102), readKeys: Object.freeze([0]), instantDependencies: Object.freeze([]) }),
    ]), 4), trace = createCausalTrace(4096, 262144);
    try {
        const numeric = (comparison: "le" | "eq", value: number) => Object
            .freeze({ kind: "numeric", key: 0, comparison, value }), objective = (state: "failed") => Object.freeze({ kind: "objective", objective: 0,
            state }), intent = (kind: "event" | "ending", identity: number) => Object.freeze({ kind, id: id(identity), value: 0 }), rules = Object.freeze([
            Object.freeze({ id: id(0x101), conditions: Object.freeze([numeric("le", 25)]), root: 0,
                effects: Object.freeze([intent("event", 0x301)]), rearm: "once" as const, cooldownTicks: 0 }),
            Object.freeze({ id: id(0x102), conditions: Object.freeze([numeric("eq", 0)]), root: 0,
                effects: Object.freeze([objective("failed"), intent("ending", 0x302)]), rearm: "once" as const, cooldownTicks: 0 }),
        ]), objectives = Object.freeze([Object
                .freeze({ id: id(0x201), initialState: "active" as const })]), runtime = createTriggerRuntime(program, rules, objectives, 8, 64, 64, 16, trace);
        return Object.freeze({ runtime, trace });
    }
    catch (error) {
        destroyCausalTrace(trace);
        throw error;
    }
    finally {
        destroyTriggerProgram(program);
    }
}
function activeRuntime(state: State): TriggerRuntime { return state.mode === "edit" ? state.authoring! : state.play!; }
/** AX-APP-089 */
export function createGameTriggerCoordinator(data: GameDataCoordinator, workspace: ProjectWorkspace): GameTriggerCoordinator {
    if (typeof data !== "object" || data === null || data.closed)
        throw new TypeError("game-data coordinator is invalid");
    const bundle = createDefaultBundle();
    let saved: ReturnType<typeof copyWorkspaceTriggerState> = null;
    let tick = 0;
    try {
        saved = copyWorkspaceTriggerState(workspace);
        if (saved !== null)
            tick = Math.max(0, restoreTriggerRuntimeState(bundle.runtime, saved.bytes).lastTick);
    }
    catch (error) {
        destroyTriggerRuntime(bundle.runtime);
        destroyCausalTrace(bundle.trace);
        throw error;
    }
    const state: State = { data, authoring: bundle.runtime, play: null, trace: bundle.trace, workspace,
        entryId: saved?.entryId ?? null, mode: "edit", tick, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { mode: { enumerable: true, get: () => state.mode },
        closed: { enumerable: true, get: () => state.closed } })) as GameTriggerCoordinator;
    states.set(facade, state);
    return facade;
}
/** AX-APP-090 */
export function setGameTriggerCoordinatorMode(owner: GameTriggerCoordinator, mode: GameDataCoordinatorMode): GameDataCoordinatorMode {
    const state = requireCoordinator(owner);
    if (mode !== "edit" && mode !== "play" && mode !== "paused")
        throw new TypeError("game-trigger mode is invalid");
    if (mode === "edit") {
        if (state.play !== null)
            destroyTriggerRuntime(state.play);
        state.play = null;
        state.mode = "edit";
        return mode;
    }
    if (state.mode === "edit")
        state.play = forkTriggerRuntime(state.authoring!);
    state.mode = mode;
    return mode;
}
/** AX-APP-091 */
export function publishGameTriggerStatChange(owner: GameTriggerCoordinator, stat: GameDataCoordinatorStat, _canonicalValue: number): TriggerCascadeReceipt {
    const state = requireCoordinator(owner);
    if (state.tick === Number.MAX_SAFE_INTEGER)
        throw new RangeError("game-trigger tick is exhausted");
    state.tick += 1;
    try {
        return executeGameDataCoordinatorTriggers(state.data!, activeRuntime(state), Object.freeze([stat]), state.tick);
    }
    catch (error) {
        state.tick -= 1;
        throw error;
    }
}
/** AX-APP-092 */
export function readGameTriggerCoordinatorSnapshot(owner: GameTriggerCoordinator): GameTriggerCoordinatorSnapshot {
    const state = requireCoordinator(owner);
    return Object.freeze({ mode: state.mode, runtime: readTriggerRuntimeSnapshot(activeRuntime(state)), causal: readCausalTraceSnapshot(state.trace!) });
}
/** AX-APP-290 */
export function readGameTriggerObjectiveState(owner: GameTriggerCoordinator, objectiveId: string): ObjectiveState {
    return readTriggerObjectiveState(activeRuntime(requireCoordinator(owner)), objectiveId);
}
/** AX-APP-291 */
export function setGameTriggerObjectiveState(owner: GameTriggerCoordinator, objectiveId: string, value: ObjectiveState): void {
    setTriggerObjectiveState(activeRuntime(requireCoordinator(owner)), objectiveId, value);
}
/** AX-APP-093 */
export function resetGameTriggerCoordinatorProject(owner: GameTriggerCoordinator, workspace: ProjectWorkspace): void {
    const state = requireCoordinator(owner), candidate = createDefaultBundle(), saved = copyWorkspaceTriggerState(workspace);
    let tick = 0;
    try {
        if (saved !== null)
            tick = Math.max(0, restoreTriggerRuntimeState(candidate.runtime, saved.bytes).lastTick);
    }
    catch (error) {
        destroyTriggerRuntime(candidate.runtime);
        destroyCausalTrace(candidate.trace);
        throw error;
    }
    const priorAuthoring = state.authoring, priorPlay = state.play, priorTrace = state.trace;
    state.authoring = candidate.runtime;
    state.play = null;
    state.trace = candidate.trace;
    state.workspace = workspace;
    state.entryId = saved?.entryId ?? null;
    state.mode = "edit";
    state.tick = tick;
    if (priorPlay !== null)
        destroyTriggerRuntime(priorPlay);
    destroyTriggerRuntime(priorAuthoring!);
    destroyCausalTrace(priorTrace!);
}
/** AX-APP-098 */
export async function persistGameTriggerCoordinator(owner: GameTriggerCoordinator, nowMs: number): Promise<unknown> {
    const state = requireCoordinator(owner);
    if (state.mode !== "edit" || !Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > 281474976710655)
        throw new RangeError("game-trigger coordinator persistence input is invalid");
    const workspace = state.workspace!, entryId = state.entryId ?? generateWorkspaceProjectId(workspace,
    nowMs), commandId = generateWorkspaceProjectId(workspace, nowMs), bytes = encodeTriggerRuntimeState(state.authoring!);
    const receipt = await commitWorkspaceTriggerState(workspace, bytes, entryId, commandId);
    state.entryId = entryId;
    return receipt;
}
/** AX-APP-095 */
export function drainGameTriggerCoordinatorIntents(owner: GameTriggerCoordinator) { return drainTriggerIntents(activeRuntime(requireCoordinator(owner))); }
/** AX-APP-096 */
export function resetGameTriggerCoordinatorActive(owner: GameTriggerCoordinator, target: "objectives" | "triggers" | "all"): void {
    resetTriggerRuntime(activeRuntime(requireCoordinator(owner)), target);
}
/** AX-APP-094 */
export function destroyGameTriggerCoordinator(owner: GameTriggerCoordinator): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game-trigger coordinator is foreign");
    if (!state.closed) {
        if (state.play !== null)
            destroyTriggerRuntime(state.play);
        destroyTriggerRuntime(state.authoring!);
        destroyCausalTrace(state.trace!);
        state.play = null;
        state.authoring = null;
        state.trace = null;
        state.data = null;
        state.workspace = null;
        state.entryId = null;
        state.closed = true;
        state.mode = "edit";
    }
}
