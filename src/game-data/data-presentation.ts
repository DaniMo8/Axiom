export interface DataBindingDefinition {
    readonly id: string;
    readonly kind: "text" | "progress" | "visibility";
    readonly prefix: string;
    readonly suffix: string;
    readonly decimals: number;
    readonly minimum: number;
    readonly maximum: number;
}
export interface DataPresentation {
    readonly text: string;
    readonly progress: number | null;
    readonly visible: boolean;
}
const bindingKinds: readonly DataBindingDefinition["kind"][] = Object.freeze(["text", "progress", "visibility"]);
export type TypedDataBindingTarget = "trigger" | "ai-blackboard" | "ui-hud" | "dialogue" | "quest" | "animation" | "audio" | "cinematic" | "derived";
export interface TypedDataBindingDefinition {
    readonly id: string;
    readonly sourceId: string;
    readonly target: TypedDataBindingTarget;
    readonly targetId: string;
    readonly valueType: "boolean" | "number" | "string";
}
export interface TypedDataBindingCommand extends TypedDataBindingDefinition {
    readonly value: boolean | number | string;
}
export interface TypedDataBindings {
    readonly count: number;
    readonly closed: boolean;
}
interface TypedBindingState {
    definitions: readonly TypedDataBindingDefinition[];
    closed: boolean;
}
const typedBindings = new WeakMap<TypedDataBindings, TypedBindingState>(), bindingName = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
/** AX-BND-001 */
export function projectDataBinding(binding: DataBindingDefinition, value: boolean | number | string | null): DataPresentation {
    const valid = Object.isFrozen(binding)
        && typeof binding.id === "string"
        && binding.id.length >= 1
        && binding.id.length <= 128
        && bindingKinds.includes(binding.kind)
        && typeof binding.prefix === "string"
        && binding.prefix.length <= 256
        && typeof binding.suffix === "string"
        && binding.suffix.length <= 256
        && Number.isSafeInteger(binding.decimals)
        && binding.decimals >= 0
        && binding.decimals <= 6
        && Number.isFinite(binding.minimum)
        && Number.isFinite(binding.maximum)
        && binding.minimum < binding.maximum;
    if (!valid)
        throw new RangeError("data binding is invalid");
    if (binding.kind === "visibility") {
        return Object.freeze({ text: "", progress: null, visible: Boolean(value) });
    }
    const text = formatBindingValue(binding, value);
    if (binding.kind === "progress") {
        if (typeof value !== "number" || !Number.isFinite(value)) {
            throw new TypeError("progress value is invalid");
        }
        const fraction = (value - binding.minimum)
            / (binding.maximum - binding.minimum);
        return Object.freeze({
            text,
            progress: Math.max(0, Math.min(1, fraction)),
            visible: true,
        });
    }
    return Object.freeze({ text, progress: null, visible: true });
}
/** AX-BND-002 */
export function compileTypedDataBindings(definitions: readonly TypedDataBindingDefinition[]): TypedDataBindings {
    if (!Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 4096)
        throw new RangeError("typed bindings are invalid");
    const ids = new Set<string>(), targets: readonly TypedDataBindingTarget[] = Object.freeze(["trigger", "ai-blackboard", "ui-hud", "dialogue",
        "quest", "animation", "audio", "cinematic", "derived"]);
    for (const value of definitions) {
        if (!Object.isFrozen(value) || !bindingName.test(value.id) || ids.has(value.id) || !bindingName.test(value.sourceId)
            || !targets.includes(value.target) || !bindingName.test(value.targetId) || !["boolean", "number", "string"].includes(value.valueType))
            throw new TypeError("typed binding definition is invalid");
        ids.add(value.id);
    }
    const state = { definitions: Object.freeze(definitions.map(value => Object.freeze({ ...value }))), closed: false };
    const owner = Object.freeze(Object.defineProperties({}, { count: { enumerable: true, value: definitions.length },
        closed: { enumerable: true, get: () => state.closed } })) as TypedDataBindings;
    typedBindings.set(owner, state);
    return owner;
}
/** AX-BND-003 */
export function projectTypedDataBindings(owner:
TypedDataBindings, values: Readonly<Record<string, boolean | number | string>>): readonly TypedDataBindingCommand[] {
    const state = typedBindings.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner) || !Object.isFrozen(values))
        throw new TypeError("typed bindings are closed or foreign");
    return Object.freeze(state.definitions.map(definition => {
        const value = values[definition.sourceId];
        if (typeof value !== definition.valueType || typeof value === "number" && !Number.isFinite(value))
            throw new TypeError(`typed binding source ${definition.sourceId} is invalid`);
        return Object.freeze({ ...definition, value: value as boolean | number | string });
    }));
}
/** AX-BND-004 */
export function destroyTypedDataBindings(owner: TypedDataBindings): void {
    const state = typedBindings.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("typed bindings are foreign");
    state.closed = true;
}
/** AX-BND-005 */
export function copyTypedDataBindingDefinitions(owner: TypedDataBindings): readonly TypedDataBindingDefinition[] {
    const state = typedBindings.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("typed bindings are closed or foreign");
    return Object.freeze(state.definitions.map(value => Object.freeze({ ...value })));
}
function formatBindingValue(binding: DataBindingDefinition, value: boolean | number | string | null): string {
    const text = typeof value === "number"
        ? value.toFixed(binding.decimals)
        : value === null ? "" : String(value);
    return `${binding.prefix}${text}${binding.suffix}`;
}
export interface RuntimeWatch {
    readonly count: number;
    readonly capacity: number;
    readonly generation: number;
    readonly closed: boolean;
    readonly paused: boolean;
}
export interface RuntimeWatchRecord {
    readonly tick: number;
    readonly source: string;
    readonly key: string;
    readonly oldValue: boolean | number | string | null;
    readonly newValue: boolean | number | string | null;
    readonly causalId?: string;
    readonly replayFrame?: number;
}
export interface RuntimeWatchControlReceipt {
    readonly generation: number;
    readonly paused: boolean;
    readonly source: string;
    readonly key: string;
    readonly action: "breakpoint-added" | "breakpoint-removed" | "override";
}
interface WatchState {
    records: RuntimeWatchRecord[];
    capacity: number;
    generation: number;
    tick: number;
    breakpoints: Set<string>;
    paused: boolean;
    closed: boolean;
}
const watches = new WeakMap<RuntimeWatch, WatchState>();
const watchName = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function requireWatch(owner: RuntimeWatch): WatchState {
    const state = watches.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) {
        throw new TypeError("Runtime Watch is closed or foreign");
    }
    return state;
}
/** AX-WCH-001 */
export function createRuntimeWatch(capacity: number): RuntimeWatch {
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 65536) {
        throw new RangeError("Runtime Watch capacity is invalid");
    }
    const state: WatchState = {
        records: [], capacity, generation: 0, tick: 0, breakpoints: new Set(), paused: false, closed: false,
    };
    const facade = Object.freeze(Object.defineProperties({}, {
        count: { enumerable: true, get: () => state.records.length },
        capacity: { enumerable: true, value: state.capacity },
        generation: { enumerable: true, get: () => state.generation },
        paused: { enumerable: true, get: () => state.paused },
        closed: { enumerable: true, get: () => state.closed },
    })) as RuntimeWatch;
    watches.set(facade, state);
    return facade;
}
/** AX-WCH-002 */
export function appendRuntimeWatch(owner: RuntimeWatch, record: RuntimeWatchRecord): void {
    const state = requireWatch(owner);
    if (!isWatchRecord(record, state.tick)) {
        throw new RangeError("Runtime Watch record is invalid");
    }
    if (state.records.length === state.capacity)
        state.records.shift();
    state.records.push(Object.freeze({ ...record }));
    state.tick = record.tick;
    state.generation += 1;
    if (state.breakpoints.has(`${record.source}:${record.key}`) && !Object.is(record.oldValue, record.newValue))
        state.paused = true;
}
function isWatchRecord(record: RuntimeWatchRecord, minimumTick: number): boolean {
    return Object.isFrozen(record)
        && Number.isSafeInteger(record.tick)
        && record.tick >= minimumTick
        && watchName.test(record.source)
        && watchName.test(record.key)
        && (record.causalId === undefined || watchName.test(record.causalId))
        && (record.replayFrame === undefined || Number.isSafeInteger(record.replayFrame) && record.replayFrame >= 0)
        && (typeof record.oldValue !== "number" || Number.isFinite(record.oldValue))
        && (typeof record.newValue !== "number" || Number.isFinite(record.newValue));
}
/** AX-WCH-003 */
export function queryRuntimeWatch(owner: RuntimeWatch, source: string | null, key: string | null, maximum: number): readonly RuntimeWatchRecord[] {
    const state = requireWatch(owner);
    const valid = (source === null || watchName.test(source))
        && (key === null || watchName.test(key))
        && Number.isSafeInteger(maximum)
        && maximum >= 1
        && maximum <= state.capacity;
    if (!valid)
        throw new RangeError("Runtime Watch query is invalid");
    const selected = state.records.filter(record => (source === null || record.source === source)
        && (key === null || record.key === key));
    return Object.freeze(selected.slice(-maximum).map(record => Object.freeze({ ...record })));
}
/** AX-WCH-004 */
export function clearRuntimeWatch(owner: RuntimeWatch): void {
    const state = requireWatch(owner);
    state.records.length = 0;
    state.generation += 1;
}
/** AX-WCH-005 */
export function destroyRuntimeWatch(owner: RuntimeWatch): void {
    const state = watches.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) {
        throw new TypeError("Runtime Watch is foreign");
    }
    state.records.length = 0;
    state.breakpoints.clear();
    state.paused = false;
    state.closed = true;
}
/** AX-WCH-006 */
export function setRuntimeWatchBreakpoint(owner: RuntimeWatch, source: string, key: string, enabled: boolean): RuntimeWatchControlReceipt {
    const state = requireWatch(owner);
    if (!watchName.test(source) || !watchName.test(key) || typeof enabled !== "boolean")
        throw new RangeError("Runtime Watch breakpoint is invalid");
    const identity = `${source}:${key}`;
    if (enabled)
        state.breakpoints.add(identity);
    else
        state.breakpoints.delete(identity);
    state.paused = false;
    state.generation += 1;
    return Object.freeze({ generation: state.generation, paused: state.paused, source, key,
        action: enabled ? "breakpoint-added" : "breakpoint-removed" });
}
/** AX-WCH-007 */
export function applyRuntimeWatchOverride(owner:
RuntimeWatch, tick: number, source: string, key: string, value: boolean | number | string | null): RuntimeWatchControlReceipt {
    const state = requireWatch(owner);
    const prior = [...state.records].reverse().find(record => record.source === source && record.key === key)?.newValue
        ?? null, record = Object.freeze({ tick, source, key, oldValue: prior, newValue: value, causalId: "editor.override", replayFrame: tick });
    appendRuntimeWatch(owner, record);
    state.paused = true;
    return Object.freeze({ generation: state.generation, paused: true, source, key, action: "override" });
}
/** AX-WCH-008 */
export function readRuntimeWatchReplay(owner: RuntimeWatch, maximum: number): readonly RuntimeWatchRecord[] {
    return Object.freeze(queryRuntimeWatch(owner, null, null, maximum)
        .filter(record => record.replayFrame !== undefined || record.causalId !== undefined));
}
