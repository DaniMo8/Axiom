import { createAiStateProgram, destroyAiStateProgram, type AiStateProgram } from "../ai/ai-state-scheduler.ts";
import { compileAuthoredAiBindings, destroyAuthoredAiBindings, type AuthoredAiBindings } from "../ai/authored-ai-bindings.ts";
import { replaceGameAiCoordinatorAuthoredProgram, type GameAiCoordinator } from "./game-ai-coordinator.ts";
export interface AiGraphUi {
    readonly stateCount: number;
    readonly closed: boolean;
}
export interface AiGraphDraft {
    readonly rootStateId: string;
    readonly actionStateId: string;
    readonly transitionId: string;
    readonly blackboardKey: string;
    readonly perceptionChannel: string;
    readonly navigationTargetId: string | null;
    readonly patrolWaypointIds: readonly string[];
    readonly task: "patrol" | "navigate" | "perceive" | "interact" | "combat";
}
export interface AiGraphDraftReceipt {
    readonly stateCount: number;
    readonly patrolWaypointCount: number;
    readonly navigationTargetId: string | null;
}
interface State {
    inputs: readonly HTMLInputElement[];
    button: HTMLButtonElement;
    status: HTMLOutputElement;
    task: HTMLSelectElement;
    ports: HTMLElement;
    coordinator: GameAiCoordinator;
    program: AiStateProgram | null;
    bindings: AuthoredAiBindings | null;
    click: () => void;
    closed: boolean;
}
const states = new WeakMap<AiGraphUi, State>(), key = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u, id = /^[0-9a-f]{32}$/u;
/** AX-APP-353 */
export function applyAiGraphDraft(ui: AiGraphUi, draft: AiGraphDraft): AiGraphDraftReceipt {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui) || !Object.isFrozen(draft)
        || !Object.isFrozen(draft.patrolWaypointIds) || draft.patrolWaypointIds.length > 256 || !key.test(draft.blackboardKey)
        || !key.test(draft.perceptionChannel) || draft.navigationTargetId !== null && !id.test(draft.navigationTargetId)
        || draft.patrolWaypointIds.some(value => !id.test(value)) || !["patrol", "navigate", "perceive", "interact", "combat"].includes(draft.task))
        throw new RangeError("AI graph draft is invalid");
    let program: AiStateProgram | null = null, bindings: AuthoredAiBindings | null = null;
    try {
        program = createAiStateProgram(Object.freeze([Object.freeze({ id: draft.rootStateId, parent: -1, initialChild: 1 }),
            Object.freeze({ id: draft.actionStateId, parent: 0, initialChild: -1 })]), Object.freeze([Object.freeze({
                id: draft.transitionId, source: 1, target: 1, eventKind: 0, priority: 0
            })]), 1);
        bindings = compileAuthoredAiBindings(Object.freeze([Object.freeze({ stateId: draft.actionStateId,
                blackboardKey: draft.blackboardKey, perceptionChannel: draft.perceptionChannel,
                navigationTargetId: draft.navigationTargetId, patrolWaypointIds: Object.freeze([...draft.patrolWaypointIds]) })]));
        replaceGameAiCoordinatorAuthoredProgram(state.coordinator, draft.rootStateId, draft.actionStateId, draft.transitionId, draft.task, draft.blackboardKey);
        const priorProgram = state.program, priorBindings = state.bindings;
        state.program = program;
        state.bindings = bindings;
        program = null;
        bindings = null;
        if (priorProgram !== null)
            destroyAiStateProgram(priorProgram);
        if (priorBindings !== null)
            destroyAuthoredAiBindings(priorBindings);
        return Object.freeze({ stateCount: state.program.stateCount, patrolWaypointCount: draft.patrolWaypointIds.length,
            navigationTargetId: draft.navigationTargetId });
    }
    catch (error) {
        if (program !== null)
            destroyAiStateProgram(program);
        if (bindings !== null)
            destroyAuthoredAiBindings(bindings);
        throw error;
    }
}
/** AX-APP-245 */
export function initializeAiGraphUi(root: Document, coordinator: GameAiCoordinator): AiGraphUi {
    const inputs = ["ai-state-root", "ai-state-action", "ai-transition-id", "ai-blackboard-key", "ai-perception-channel",
        "ai-navigation-target",
        "ai-patrol-waypoints"].map(name => root.getElementById(name)), button = root.getElementById("ai-graph-compile"), status
        = root.getElementById("ai-graph-status"), task = root.getElementById("ai-task-kind"), ports = root.getElementById("ai-transition-ports");
    if (coordinator.closed || inputs.some(value => !(value instanceof HTMLInputElement)) || !(button instanceof HTMLButtonElement)
        || !(status instanceof HTMLOutputElement) || !(task instanceof HTMLSelectElement) || !(ports instanceof HTMLElement))
        throw new TypeError("AI graph UI ports are invalid");
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, { stateCount: { enumerable: true,
            get: () => state.program?.stateCount ?? 0 }, closed: { enumerable: true, get: () => state.closed } })) as AiGraphUi, click = () => {
        try {
            const [rootId, actionId, transitionId, blackboard, perception, navigation, patrol] = state.inputs;
            const waypoints = Object.freeze(patrol!.value.trim() === "" ? [] : patrol!.value.split(",").map(value => value.trim()));
            const receipt = applyAiGraphDraft(owner, Object.freeze({ rootStateId: rootId!.value, actionStateId: actionId!.value,
                transitionId: transitionId!.value, blackboardKey: blackboard!.value, perceptionChannel: perception!.value,
                navigationTargetId: navigation!.value === "" ? null : navigation!.value, patrolWaypointIds: waypoints,
                task: task.value as AiGraphDraft["task"] }));
            ports.replaceChildren();
            const source = document.createElement("span"), edge = document.createElement("span"), target = document.createElement("span");
            source.dataset["port"] = "source";
            source.textContent = rootId!.value;
            edge.textContent = " → ";
            target.dataset["port"] = "target";
            target.textContent = actionId!.value;
            ports.append(source, edge, target);
            state.status.textContent = `AI graph valid · ${receipt.patrolWaypointCount} patrol waypoint${receipt.patrolWaypointCount === 1 ? "" : "s"}`;
        }
        catch (error) {
            state.status.textContent = `AI graph rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    };
    state = { inputs: inputs as HTMLInputElement[], button, status, task, ports, coordinator, program: null, bindings: null, click, closed: false };
    states.set(owner, state);
    button.addEventListener("click", click);
    return owner;
}
/** AX-APP-246 */
export function destroyAiGraphUi(ui: AiGraphUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("AI graph UI is foreign");
    if (!state.closed) {
        state.button.removeEventListener("click", state.click);
        if (state.program !== null)
            destroyAiStateProgram(state.program);
        if (state.bindings !== null)
            destroyAuthoredAiBindings(state.bindings);
        state.program = null;
        state.bindings = null;
        state.closed = true;
    }
}
