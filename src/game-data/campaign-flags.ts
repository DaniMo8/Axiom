export type CampaignFlagValue = boolean | number | string;
export type CampaignFlagBoundary = "manual" | "scene" | "campaign";
export interface CampaignFlagDefinition {
    readonly id: string;
    readonly type: "boolean" | "number" | "string";
    readonly lifetime: "global" | "campaign";
    readonly reset: CampaignFlagBoundary;
    readonly initial: CampaignFlagValue;
}
export interface CampaignFlagAuthority {
    readonly count: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface CampaignFlagSnapshot {
    readonly generation: number;
    readonly values: Readonly<Record<string, CampaignFlagValue>>;
}
export interface CampaignFlagChange {
    readonly generation: number;
    readonly tick: number;
    readonly id: string;
    readonly source: string;
    readonly oldValue: CampaignFlagValue;
    readonly newValue: CampaignFlagValue;
}
export interface CampaignFlagBranch {
    readonly id: string;
    readonly lifetime: "global" | "campaign";
    readonly value: CampaignFlagValue;
    readonly changeCount: number;
    readonly sources: readonly string[];
}
export interface CampaignFlagReference {
    readonly id: string;
    readonly sourceIds: readonly string[];
}
interface State {
    definitions: Map<string, CampaignFlagDefinition>;
    values: Map<string, CampaignFlagValue>;
    history: CampaignFlagChange[];
    historyCapacity: number;
    generation: number;
    tick: number;
    closed: boolean;
}
const states = new WeakMap<CampaignFlagAuthority, State>(), idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function requireFlags(owner: CampaignFlagAuthority): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("campaign flags are closed or foreign");
    return state;
}
function validValue(definition: CampaignFlagDefinition, value: CampaignFlagValue): boolean {
    return typeof value === definition.type
        && (typeof value !== "number" || Number.isFinite(value)) && (typeof value !== "string" || value.length <= 4096);
}
function record(state: State, tick: number, id: string, source: string, oldValue: CampaignFlagValue, newValue: CampaignFlagValue): void {
    state.generation += 1;
    if (state.history.length === state.historyCapacity)
        state.history.shift();
    state.history.push(Object.freeze({ generation: state.generation, tick, id, source, oldValue, newValue }));
    state.tick = tick;
}
/** AX-FLG-001 */
export function createCampaignFlagAuthority(definitions: readonly CampaignFlagDefinition[], historyCapacity: number): CampaignFlagAuthority {
    if (!Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 4096 || !Number.isSafeInteger(historyCapacity)
        || historyCapacity < 1 || historyCapacity > 65536)
        throw new RangeError("campaign flag authority input is invalid");
    const map = new Map<string, CampaignFlagDefinition>(), values = new Map<string, CampaignFlagValue>();
    for (const definition of definitions) {
        if (!Object.isFrozen(definition) || !idPattern.test(definition.id) || definition.id.length > 128
            || map.has(definition.id) || !["boolean", "number", "string"].includes(definition.type)
            || !["global", "campaign"].includes(definition.lifetime) || !["manual", "scene", "campaign"].includes(definition.reset)
            || !validValue(definition, definition.initial))
            throw new TypeError("campaign flag definition is invalid");
        map.set(definition.id, Object.freeze({ ...definition }));
        values.set(definition.id, definition.initial);
    }
    const state: State = { definitions: map, values, history: [], historyCapacity, generation: 0, tick: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { count: { enumerable: true, value: map.size }, generation: { enumerable: true,
            get: () => state.generation }, closed: { enumerable: true,
            get: () => state.closed } })) as CampaignFlagAuthority;
    states.set(facade, state);
    return facade;
}
/** AX-FLG-002 */
export function setCampaignFlag(owner:
CampaignFlagAuthority, expectedGeneration: number, tick: number, id: string, value: CampaignFlagValue, source: string): void {
    const state = requireFlags(owner), definition = state.definitions.get(id);
    if (expectedGeneration !== state.generation)
        throw new Error("campaign flag generation conflict");
    if (definition === undefined || !validValue(definition, value) || !Number.isSafeInteger(tick) || tick < state.tick
        || !idPattern.test(source) || source.length > 128)
        throw new RangeError("campaign flag write is invalid");
    const oldValue = state.values.get(id)!;
    if (Object.is(oldValue, value))
        return;
    state.values.set(id, value);
    record(state, tick, id, source, oldValue, value);
}
/** AX-FLG-003 */
export function readCampaignFlagSnapshot(owner: CampaignFlagAuthority): CampaignFlagSnapshot {
    const state = requireFlags(owner), values: Record<string, CampaignFlagValue> = {};
    for (const [id, value] of [...state.values].sort(([a], [b]) => a.localeCompare(b)))
        values[id] = value;
    return Object.freeze({ generation: state.generation, values: Object.freeze(values) });
}
/** AX-FLG-004 */
export function readCampaignFlagHistory(owner: CampaignFlagAuthority, id: string | null, maximum: number): readonly CampaignFlagChange[] {
    const state = requireFlags(owner);
    if (id !== null && !state.definitions.has(id) || !Number.isSafeInteger(maximum)
        || maximum < 1 || maximum > state.historyCapacity)
        throw new RangeError("campaign flag history query is invalid");
    return Object.freeze(state.history.filter(change => id === null || change.id === id).slice(-maximum).map(change => Object.freeze({ ...change })));
}
/** AX-FLG-005 */
export function resetCampaignFlags(owner: CampaignFlagAuthority, boundary: Exclude<CampaignFlagBoundary, "manual">, tick: number, source: string): number {
    const state = requireFlags(owner);
    if (!["scene", "campaign"].includes(boundary) || !Number.isSafeInteger(tick) || tick < state.tick
        || !idPattern.test(source))
        throw new RangeError("campaign flag reset is invalid");
    let count = 0;
    for (const [id, definition] of state.definitions)
        if (definition.reset === boundary) {
            const oldValue = state.values.get(id)!;
            if (!Object.is(oldValue, definition.initial)) {
                state.values.set(id, definition.initial);
                record(state, tick, id, source, oldValue, definition.initial);
                count += 1;
            }
        }
    return count;
}
/** AX-FLG-006 */
export function destroyCampaignFlagAuthority(owner: CampaignFlagAuthority): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("campaign flags are foreign");
    if (state.closed)
        return;
    state.definitions.clear();
    state.values.clear();
    state.history.length = 0;
    state.closed = true;
}
/** AX-FLG-007 */
export function readCampaignFlagBranches(owner: CampaignFlagAuthority): readonly CampaignFlagBranch[] {
    const state = requireFlags(owner);
    return Object.freeze([...state.definitions].sort(([a], [b]) => a.localeCompare(b)).map(([id, definition]) => {
        const changes = state.history
            .filter(change => change.id === id);
        return Object.freeze({ id, lifetime: definition.lifetime, value: state.values.get(id)!,
            changeCount: changes.length, sources: Object.freeze([...new Set(changes.map(change => change.source))].sort()) });
    }));
}
/** AX-FLG-008 */
export function findCampaignFlagReferences(owner: CampaignFlagAuthority, documents: readonly Readonly<{
    sourceId: string;
    text: string;
}>[]): readonly CampaignFlagReference[] {
    const state = requireFlags(owner);
    if (!Object.isFrozen(documents) || documents.length > 4096 || documents.some(value => !Object.isFrozen(value)
        || !idPattern.test(value.sourceId) || typeof value.text !== "string" || value.text.length > 1048576))
        throw new TypeError("campaign flag reference documents are invalid");
    return Object.freeze([...state.definitions.keys()].sort().map(id => Object.freeze({ id, sourceIds: Object.freeze(documents
            .filter(document => document.text.includes(id)).map(document => document.sourceId).sort()) })));
}
/** AX-FLG-009 */
export function replaceCampaignFlagSnapshot(owner:
CampaignFlagAuthority, expectedGeneration: number, tick: number, snapshot: Readonly<Record<string, CampaignFlagValue>>, source: string): number {
    const state = requireFlags(owner);
    if (expectedGeneration !== state.generation)
        throw new Error("campaign flag generation conflict");
    if (!Object.isFrozen(snapshot) || !Number.isSafeInteger(tick) || tick < state.tick || !idPattern.test(source)
        || JSON.stringify(Object.keys(snapshot).sort()) !== JSON.stringify([...state.definitions.keys()].sort()))
        throw new TypeError("campaign flag snapshot is invalid");
    for (const [id, definition] of state.definitions)
        if (!validValue(definition, snapshot[id]!))
            throw new TypeError("campaign flag snapshot value is invalid");
    let changed = 0;
    for (const [id] of state.definitions) {
        const value = snapshot[id]!, oldValue = state.values.get(id)!;
        if (!Object.is(value, oldValue)) {
            state.values.set(id, value);
            record(state, tick, id, source, oldValue, value);
            changed += 1;
        }
    }
    return changed;
}
