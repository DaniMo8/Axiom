import { compileEventNodeRuntimeAuthority, type EventNodeRuntimeRecord } from "../gameplay/event-node-runtime-authority.ts";
import type { AuthoredEventNode } from "../gameplay/authored-event-program.ts";
import { compileEventConditionDrafts, type EventConditionDraft } from "../gameplay/event-condition-drafts.ts";
import type { EffectLane, EffectLaneCommand } from "../gameplay/effect-transaction-coordinator.ts";
export interface EventRuntimeRowUi {
    readonly recordCount: number;
    readonly selectedNodeId: string;
    readonly closed: boolean;
}
export interface EventRuntimeRowReceipt {
    readonly nodeId: string;
    readonly dueTick: number;
    readonly conditionCount: number;
    readonly effectCount: number;
    readonly recordCount: number;
}
interface State {
    records: Map<string, EventNodeRuntimeRecord>;
    selected: string;
    ports: Record<string, HTMLInputElement | HTMLSelectElement> | null;
    button: HTMLButtonElement | null;
    status: HTMLOutputElement | null;
    listener: EventListener | null;
    closed: boolean;
}
const states = new WeakMap<EventRuntimeRowUi, State>(), key = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u, id = /^[0-9a-f]{32}$/u;
function requireUi(ui: EventRuntimeRowUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || state.ports === null)
        throw new TypeError("Event runtime row UI is closed or foreign");
    return state;
}
function value(text: string): boolean | number | string {
    if (text === "true")
        return true;
    if (text === "false")
        return false;
    const numeric = Number(text);
    return text.trim().length > 0 && Number.isFinite(numeric) ? numeric : text.normalize("NFC");
}
/** AX-APP-248 */
export function initializeEventRuntimeRowUi(root: Document, nodes?: readonly AuthoredEventNode[]): EventRuntimeRowUi {
    const initialId = root.getElementById("event-runtime-id") instanceof HTMLInputElement
        ? (root.getElementById("event-runtime-id") as HTMLInputElement).value : "";
    const source = nodes ?? Object.freeze([Object.freeze({ id: initialId, typeId: "input.activate",
            targetEntityId: null, nextIds: Object.freeze([]) })]);
    if (!Object.isFrozen(source) || source.length < 1)
        throw new RangeError("Event runtime row nodes are invalid");
    const names = ["event-runtime-id", "event-runtime-tick", "event-condition-kind", "event-condition-key", "event-condition-operator",
        "event-condition-value", "event-effect-lane", "event-effect-type", "event-effect-target", "event-effect-key", "event-effect-value"] as const;
    const ports: Record<string, HTMLInputElement | HTMLSelectElement> = {};
    for (const name of names) {
        const port = root.getElementById(name);
        if (!(port instanceof HTMLInputElement) && !(port instanceof HTMLSelectElement) || !port.isConnected)
            throw new Error("Event runtime row ports are invalid");
        ports[name] = port;
    }
    const button = root.getElementById("event-runtime-validate"), status = root.getElementById("event-runtime-row-status");
    if (!(button instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement))
        throw new Error("Event runtime row actions are invalid");
    const records = new Map(source.map(node => [node.id, Object.freeze({ nodeId: node.id, dueTick: 0,
            conditions: Object.freeze([]), effects: Object.freeze([]) })])), state: State = { records, selected: source[0]!.id, ports, button, status,
        listener: null, closed: false }, facade = Object.freeze(Object.defineProperties({}, { recordCount: { enumerable: true,
            get: () => state.records.size }, selectedNodeId: { enumerable: true, get: () => state.selected }, closed: { enumerable: true,
            get: () => state.closed } })) as EventRuntimeRowUi;
    const listener = (() => {
        try {
            const kind = ports["event-condition-kind"]!
                .value, conditionValue = value(ports["event-condition-value"]!.value), conditionKey = ports["event-condition-key"]!
                .value, operator = ports["event-condition-operator"]!.value, draft = (kind === "data" ? Object.freeze({ kind, key: conditionKey,
                operator, value: conditionValue }) : kind === "input" || kind === "contact" ? Object.freeze({ kind, key: conditionKey })
                : kind === "area" || kind === "asset" ? Object.freeze({ kind, stableId: conditionKey }) : Object.freeze({ kind: "time",
                    clock: conditionKey, operator, seconds: Number(conditionValue) })) as EventConditionDraft, condition = compileEventConditionDrafts(Object
                .freeze([draft]))[0]!, effectType = ports["event-effect-type"]!.value, effectTarget = ports["event-effect-target"]!
                .value, effectKey = ports["event-effect-key"]!.value, effectValue = value(ports["event-effect-value"]!
                .value), effectPayload = effectType === "despawn.remove" ? Object.freeze({ entityId: effectTarget })
                : effectType === "vfx.emit" ? Object.freeze({ cueId: effectTarget, intensity: Number(effectValue) })
                    : effectType === "ai.command" ? Object.freeze({ command: effectKey, argument: effectValue === "" ? null : String(effectValue) })
                        : effectType === "checkpoint.capture" ? Object.freeze({ slot: effectKey })
                            : effectType === "cinematic.play" ? Object.freeze({ sequenceId: effectTarget })
                                : Object.freeze({ targetId: effectTarget, key: effectKey, value:
                                effectValue }), effect = Object.freeze({ lane: ports["event-effect-lane"]!.value as EffectLane, typeId: effectType,
                payload: effectPayload }) as EffectLaneCommand, record = compileEventNodeRuntimeAuthority(Object.freeze([Object.freeze({ nodeId: state.selected,
                    dueTick: Number(ports["event-runtime-tick"]!.value), conditions: Object.freeze([condition]), effects: Object.freeze([effect]) })]))[0]!;
            const receipt = applyEventRuntimeRowDraft(facade, record);
            status.textContent = `Runtime rows valid · ${receipt.nodeId.slice(0, 8)} · ${receipt.conditionCount} condition · ${receipt.effectCount} effect`;
        }
        catch (error) {
            status.textContent = `Runtime rows rejected · ${error instanceof Error ? error.message : "invalid values"}`;
        }
    }) as EventListener;
    state.listener = listener;
    button.addEventListener("click", listener);
    states.set(facade, state);
    selectEventRuntimeRowNode(facade, source[0]!.id);
    return facade;
}
/** AX-APP-411 */
export function applyEventRuntimeRowDraft(ui: EventRuntimeRowUi, record: EventNodeRuntimeRecord): EventRuntimeRowReceipt {
    const state = requireUi(ui), candidate = compileEventNodeRuntimeAuthority(Object.freeze([record]))[0]!;
    if (candidate.nodeId !== state.selected)
        throw new RangeError("Event runtime row draft does not target the selected node");
    state.records.set(state.selected, candidate);
    return Object.freeze({ nodeId: candidate.nodeId, dueTick: candidate.dueTick,
        conditionCount: candidate.conditions.length, effectCount: candidate.effects.length, recordCount: state.records.size });
}
/** AX-APP-394 */
export function selectEventRuntimeRowNode(ui: EventRuntimeRowUi, nodeId: string): void {
    const state = requireUi(ui), record = state.records.get(nodeId);
    if (!id.test(nodeId))
        throw new RangeError("Event runtime row node is unavailable");
    const selected = record ?? Object.freeze({ nodeId, dueTick: 0, conditions: Object.freeze([]), effects: Object.freeze([]) });
    if (record === undefined)
        state.records.set(nodeId, selected);
    state.selected = nodeId;
    state.ports!["event-runtime-id"]!.value = nodeId;
    state.ports!["event-runtime-id"]!.setAttribute("readonly", "");
    state.ports!["event-runtime-tick"]!.value = String(selected.dueTick);
    state.status!.textContent = `Runtime rows bound to ${nodeId.slice(0, 8)}`;
}
/** AX-APP-395 */
export function readEventRuntimeRowRecords(ui: EventRuntimeRowUi): readonly EventNodeRuntimeRecord[] {
    const state = requireUi(ui);
    return compileEventNodeRuntimeAuthority(Object.freeze([...state.records.values()].sort((left, right) => left.nodeId < right.nodeId ? -1 : 1)));
}
/** AX-APP-397 */
export function replaceEventRuntimeRowNodes(ui: EventRuntimeRowUi, nodes: readonly AuthoredEventNode[], records?: readonly EventNodeRuntimeRecord[]): void {
    const state = requireUi(ui);
    if (!Object.isFrozen(nodes) || nodes.length < 1 || nodes.length > 4096)
        throw new RangeError("Event runtime row nodes are invalid");
    const restored = records === undefined ? null : compileEventNodeRuntimeAuthority(records);
    if (restored !== null && (restored.length !== nodes.length || nodes.some(node => !restored.some(record => record.nodeId === node.id))))
        throw new RangeError("Event runtime row authority does not cover authored nodes");
    const restoredById = new Map(restored?.map(record => [record.nodeId, record]));
    const next = new Map<string, EventNodeRuntimeRecord>();
    for (const node of nodes) {
        const prior = state.records.get(node.id);
        next.set(node.id, restoredById.get(node.id) ?? prior
            ?? Object.freeze({ nodeId: node.id, dueTick: 0, conditions: Object.freeze([]), effects: Object.freeze([]) }));
    }
    state.records = next;
    selectEventRuntimeRowNode(ui, nodes.some(node => node.id === state.selected) ? state.selected : nodes[0]!.id);
}
/** AX-APP-249 */
export function destroyEventRuntimeRowUi(ui: EventRuntimeRowUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Event runtime row UI is foreign");
    if (state.closed)
        return;
    state.button!.removeEventListener("click", state.listener!);
    state.records.clear();
    state.ports = null;
    state.button = null;
    state.status = null;
    state.listener = null;
    state.closed = true;
}
