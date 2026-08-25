export type SemanticActionKind = "boolean" | "scalar" | "vec2";
export interface SemanticActionDefinition {
    readonly id: string;
    readonly kind: SemanticActionKind;
}
export interface SemanticBindingDefinition {
    readonly actionId: string;
    readonly component: number;
    readonly physical: string;
    readonly scale: number;
    readonly contextRank: number;
}
export interface SemanticInputResolver {
    readonly componentCount: number;
    readonly closed: boolean;
    readonly byteLength: number;
}
export interface SemanticInputResolverSnapshot {
    readonly actionCount: number;
    readonly bindingCount: number;
    readonly componentCount: number;
    readonly tick: number;
    readonly activeContextMask: number;
    readonly remapGeneration: number;
    readonly releaseGeneration: number;
    readonly byteLength: number;
}
interface State {
    actionIds: string[] | null;
    actionOffsets: Uint16Array | null;
    actionWidths: Uint8Array | null;
    booleanComponents: Uint8Array | null;
    bindingActions: Uint16Array | null;
    bindingComponents: Uint8Array | null;
    bindingPhysical: Uint16Array | null;
    bindingScales: Float32Array | null;
    bindingContexts: Uint8Array | null;
    physicalKeys: string[] | null;
    physicalReferences: Uint16Array | null;
    physicalValues: Float32Array | null;
    previousDown: Uint8Array | null;
    chosenContexts: Int8Array | null;
    activeContextMask: number;
    tick: number;
    remapGeneration: number;
    releaseGeneration: number;
    closed: boolean;
}
const states = new WeakMap<SemanticInputResolver, State>();
function requireResolver(owner: SemanticInputResolver): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.actionIds === null || state.physicalValues === null || !Object.isFrozen(owner))
        throw new TypeError("semantic input resolver is closed or foreign");
    return state;
}
function validId(value: string): boolean { return typeof value === "string" && /^[0-9a-f]{32}$/u.test(value); }
function validPhysical(value: string): boolean {
    return typeof value === "string" && value.length >= 1 && value.length <= 64
        && !/[\u0000-\u001f\u007f]/u.test(value);
}
function bindingConflict(state: State, rank: number, action: number, component: number, physical: string, contextRank: number): boolean {
    for (let index = 0; index < state.bindingActions!.length; index += 1) {
        if (index === rank)
            continue;
        const sameContext = state.bindingContexts![index] === contextRank, key = state.physicalKeys![state.bindingPhysical![index]!]!;
        if (sameContext && key === physical && (state.bindingActions![index] !== action || state.bindingComponents![index] !== component))
            return true;
    }
    return false;
}
/** AX-INP-005 */
export function createSemanticInputResolver(actions:
readonly SemanticActionDefinition[], bindings: readonly SemanticBindingDefinition[]): SemanticInputResolver {
    if (!Array.isArray(actions) || !Object.isFrozen(actions)
        || actions.length < 1 || actions.length > 256 || !Array.isArray(bindings) || !Object.isFrozen(bindings)
        || bindings.length < 1 || bindings.length > 1024)
        throw new RangeError("semantic input definitions are invalid");
    const ids = new Map<string, number>(), actionOffsets = new Uint16Array(actions.length), actionWidths = new Uint8Array(actions.length);
    let componentCount = 0;
    for (let index = 0; index < actions.length; index += 1) {
        const action = actions[index];
        if (action === undefined || !Object.isFrozen(action) || !validId(action.id) || ids.has(action.id)
            || action.kind !== "boolean" && action.kind !== "scalar" && action.kind !== "vec2")
            throw new RangeError("semantic action is invalid");
        ids.set(action.id, index);
        actionOffsets[index] = componentCount;
        const width = action.kind === "vec2" ? 2 : 1;
        actionWidths[index] = width;
        componentCount += width;
    }
    const booleanComponents = new Uint8Array(componentCount),
    bindingActions = new Uint16Array(bindings.length), bindingComponents = new Uint8Array(bindings.length), bindingPhysical = new Uint16Array(bindings
        .length), bindingScales = new Float32Array(bindings.length), bindingContexts = new Uint8Array(bindings.length), physicalKeys: string[] = [],
        physicalRanks = new Map<string, number>(), physicalReferences = new Uint16Array(bindings.length), physicalValues = new Float32Array(bindings
        .length), previousDown = new Uint8Array(componentCount), chosenContexts = new Int8Array(componentCount), conflicts = new Set<string>();
    for (let index = 0; index < actions.length; index += 1)
        if (actions[index]!.kind === "boolean")
            booleanComponents[actionOffsets[index]!] = 1;
    for (let index = 0; index < bindings.length; index += 1) {
        const binding = bindings[index], action = binding === undefined ? undefined
            : ids.get(binding.actionId);
        if (binding === undefined || !Object.isFrozen(binding) || action === undefined
            || !Number.isInteger(binding.component) || binding.component < 0 || binding.component >= actionWidths[action]!
            || !validPhysical(binding.physical) || !Number.isFinite(binding.scale) || binding.scale === 0 || binding.scale < -4 || binding.scale > 4
            || !Number.isInteger(binding.contextRank) || binding.contextRank < 0 || binding.contextRank > 31)
            throw new RangeError("semantic binding is invalid");
        const physicalConflict = `${binding.physical}:${binding.contextRank}`;
        if (conflicts.has(physicalConflict))
            throw new RangeError("semantic binding conflict");
        conflicts.add(physicalConflict);
        let physical = physicalRanks.get(binding.physical);
        if (physical === undefined) {
            physical = physicalKeys.length;
            physicalKeys.push(binding.physical);
            physicalRanks.set(binding.physical, physical);
        }
        bindingActions[index] = action;
        bindingComponents[index] = binding.component;
        bindingPhysical[index] = physical;
        bindingScales[index] = Math.fround(binding.scale);
        bindingContexts[index] = binding.contextRank;
        physicalReferences[physical] = physicalReferences[physical]! + 1;
    }
    let state: State;
    const bytes = actionOffsets.byteLength + actionWidths.byteLength + booleanComponents.byteLength + bindingActions.byteLength
        + bindingComponents.byteLength + bindingPhysical.byteLength + bindingScales.byteLength + bindingContexts.byteLength
        + physicalReferences.byteLength + physicalValues.byteLength + previousDown.byteLength + chosenContexts.byteLength;
    const owner = Object.freeze(Object.defineProperties({}, { componentCount: { enumerable: true, value: componentCount },
        closed: { enumerable: true, get: () => state.closed }, byteLength: { enumerable: true, get: () => state.closed ? 0 : bytes }
    })) as SemanticInputResolver;
    state = { actionIds: actions.map(action => action.id), actionOffsets, actionWidths, booleanComponents,
        bindingActions, bindingComponents, bindingPhysical, bindingScales, bindingContexts, physicalKeys, physicalReferences, physicalValues,
        previousDown, chosenContexts, activeContextMask: 1, tick: -1, remapGeneration: 0, releaseGeneration: 0, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-INP-006 */
export function captureSemanticPhysical(owner: SemanticInputResolver, physical: string, value: number): boolean {
    const state = requireResolver(owner);
    if (!validPhysical(physical) || !Number.isFinite(value) || value < -1 || value > 1)
        throw new RangeError("semantic physical input is invalid");
    const rank = state.physicalKeys!.indexOf(physical);
    if (rank < 0 || state.physicalReferences![rank] === 0)
        return false;
    state.physicalValues![rank] = Math.abs(value) < 1e-6 ? 0 : Math.fround(value);
    return true;
}
/** AX-INP-007 */
export function setSemanticContext(owner: SemanticInputResolver, contextRank: number, active: boolean): void {
    const state = requireResolver(owner);
    if (!Number.isInteger(contextRank) || contextRank < 0 || contextRank > 31 || typeof active !== "boolean" || contextRank === 0 && !active)
        throw new RangeError("semantic context is invalid");
    const bit = 2 ** contextRank;
    state.activeContextMask = (active ? state.activeContextMask | bit : state.activeContextMask & ~bit) >>> 0;
}
/** AX-INP-008 */
export function remapSemanticBinding(owner: SemanticInputResolver, bindingRank: number, physical: string, scale: number, contextRank: number): void {
    const state = requireResolver(owner);
    if (!Number.isInteger(bindingRank) || bindingRank < 0 || bindingRank >= state.bindingActions!.length
        || !validPhysical(physical) || !Number.isFinite(scale) || scale === 0 || scale < -4 || scale > 4 || !Number.isInteger(contextRank)
        || contextRank < 0 || contextRank
        > 31 || bindingConflict(state, bindingRank, state.bindingActions![bindingRank]!, state.bindingComponents![bindingRank]!, physical, contextRank))
        throw new RangeError("semantic remap is invalid");
    const oldPhysical = state.bindingPhysical![bindingRank]!, oldKey = state.physicalKeys![oldPhysical]!;
    if (oldKey === physical && state.bindingScales![bindingRank] === Math.fround(scale) && state.bindingContexts![bindingRank] === contextRank)
        return;
    let nextPhysical = state.physicalKeys!.indexOf(physical);
    if (nextPhysical < 0) {
        nextPhysical = state.physicalReferences![oldPhysical] === 1 ? oldPhysical : state.physicalReferences!.findIndex(value => value === 0);
        if (nextPhysical < 0)
            throw new RangeError("semantic physical capacity is exhausted");
        state.physicalKeys![nextPhysical] = physical;
        state.physicalValues![nextPhysical] = 0;
    }
    state.physicalReferences![oldPhysical] = state.physicalReferences![oldPhysical]! - 1;
    state.physicalReferences![nextPhysical] = state.physicalReferences![nextPhysical]! + 1;
    state.bindingPhysical![bindingRank] = nextPhysical;
    state.bindingScales![bindingRank] = Math.fround(scale);
    state.bindingContexts![bindingRank] = contextRank;
    state.remapGeneration += 1;
}
/** AX-INP-009 */
export function releaseAllSemanticPhysical(owner: SemanticInputResolver): void {
    const state = requireResolver(owner);
    state.physicalValues!.fill(0);
    state.releaseGeneration += 1;
}
/** AX-INP-010 */
export function writeSemanticInputSnapshot(owner: SemanticInputResolver, tick: number, values: Float32Array, pressed: Uint8Array, released: Uint8Array): void {
    const state = requireResolver(owner), count = owner.componentCount;
    if (!Number.isSafeInteger(tick) || tick < 0 || tick <= state.tick || !(values instanceof Float32Array) || values.length !== count
        || !(pressed instanceof Uint8Array) || pressed.length !== count || !(released instanceof Uint8Array) || released.length !== count)
        throw new RangeError("semantic snapshot output is invalid");
    values.fill(0);
    pressed.fill(0);
    released.fill(0);
    const chosen = state.chosenContexts!;
    chosen.fill(-1);
    for (let rank = 0; rank < state.bindingActions!.length; rank += 1) {
        const context = state.bindingContexts![rank]!;
        if ((state.activeContextMask & 2 ** context) === 0)
            continue;
        const component = state.actionOffsets![state.bindingActions![rank]!]!
            + state.bindingComponents![rank]!;
        if (context < chosen[component]!)
            continue;
        if (context > chosen[component]!) {
            chosen[component] = context;
            values[component] = 0;
        }
        const candidate = state.physicalValues![state.bindingPhysical![rank]!]! * state.bindingScales![rank]!;
        const combined = values[component]! + candidate;
        values[component] = Math.abs(combined) < 1e-6 ? 0 : Math.max(-1, Math.min(1, combined));
    }
    for (let component = 0; component < count; component += 1) {
        if (state.booleanComponents![component] === 0)
            continue;
        const down = Math.abs(values[component]!) >= .5 ? 1 : 0, previous = state.previousDown![component]!;
        values[component] = down;
        pressed[component] = down !== 0 && previous === 0 ? 1 : 0;
        released[component] = down === 0 && previous !== 0 ? 1 : 0;
        state.previousDown![component] = down;
    }
    state.tick = tick;
}
/** AX-INP-011 */
export function readSemanticInputSnapshot(owner: SemanticInputResolver): SemanticInputResolverSnapshot {
    const state = requireResolver(owner);
    return Object.freeze({ actionCount: state.actionIds!.length, bindingCount: state.bindingActions!.length, componentCount: owner.componentCount,
        tick: state.tick, activeContextMask: state.activeContextMask, remapGeneration: state.remapGeneration,
        releaseGeneration: state.releaseGeneration, byteLength: owner.byteLength });
}
/** AX-INP-012 */
export function destroySemanticInputResolver(owner: SemanticInputResolver): void {
    const state = states.get(owner);
    if (state === undefined
        || !Object.isFrozen(owner))
        throw new TypeError("semantic input resolver is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.actionIds = null;
    state.actionOffsets = null;
    state.actionWidths = null;
    state.booleanComponents = null;
    state.bindingActions = null;
    state.bindingComponents = null;
    state.bindingPhysical = null;
    state.bindingScales = null;
    state.bindingContexts = null;
    state.physicalKeys = null;
    state.physicalReferences = null;
    state.physicalValues = null;
    state.previousDown = null;
    state.chosenContexts = null;
}
