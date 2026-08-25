import { createGameDataSchema, destroyGameDataSchema, type GameDataScope, type GameDataSchema } from "../game-data/game-data-schema.ts";
import {
abortGameDataTransaction, allocateGameDataOwner, beginGameDataTransaction, commitGameDataTransaction, createGameDataStore, destroyGameDataStore,
readGameDataOwnerSnapshot, setGameDataBaseValue, writeGameDataBlackboard, type TypedStoreCandidate } from "../game-data/game-data-store.ts";
export interface DataAuthoringUi {
    readonly definitionCount: number;
    readonly closed: boolean;
}
export interface DataAuthoringEffectBinding {
    readonly definitionId: string;
    readonly ownerId: string;
    readonly value: boolean | number;
}
export interface DataAuthoringSnapshot {
    readonly definitions: readonly Readonly<{
        id: string;
        label: string;
        kind: "number" | "boolean";
        scope: GameDataScope;
        minimum: number;
        maximum: number;
        defaultValue: boolean | number;
    }>[];
    readonly owners: readonly Readonly<{
        id: string;
        label: string;
    }>[];
    readonly values: Readonly<Record<string, Readonly<Record<string, boolean | number>>>>;
}
export type DataAuthoringEffectPublisher = (binding: DataAuthoringEffectBinding) => void;
export type DataAuthoringChangePublisher = (snapshot: DataAuthoringSnapshot) => void;
interface Definition {
    readonly id: string;
    readonly label: string;
    readonly kind: "number" | "boolean";
    readonly scope: GameDataScope;
    readonly minimum: number;
    readonly maximum: number;
    readonly defaultValue: boolean | number;
}
interface State {
    root: Document | null;
    schema: GameDataSchema | null;
    store: TypedStoreCandidate | null;
    definitions: Definition[];
    owners: readonly Readonly<{
        id: string;
        label: string;
    }>[];
    handles: Map<string, number>;
    selected: string;
    sequence: number;
    list: HTMLElement | null;
    owner: HTMLSelectElement | null;
    kind: HTMLSelectElement | null;
    scope: HTMLSelectElement | null;
    name: HTMLInputElement | null;
    minimum: HTMLInputElement | null;
    maximum: HTMLInputElement | null;
    defaultValue: HTMLInputElement | null;
    value: HTMLInputElement | null;
    add: HTMLButtonElement | null;
    apply: HTMLButtonElement | null;
    expose: HTMLButtonElement | null;
    status: HTMLOutputElement | null;
    publisher: DataAuthoringEffectPublisher | null;
    changePublisher: DataAuthoringChangePublisher | null;
    listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    closed: boolean;
}
const states = new WeakMap<DataAuthoringUi, State>();
const owners = Object.freeze([Object.freeze({ id: "10000000000000000000000000000000", label: "Player" }),
    Object.freeze({ id: "20000000000000000000000000000000", label: "NPC" })]);
function requireUi(ui: DataAuthoringUi): State {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("Data authoring UI is closed or foreign");
    return state;
}
function createAuthority(definitions: readonly Definition[], prior?: DataAuthoringSnapshot): {
    schema: GameDataSchema;
    store: TypedStoreCandidate;
    handles: Map<string, number>;
} {
    const numeric = Object.freeze(definitions.filter(value => value.kind === "number").map(value => Object.freeze({ id: value.id,
        kind: "f64" as const, scope: value.scope, minimum: value.minimum, maximum: value.maximum,
        defaultValue: value.defaultValue as number, rounding: "truncate" as const }))), blackboard = Object.freeze(definitions
        .filter(value => value.kind === "boolean").map(value => Object.freeze({ id: value.id, kind: "boolean" as const,
        defaultValue: value.defaultValue as boolean, scope: value.scope })));
    const schema = createGameDataSchema(numeric, Object.freeze([]), blackboard);
    let store: TypedStoreCandidate | null = null;
    try {
        store = createGameDataStore(schema, owners.length, 0, 0, 128, 128);
        const handles = new Map<string, number>();
        for (const owner of owners) {
            const handle = allocateGameDataOwner(store, owner.id);
            handles.set(owner.id, handle);
            if (prior !== undefined) {
                const transaction = beginGameDataTransaction(store, store.generation);
                for (const definition of definitions) {
                    const priorValue = prior.values[owner.id]?.[definition.id];
                    if (priorValue === undefined)
                        continue;
                    if (definition.kind === "number")
                        setGameDataBaseValue(transaction, handle, definition.id, priorValue as number);
                    else
                        writeGameDataBlackboard(transaction, handle, definition.id, priorValue);
                }
                commitGameDataTransaction(transaction);
            }
        }
        return { schema, store, handles };
    }
    catch (error) {
        if (store !== null)
            destroyGameDataStore(store);
        destroyGameDataSchema(schema);
        throw error;
    }
}
function snapshot(state: State): DataAuthoringSnapshot {
    const values: Record<string, Readonly<Record<string, boolean | number>>> = {};
    for (const owner of state.owners) {
        const source = readGameDataOwnerSnapshot(state.store!, state.handles.get(owner.id)!), record: Record<string, boolean | number> = {};
        for (const definition of state.definitions)
            record[definition.id] = definition.kind === "number" ? source.numericCurrent[definition.id]!
                : source.blackboard[definition.id] as boolean;
        values[owner.id] = Object.freeze(record);
    }
    return Object.freeze({ definitions: Object.freeze(state.definitions.map(value => Object.freeze({ id: value.id, label: value.label,
            kind: value.kind, scope: value.scope, minimum: value.minimum, maximum: value.maximum, defaultValue: value.defaultValue }))),
        owners: Object.freeze(state.owners.map(value => Object.freeze({ ...value }))),
        values: Object.freeze(values) });
}
function publish(state: State, message: string): void {
    const fragment = state.root!.createDocumentFragment();
    for (const definition of state.definitions) {
        const button = state.root!.createElement("button");
        button.type = "button";
        button.className = "event-node-row";
        button.dataset["dataDefinitionId"] = definition.id;
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(definition.id === state.selected));
        button.textContent = `${definition.label} · ${definition.kind} · ${definition.scope}`;
        fragment.append(button);
    }
    state.list!.replaceChildren(fragment);
    const current = snapshot(state).values[state.owners.find(value => value.label.toLowerCase() === state.owner!.value)!.id]![state.selected]!;
    state.value!.value = String(current);
    state.status!.textContent = `${message} · Included in project save profiles; stable owner and definition IDs are available to Events and bindings`;
}
/** AX-APP-161 */
export function initializeDataAuthoringUi(root: Document): DataAuthoringUi {
    const get = (id: string): HTMLElement | null => root.getElementById(id), list
    = get("data-schema-list"), owner = get("data-owner"), kind = get("data-stat-kind"), scope = get("data-stat-scope"), name = get("data-stat-name"),
    minimum = get("data-stat-min"), maximum = get("data-stat-max"), defaultValue = get("data-stat-default"), value = get("data-stat-value"),
    add = get("data-stat-add"), apply = get("data-stat-apply"), expose = get("data-stat-to-event"), status = get("data-authoring-status");
    if (!(list instanceof HTMLElement) || !(owner instanceof HTMLSelectElement) || !(kind instanceof HTMLSelectElement)
        || !(scope instanceof HTMLSelectElement) || !(name instanceof HTMLInputElement) || !(minimum instanceof HTMLInputElement)
        || !(maximum instanceof HTMLInputElement) || !(defaultValue instanceof HTMLInputElement) || !(value instanceof HTMLInputElement)
        || !(add instanceof HTMLButtonElement) || !(apply instanceof HTMLButtonElement) || !(expose instanceof HTMLButtonElement)
        || !(status instanceof HTMLOutputElement))
        throw new Error("Data authoring ports are invalid");
    const initial: Definition = Object.freeze({ id: "00000000000000000000000000000001", label: "Stat", kind: "number", scope: "entity",
        minimum: 0, maximum: 100, defaultValue: 0 }), authority = createAuthority(Object.freeze([initial]));
    const state: State = { root, schema: authority.schema, store: authority.store, definitions: [initial], owners, handles: authority.handles,
        selected: initial.id, sequence: 1, list, owner, kind, scope, name, minimum, maximum, defaultValue, value, add, apply, expose, status,
        publisher: null, changePublisher: null, listeners: [], closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { definitionCount: { enumerable: true, get: () => state.definitions.length },
        closed: { enumerable: true, get: () => state.closed } })) as DataAuthoringUi;
    states.set(facade, state);
    const onList = ((event: Event) => {
        const element = event.target;
        if (element instanceof Element) {
            const id = element.closest<HTMLElement>("[data-data-definition-id]")?.dataset["dataDefinitionId"];
            if (id !== undefined && state.definitions.some(definition => definition.id === id)) {
                state.selected = id;
                publish(state, "Stat selected");
            }
        }
    }) as EventListener;
    const onOwner = (() => publish(state, "Owner selected")) as EventListener;
    const onAdd = (() => {
        const numeric = kind.value === "number", min = minimum.valueAsNumber, max = maximum.valueAsNumber, defaultNumber = defaultValue.valueAsNumber;
        if (kind.value !== "number" && kind.value !== "boolean" || name.value.trim().length < 1 || name.value.trim().length > 64
            || numeric && (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(defaultNumber))) {
            status.textContent = "Stat definition is invalid";
            return;
        }
        const nextSequence = state.sequence + 1, id = nextSequence.toString(16).padStart(32, "0"), definition: Definition = Object.freeze({ id,
            label: name.value.trim().normalize("NFC"), kind: numeric ? "number" : "boolean", scope: scope.value as GameDataScope,
            minimum: numeric ? min : 0, maximum: numeric ? max : 1, defaultValue: numeric ? defaultNumber : false });
        const candidate = [...state.definitions, definition], prior = snapshot(state);
        let authority: ReturnType<typeof createAuthority>;
        try {
            authority = createAuthority(Object.freeze(candidate), prior);
        }
        catch (error) {
            status.textContent = `Stat rejected: ${error instanceof Error ? error.message : "invalid definition"}`;
            return;
        }
        const oldStore = state.store!, oldSchema = state.schema!;
        state.store = authority.store;
        state.schema = authority.schema;
        state.handles = authority.handles;
        state.definitions = candidate;
        state.selected = id;
        state.sequence = nextSequence;
        destroyGameDataStore(oldStore);
        destroyGameDataSchema(oldSchema);
        publish(state, "Typed stat added");
        state.changePublisher?.(snapshot(state));
    }) as EventListener;
    const onApply = (() => {
        const definition = state.definitions.find(candidate => candidate.id === state.selected)!, selectedOwner = state.owners
            .find(candidate => candidate.label.toLowerCase() === owner.value)!, handle = state.handles.get(selectedOwner.id)!;
        const parsed: boolean | number = definition.kind === "number" ? Number(value.value) : value.value.toLowerCase() === "true";
        const transaction = beginGameDataTransaction(state.store!, state.store!.generation);
        try {
            if (definition.kind === "number")
                setGameDataBaseValue(transaction, handle, definition.id, parsed as number);
            else
                writeGameDataBlackboard(transaction, handle, definition.id, parsed);
            commitGameDataTransaction(transaction);
            publish(state, "Typed value committed");
            state.changePublisher?.(snapshot(state));
        }
        catch (error) {
            if (!transaction.closed)
                abortGameDataTransaction(transaction);
            status.textContent = `Value rejected: ${error instanceof Error ? error.message : "invalid value"}`;
        }
    }) as EventListener;
    const onExpose = (() => {
        const current = snapshot(state), selectedOwner = state.owners.find(value => value.label.toLowerCase() === owner.value)!;
        const binding = Object.freeze({ definitionId: state.selected, ownerId: selectedOwner.id, value: current.values[selectedOwner.id]![state.selected]! });
        state.publisher?.(binding);
        publish(state, state.publisher === null ? "No Event authoring publisher is connected" : "Typed value exposed to Event authoring");
    }) as EventListener;
    for (const [port, type, listener] of [[list, "click", onList], [owner, "change", onOwner], [add, "click", onAdd],
        [apply, "click", onApply], [expose, "click", onExpose]] as const) {
        port.addEventListener(type, listener);
        state.listeners.push([port, type, listener]);
    }
    publish(state, "Active typed Data authority ready");
    return facade;
}
/** AX-APP-162 */
export function readDataAuthoringSnapshot(ui: DataAuthoringUi): DataAuthoringSnapshot { return snapshot(requireUi(ui)); }
/** AX-APP-163 */
export function setDataAuthoringEffectPublisher(ui: DataAuthoringUi, publisher: DataAuthoringEffectPublisher | null): void {
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("Data effect publisher is invalid");
    requireUi(ui).publisher = publisher;
}
/** AX-APP-364 */
export function setDataAuthoringChangePublisher(ui: DataAuthoringUi, publisher: DataAuthoringChangePublisher | null): void {
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("Data change publisher is invalid");
    requireUi(ui).changePublisher = publisher;
}
/** AX-APP-166 */
export function replaceDataAuthoringSnapshot(ui: DataAuthoringUi, value: DataAuthoringSnapshot): void {
    const state = requireUi(ui), definitions = value.definitions.map(definition => Object.freeze({ ...definition })) as Definition[];
    const authority = createAuthority(Object.freeze(definitions), value), oldStore = state.store!, oldSchema = state.schema!;
    state.store = authority.store;
    state.schema = authority.schema;
    state.handles = authority.handles;
    state.definitions = definitions;
    state.selected = definitions[0]!.id;
    state.sequence = definitions.reduce((maximum, definition) => Math.max(maximum, Number.parseInt(definition.id.slice(-8), 16)), 0);
    destroyGameDataStore(oldStore);
    destroyGameDataSchema(oldSchema);
    publish(state, "Authored Data restored");
    state.changePublisher?.(snapshot(state));
}
/** AX-APP-164 */
export function destroyDataAuthoringUi(ui: DataAuthoringUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Data authoring UI is foreign");
    if (state.closed)
        return;
    for (const [port, type, listener] of state.listeners)
        port.removeEventListener(type, listener);
    destroyGameDataStore(state.store!);
    destroyGameDataSchema(state.schema!);
    state.listeners.length = 0;
    state.handles.clear();
    state.definitions = [];
    state.store = null;
    state.schema = null;
    state.root = null;
    state.list = null;
    state.owner = null;
    state.kind = null;
    state.scope = null;
    state.name = null;
    state.minimum = null;
    state.maximum = null;
    state.defaultValue = null;
    state.value = null;
    state.add = null;
    state.apply = null;
    state.expose = null;
    state.status = null;
    state.publisher = null;
    state.changePublisher = null;
    state.closed = true;
}
