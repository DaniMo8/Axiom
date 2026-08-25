import { allocateAiAgent, createAiScheduler, createAiStateProgram, destroyAiScheduler, destroyAiStateProgram,
publishAiEvent, readAiSchedulerSnapshot, serviceAiScheduler, type AiScheduler, type AiStateProgram } from "../ai/ai-state-scheduler.ts";
import { allocatePerceptionCandidate,
collectPerceptionRequests, createPerceptionScheduler, destroyPerceptionScheduler, type PerceptionScheduler } from "../ai/perception-scheduler.ts";
import { createNavigationMesh, createNavigationWorld, createNavigationWorldQuery, destroyNavigationMesh, destroyNavigationQuery,
destroyNavigationWorld, findNavigationPath, type NavigationMesh, type NavigationQuery, type NavigationWorld } from "../ai/navigation-mesh.ts";
export type GameAiEvent = "none" | "alert" | "calm" | "defeated";
export type GameAiState = string;
export interface GameAiCoordinator {
    readonly tick: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface GameAiCoordinatorSnapshot {
    readonly state: GameAiState;
    readonly tick: number;
    readonly generation: number;
    readonly patrolWaypoint: number;
    readonly corridorCount: number;
    readonly pathStatus: string;
    readonly perceptionRequests: number;
    readonly schedulingBudget: number;
    readonly activeTask: string;
    readonly blackboard: Readonly<Record<string, boolean | number | string>>;
    readonly ownedBytes: number;
}
interface State {
    program: AiStateProgram | null;
    scheduler: AiScheduler | null;
    perception: PerceptionScheduler | null;
    sourceMesh: NavigationMesh | null;
    world: NavigationWorld | null;
    query: NavigationQuery | null;
    agentHandle: number;
    perceptionHandle: number;
    path: Uint32Array | null;
    perceptionOutput: Float64Array | null;
    tick: number;
    generation: number;
    patrolWaypoint: number;
    corridorCount: number;
    pathStatus: string;
    perceptionRequests: number;
    schedulingBudget: number;
    activeTask: string;
    blackboardKey: string;
    stateLabels: Map<string, string>;
    closed: boolean;
}
const states = new WeakMap<GameAiCoordinator, State>(), id = (value: number): string => value.toString(16).padStart(32, "0");
const stateNames = new Map([[id(0x503), "Patrol"], [id(0x504), "Chase"], [id(0x505), "Dead"]] as const);
function requireCoordinator(owner: GameAiCoordinator): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.scheduler === null || state.query === null || !Object.isFrozen(owner))
        throw new TypeError("game AI coordinator is closed or foreign");
    return state;
}
function createDefaultProgram(): AiStateProgram {
    const definition = (value: number, parent: number, initialChild = -1) => Object.freeze({ id: id(value), parent, initialChild }), transition
    = (value: number, source: number, target: number, eventKind: number) => Object.freeze({ id: id(value), source, target, eventKind, priority: 0 });
    return createAiStateProgram(Object.freeze([definition(0x501, -1, 1), definition(0x502, 0, 2), definition(0x503, 1),
        definition(0x504, 1), definition(0x505, 0)]), Object.freeze([transition(0x601, 1, 3, 0),
        transition(0x602, 3, 2, 1), transition(0x603, 0, 4, 2)]), 3);
}
function createDefaultNavigation(): NavigationMesh {
    const node = (value: number, x: number, z: number) => Object.freeze({ id: id(value),
        x, y: 0, z, tile: 0, tileGeneration: 1 }), edge = (source: number, target: number) => Object.freeze({ source, target, cost: 10, offMesh: false });
    return createNavigationMesh(Object.freeze([node(0x701, 0, 0), node(0x702, 10, 0), node(0x703,
    10, 10), node(0x704, 0, 10)]), Object.freeze([edge(0, 1), edge(1, 0), edge(1, 2), edge(2, 1), edge(2, 3), edge(3, 2), edge(3, 0), edge(0, 3)]), 1);
}
/** AX-APP-099 */
export function createGameAiCoordinator(): GameAiCoordinator {
    let program: AiStateProgram | null = null, scheduler: AiScheduler | null = null, perception: PerceptionScheduler
    | null = null, sourceMesh: NavigationMesh | null = null, world: NavigationWorld | null = null, query: NavigationQuery | null = null;
    try {
        program = createDefaultProgram();
        scheduler = createAiScheduler(program, 16, 64, 4);
        const agentHandle = allocateAiAgent(scheduler, id(0x801));
        perception = createPerceptionScheduler(16, 4, 3);
        const perceptionHandle = allocatePerceptionCandidate(perception, id(0x901), true, 65535, 0);
        sourceMesh = createDefaultNavigation();
        world = createNavigationWorld(sourceMesh);
        query = createNavigationWorldQuery(world, 4).query;
        const state: State = { program, scheduler, perception, sourceMesh, world, query, agentHandle, perceptionHandle,
            path: new Uint32Array(4), perceptionOutput: new Float64Array(4), tick: 0, generation: 0, patrolWaypoint: 0,
            corridorCount: 0, pathStatus: "unreachable", perceptionRequests: 0, schedulingBudget: 4,
            activeTask: "patrol", blackboardKey: "agent.mode",
            stateLabels: new Map(stateNames), closed: false };
        const facade = Object.freeze(Object.defineProperties({}, { tick: { enumerable: true, get: () => state.tick },
            generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed } })) as GameAiCoordinator;
        states.set(facade, state);
        return facade;
    }
    catch (error) {
        if (query !== null)
            destroyNavigationQuery(query);
        if (world !== null)
            destroyNavigationWorld(world);
        if (sourceMesh !== null)
            destroyNavigationMesh(sourceMesh);
        if (perception !== null)
            destroyPerceptionScheduler(perception);
        if (scheduler !== null)
            destroyAiScheduler(scheduler);
        if (program !== null)
            destroyAiStateProgram(program);
        throw error;
    }
}
function activeState(state: State): GameAiState {
    const snapshot = readAiSchedulerSnapshot(state.scheduler!), name = state.stateLabels.get(snapshot.agents[0]!.stateId);
    if (name === undefined)
        throw new Error("game AI state is unknown");
    return name;
}
/** AX-APP-100 */
export function advanceGameAiCoordinator(owner: GameAiCoordinator, event: GameAiEvent, tick: number): GameAiCoordinatorSnapshot {
    const state = requireCoordinator(owner);
    if ((event !== "none" && event !== "alert" && event !== "calm" && event !== "defeated") || !Number.isSafeInteger(tick)
        || tick <= state.tick || tick > Number.MAX_SAFE_INTEGER)
        throw new RangeError("game AI advance input is invalid");
    if (event !== "none")
        publishAiEvent(state.scheduler!, state.agentHandle, event === "alert" ? 0 : event === "calm" ? 1 : 2, tick);
    serviceAiScheduler(state.scheduler!, tick, state.schedulingBudget);
    const mode = activeState(state), requests = collectPerceptionRequests(state.perception!, tick, 4, state.perceptionOutput!);
    let corridorCount = state.corridorCount, pathStatus = state.pathStatus, patrolWaypoint = state.patrolWaypoint;
    if (mode === "Patrol") {
        const start = id(0x701 + patrolWaypoint),
        next = (patrolWaypoint + 1) % 4, end = id(0x701 + next), receipt = findNavigationPath(state.query!, start, end, 4, state.path!);
        corridorCount = receipt.corridorCount;
        pathStatus = receipt.status;
        patrolWaypoint = next;
    }
    else if (mode === "Dead") {
        corridorCount = 0;
        pathStatus = "unreachable";
    }
    state.tick = tick;
    state.generation += 1;
    state.perceptionRequests = requests;
    state.corridorCount = corridorCount;
    state.pathStatus = pathStatus;
    state.patrolWaypoint = patrolWaypoint;
    return readGameAiCoordinatorSnapshot(owner);
}
/** AX-APP-355 */
export function replaceGameAiCoordinatorAuthoredProgram(owner: GameAiCoordinator,
rootStateId: string, actionStateId: string, transitionId: string, activeTask = "patrol", blackboardKey = "agent.mode"): GameAiCoordinatorSnapshot {
    const state = requireCoordinator(owner);
    let program: AiStateProgram | null = null, scheduler: AiScheduler | null = null;
    if (!/^(?:patrol|navigate|perceive|interact|combat)$/u.test(activeTask)
        || !/^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u.test(blackboardKey))
        throw new RangeError("authored AI task is invalid");
    try {
        program = createAiStateProgram(Object.freeze([Object.freeze({ id: rootStateId, parent: -1, initialChild: 1 }),
            Object.freeze({ id: actionStateId, parent: 0, initialChild: -1 })]), Object.freeze([Object.freeze({
                id: transitionId, source: 1, target: 1, eventKind: 0, priority: 0
            })]), 1);
        scheduler = createAiScheduler(program, 16, 64, 4);
        const agentHandle = allocateAiAgent(scheduler, id(0x801));
        const priorProgram = state.program!, priorScheduler = state.scheduler!;
        state.program = program;
        state.scheduler = scheduler;
        state.agentHandle = agentHandle;
        state.stateLabels = new Map([[actionStateId, actionStateId]]);
        state.generation += 1;
        state.activeTask = activeTask;
        state.blackboardKey = blackboardKey;
        program = null;
        scheduler = null;
        destroyAiScheduler(priorScheduler);
        destroyAiStateProgram(priorProgram);
        return readGameAiCoordinatorSnapshot(owner);
    }
    catch (error) {
        if (scheduler !== null)
            destroyAiScheduler(scheduler);
        if (program !== null)
            destroyAiStateProgram(program);
        throw error;
    }
}
/** AX-APP-101 */
export function readGameAiCoordinatorSnapshot(owner: GameAiCoordinator): GameAiCoordinatorSnapshot {
    const state = requireCoordinator(owner), ownedBytes = state.program!.byteLength + state.scheduler!.byteLength + state.perception!.byteLength
        + state.sourceMesh!.byteLength + state.world!.byteLength + state.query!.byteLength + state.path!.byteLength + state.perceptionOutput!.byteLength;
    return Object.freeze({ state: activeState(state), tick: state.tick, generation: state.generation, patrolWaypoint: state.patrolWaypoint,
        corridorCount: state.corridorCount, pathStatus: state.pathStatus, perceptionRequests: state.perceptionRequests,
        schedulingBudget: state.schedulingBudget, activeTask: state.activeTask,
        blackboard: Object.freeze({ [state.blackboardKey]: activeState(state), "agent.perceptionRequests": state.perceptionRequests }), ownedBytes });
}
/** AX-APP-380 */
export function setGameAiCoordinatorSchedulingBudget(owner: GameAiCoordinator, budget: number): GameAiCoordinatorSnapshot {
    const state = requireCoordinator(owner);
    if (!Number.isInteger(budget) || budget < 1 || budget > 64)
        throw new RangeError("game AI scheduling budget is invalid");
    state.schedulingBudget = budget;
    state.generation += 1;
    return readGameAiCoordinatorSnapshot(owner);
}
function releaseState(state: State): void {
    destroyNavigationQuery(state.query!);
    destroyNavigationWorld(state.world!);
    destroyNavigationMesh(state.sourceMesh!);
    destroyPerceptionScheduler(state.perception!);
    destroyAiScheduler(state.scheduler!);
    destroyAiStateProgram(state.program!);
    state.query = null;
    state.world = null;
    state.sourceMesh = null;
    state.perception = null;
    state.scheduler = null;
    state.program = null;
    state.path = null;
    state.perceptionOutput = null;
}
/** AX-APP-106 */
export function resetGameAiCoordinatorProject(owner: GameAiCoordinator): void {
    const state = requireCoordinator(owner), candidateFacade = createGameAiCoordinator(), candidate = states.get(candidateFacade)!;
    const prior = { ...state };
    state.program = candidate.program;
    state.scheduler = candidate.scheduler;
    state.perception = candidate.perception;
    state.sourceMesh = candidate.sourceMesh;
    state.world = candidate.world;
    state.query = candidate.query;
    state.agentHandle = candidate.agentHandle;
    state.perceptionHandle = candidate.perceptionHandle;
    state.path = candidate.path;
    state.perceptionOutput = candidate.perceptionOutput;
    state.tick = 0;
    state.generation += 1;
    state.patrolWaypoint = 0;
    state.corridorCount = 0;
    state.pathStatus = "unreachable";
    state.perceptionRequests = 0;
    state.schedulingBudget = 4;
    state.activeTask = candidate.activeTask;
    state.blackboardKey = candidate.blackboardKey;
    candidate.program = null;
    candidate.scheduler = null;
    candidate.perception = null;
    candidate.sourceMesh = null;
    candidate.world = null;
    candidate.query = null;
    candidate.path = null;
    candidate.perceptionOutput = null;
    candidate.closed = true;
    releaseState(prior);
}
/** AX-APP-102 */
export function destroyGameAiCoordinator(owner: GameAiCoordinator): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("game AI coordinator is foreign");
    if (!state.closed) {
        releaseState(state);
        state.closed = true;
    }
}
