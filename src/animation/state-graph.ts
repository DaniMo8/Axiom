export type AnimationParameterValue = boolean | number;
export interface AnimationStateDefinition {
    readonly id: string;
    readonly clipId: string;
}
export interface AnimationTransitionDefinition {
    readonly id: string;
    readonly from: string;
    readonly to: string;
    readonly priority: number;
    readonly parameter: string;
    readonly operator: "equals" | "greater" | "less";
    readonly value: AnimationParameterValue;
    readonly blendSeconds: number;
}
export interface AnimationStateGraphDefinition {
    readonly version: 1;
    readonly initialState: string;
    readonly parameters: Readonly<Record<string, AnimationParameterValue>>;
    readonly states: readonly AnimationStateDefinition[];
    readonly transitions: readonly AnimationTransitionDefinition[];
}
export interface AnimationStateGraph {
    readonly stateCount: number;
    readonly transitionCount: number;
}
export interface AnimationStateRuntime {
    readonly generation: number;
    readonly closed: boolean;
}
export interface AnimationStateTransitionReceipt {
    readonly changed: boolean;
    readonly sourceState: string;
    readonly targetState: string;
    readonly clipId: string;
    readonly blendSeconds: number;
}
interface GraphState {
    definition: AnimationStateGraphDefinition;
    transitions: Map<string, readonly AnimationTransitionDefinition[]>;
}
interface RuntimeState {
    graph: GraphState;
    current: string;
    parameters: Record<string, AnimationParameterValue>;
    generation: number;
    closed: boolean;
}
const graphs = new WeakMap<AnimationStateGraph, GraphState>(), runtimes = new WeakMap<AnimationStateRuntime, RuntimeState>();
const name = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u, durable = /^[0-9a-f]{32}$/u;
function requireRuntime(owner: AnimationStateRuntime): RuntimeState {
    const state = runtimes.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("animation state runtime is closed or foreign");
    return state;
}
/** AX-AGR-001 */
export function compileAnimationStateGraph(definition: AnimationStateGraphDefinition): AnimationStateGraph {
    if (!Object.isFrozen(definition) || definition.version !== 1 || !name.test(definition.initialState) || !Object.isFrozen(definition.parameters)
        || !Object.isFrozen(definition.states) || definition.states.length < 1 || definition.states.length > 256
        || !Object.isFrozen(definition.transitions) || definition.transitions.length > 4096)
        throw new RangeError("animation state graph is invalid");
    const states = new Set<string>(), clips = new Map<string, string>();
    for (const state of definition.states) {
        if (!Object.isFrozen(state) || !name.test(state.id) || !durable.test(state.clipId) || states.has(state.id))
            throw new TypeError("animation state is invalid");
        states.add(state.id);
        clips.set(state.id, state.clipId);
    }
    if (!states.has(definition.initialState))
        throw new RangeError("initial animation state is missing");
    const parameters: Record<string, AnimationParameterValue> = {};
    for (const [id, value] of Object.entries(definition.parameters)) {
        const invalid = !name.test(id) || typeof value !== "boolean"
            && (typeof value !== "number" || !Number.isFinite(value));
        if (invalid)
            throw new TypeError("animation parameter is invalid");
        parameters[id] = value;
    }
    const transitions = new Map<string, AnimationTransitionDefinition[]>(), transitionIds = new Set<string>();
    for (const transition of definition.transitions) {
        if (!Object.isFrozen(transition) || !durable.test(transition.id) || transitionIds.has(transition.id)
            || !states.has(transition.from) || !states.has(transition.to) || transition.from === transition.to || !Number.isSafeInteger(transition.priority)
            || transition.priority < -1000000 || transition.priority > 1000000 || !(transition.parameter in parameters)
            || !["equals", "greater", "less"].includes(transition.operator) || !Number.isFinite(transition.blendSeconds)
            || transition.blendSeconds < 0 || transition.blendSeconds > 60 || typeof transition.value !== typeof parameters[transition.parameter])
            throw new TypeError("animation transition is invalid");
        transitionIds.add(transition.id);
        const list = transitions.get(transition.from) ?? [];
        list.push(Object.freeze({ ...transition }));
        transitions.set(transition.from, list);
    }
    for (const list of transitions.values())
        list.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
    const owned = Object.freeze({ version: 1 as const, initialState: definition.initialState, parameters: Object.freeze(parameters),
        states: Object.freeze(definition.states.map(value => Object.freeze({ ...value }))),
        transitions: Object.freeze(definition.transitions.map(value => Object.freeze({ ...value }))) });
    const state: GraphState = { definition: owned, transitions }, facade = Object.freeze({ stateCount: states.size,
        transitionCount: transitionIds.size });
    graphs.set(facade, state);
    return facade;
}
/** AX-AGR-002 */
export function createAnimationStateRuntime(graph: AnimationStateGraph): AnimationStateRuntime {
    const source = graphs.get(graph);
    if (source === undefined || !Object.isFrozen(graph))
        throw new TypeError("animation state graph is foreign");
    const state: RuntimeState = { graph: source, current: source.definition.initialState, parameters: { ...source.definition.parameters },
        generation: 0, closed: false }, facade = Object.freeze(Object.defineProperties({}, { generation: { enumerable: true,
            get: () => state.generation }, closed: { enumerable: true, get: () => state.closed } })) as AnimationStateRuntime;
    runtimes.set(facade, state);
    return facade;
}
/** AX-AGR-003 */
export function setAnimationStateParameter(owner: AnimationStateRuntime, id: string, value: AnimationParameterValue): void {
    const state = requireRuntime(owner);
    if (!(id in state.parameters) || typeof value !== typeof state.parameters[id] || typeof value === "number" && !Number.isFinite(value))
        throw new TypeError("animation parameter assignment is invalid");
    state.parameters[id] = value;
    state.generation += 1;
}
/** AX-AGR-004 */
export function evaluateAnimationState(owner: AnimationStateRuntime): AnimationStateTransitionReceipt {
    const state = requireRuntime(owner), source = state.current;
    const selected = (state.graph.transitions.get(source) ?? []).find(transition => {
        const value = state.parameters[transition.parameter]!;
        if (transition.operator === "equals")
            return value === transition.value;
        return transition.operator === "greater" ? value > transition.value : value < transition.value;
    });
    if (selected !== undefined) {
        state.current = selected.to;
        state.generation += 1;
    }
    const target = selected?.to ?? source, clip = state.graph.definition.states.find(value => value.id === target)!.clipId;
    return Object.freeze({ changed: selected !== undefined, sourceState: source, targetState: target, clipId: clip,
        blendSeconds: selected?.blendSeconds ?? 0 });
}
/** AX-AGR-005 */
export function readAnimationStateSnapshot(owner: AnimationStateRuntime): Readonly<{
    state: string;
    parameters: Readonly<Record<string, AnimationParameterValue>>;
    generation: number;
}> {
    const state = requireRuntime(owner);
    return Object.freeze({ state: state.current, parameters: Object.freeze({ ...state.parameters }), generation: state.generation });
}
/** AX-AGR-006 */
export function destroyAnimationStateRuntime(owner: AnimationStateRuntime): void {
    const state = runtimes.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("animation state runtime is foreign");
    state.parameters = {};
    state.closed = true;
}
/** AX-AGR-007 */
export function bridgeAnimationStateToClipPlayer(owner: AnimationStateRuntime,
clipCatalog: Readonly<Record<string, number>>, transition: (clipIndex: number, blendSeconds: number) => void): AnimationStateTransitionReceipt {
    if (!Object.isFrozen(clipCatalog) || typeof transition !== "function")
        throw new TypeError("animation clip bridge input is invalid");
    const receipt = evaluateAnimationState(owner), clipIndex = clipCatalog[receipt.clipId];
    if (clipIndex === undefined || !Number.isSafeInteger(clipIndex) || clipIndex < 0 || clipIndex > 65535)
        throw new RangeError("animation state clip is unresolved");
    if (receipt.changed)
        transition(clipIndex, receipt.blendSeconds);
    return receipt;
}
