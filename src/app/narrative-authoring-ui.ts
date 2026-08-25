import { compileNarrativeGraph, destroyNarrativeGraph, type NarrativeGraph, type NarrativeNode, type NarrativeNodeKind } from "../gameplay/narrative-graph.ts";
import { compileNarrativeDetails, projectNarrativeTechTree, type NarrativeDetailRecord } from "../gameplay/narrative-detail-authority.ts";
import { readEventAuthoringNodes, type EventAuthoringUi } from "./event-authoring-ui.ts";
import { readDataAuthoringSnapshot, type DataAuthoringUi } from "./data-authoring-ui.ts";
export interface NarrativeAuthoringUi {
    readonly nodeCount: number;
    readonly closed: boolean;
}
interface State {
    root: Document | null;
    events: EventAuthoringUi | null;
    data: DataAuthoringUi | null;
    graph: NarrativeGraph | null;
    nodes: NarrativeNode[];
    selected: string;
    sequence: number;
    list: HTMLElement | null;
    kind: HTMLSelectElement | null;
    text: HTMLTextAreaElement | null;
    event: HTMLSelectElement | null;
    dataRef: HTMLSelectElement | null;
    add: HTMLButtonElement | null;
    apply: HTMLButtonElement | null;
    localization: HTMLInputElement | null;
    choiceCondition: HTMLInputElement | null;
    techX: HTMLInputElement | null;
    techY: HTMLInputElement | null;
    prerequisites: HTMLInputElement | null;
    detailApply: HTMLButtonElement | null;
    techTree: HTMLElement | null;
    details: Map<string, NarrativeDetailRecord>;
    status: HTMLOutputElement | null;
    listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    closed: boolean;
}
const states = new WeakMap<NarrativeAuthoringUi, State>();
function requireUi(ui: NarrativeAuthoringUi): State {
    const state = states.get(ui);
    if (state === undefined || state.closed || !Object.isFrozen(ui))
        throw new TypeError("Narrative authoring UI is unavailable");
    return state;
}
function refs(state: State) {
    const events = readEventAuthoringNodes(state.events!).map(value => value.id).sort();
    const data = readDataAuthoringSnapshot(state.data!);
    return { events: Object.freeze(events), definitions: Object.freeze(data.definitions.map(value => value.id).sort()),
        owners: Object.freeze(data.owners.map(value => value.id).sort()), data };
}
function own(nodes: readonly NarrativeNode[]): NarrativeNode[] {
    return nodes.map(node => Object.freeze({ ...node, nextIds: Object.freeze([...node.nextIds]) }));
}
function publish(state: State, message: string): void {
    const documentValue = state.root!, fragment = documentValue.createDocumentFragment(), references = refs(state);
    for (const node of state.nodes) {
        const button = documentValue.createElement("button");
        button.type = "button";
        button.className = "event-node-row";
        button.dataset["narrativeNodeId"] = node.id;
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(node.id === state.selected));
        button.textContent = `${node.kind} · ${node.text || "Untitled"}`;
        fragment.append(button);
    }
    state.list!.replaceChildren(fragment);
    const selected = state.nodes.find(node => node.id === state.selected)!;
    state.kind!.value = selected.kind;
    state.text!.value = selected.text;
    const detail = state.details.get(selected.id)!;
    state.localization!.value = detail.localizationKey ?? "";
    state.choiceCondition!.value = detail.choiceConditions[0]?.key ?? "";
    state.techX!.value = String(detail.techX);
    state.techY!.value = String(detail.techY);
    state.prerequisites!.value = detail.prerequisiteIds.join(",");
    const fill = (select: HTMLSelectElement, options: readonly {
        id: string;
        label: string;
    }[], value: string | null) => {
        const empty = documentValue.createElement("option");
        empty.value = "";
        empty.textContent = "None";
        select.replaceChildren(empty);
        for (const option of options) {
            const element = documentValue.createElement("option");
            element.value = option.id;
            element.textContent = option.label;
            select.append(element);
        }
        select.value = value ?? "";
    };
    fill(state.event!, references.events.map(id => ({ id, label: id })), selected.eventNodeId);
    const dataOptions = references.data.definitions.flatMap(definition => references.data.owners.map(owner => ({
        id: `${definition.id}:${owner.id}`, label: `${definition.label} · ${owner.label}`
    })));
    fill(state.dataRef!, dataOptions, selected.dataDefinitionId === null ? null
        : `${selected.dataDefinitionId}:${selected.dataOwnerId}`);
    state.status!.textContent = `${message} · ${state.nodes.length} narrative nodes`;
    const tech = projectNarrativeTechTree(Object.freeze([...state.details.values()].sort((left, right) => left.nodeId < right.nodeId ? -1 : 1)));
    state.techTree!.replaceChildren(...tech.map(value => {
        const item = documentValue.createElement("button");
        item.type = "button";
        item.dataset["narrativeNodeId"] = value.nodeId;
        item.style.transform = `translate(${value.x}px, ${value.y}px)`;
        item.textContent = `${value.nodeId.slice(0, 8)} · ← ${value.prerequisiteIds.length}`;
        return item;
    }));
}
function commit(state: State, nodes: NarrativeNode[], selected: string, message: string): void {
    const reference = refs(state), frozen = Object.freeze(own(nodes));
    const candidate = compileNarrativeGraph(frozen, reference.events, reference.definitions, reference.owners), prior = state.graph!;
    state.nodes = [...frozen];
    state.selected = selected;
    state.graph = candidate;
    destroyNarrativeGraph(prior);
    publish(state, message);
}
/** AX-APP-167 */
export function initializeNarrativeAuthoringUi(root: Document, events: EventAuthoringUi, data: DataAuthoringUi): NarrativeAuthoringUi {
    const get = (id: string) => root.getElementById(id), list = get("narrative-node-list"), kind = get("narrative-node-kind"),
    text = get("narrative-node-text"), event = get("narrative-event-ref"), dataRef = get("narrative-data-ref"), add = get("narrative-node-add"),
    apply = get("narrative-node-apply"), status = get("narrative-authoring-status"), localization = get("narrative-localization-key"),
    choiceCondition = get("narrative-choice-condition"), techX = get("narrative-tech-x"), techY = get("narrative-tech-y"),
    prerequisites = get("narrative-tech-prerequisites"), detailApply = get("narrative-detail-apply"), techTree = get("narrative-tech-tree");
    if (!(list instanceof HTMLElement) || !(kind instanceof HTMLSelectElement) || !(text instanceof HTMLTextAreaElement)
        || !(event instanceof HTMLSelectElement) || !(dataRef instanceof HTMLSelectElement) || !(add instanceof HTMLButtonElement)
        || !(apply instanceof HTMLButtonElement) || !(status instanceof HTMLOutputElement) || !(localization instanceof HTMLInputElement)
        || !(choiceCondition instanceof HTMLInputElement) || !(techX instanceof HTMLInputElement) || !(techY instanceof HTMLInputElement)
        || !(prerequisites instanceof HTMLInputElement) || !(detailApply instanceof HTMLButtonElement) || !(techTree instanceof HTMLElement))
        throw new Error("Narrative authoring ports are invalid");
    const initial = Object.freeze({ id: "10000000000000000000000000000000", kind: "dialogue" as const, text: "",
        nextIds: Object.freeze([]), eventNodeId: null, dataDefinitionId: null, dataOwnerId: null });
    const reference = { events: readEventAuthoringNodes(events).map(value => value.id).sort(), data: readDataAuthoringSnapshot(data) };
    const graph = compileNarrativeGraph(Object.freeze([initial]), Object.freeze(reference.events),
    Object.freeze(reference.data.definitions.map(value => value.id).sort()), Object.freeze(reference.data.owners.map(value => value.id).sort()));
    const state: State = { root, events, data, graph, nodes: [initial], selected: initial.id, sequence: 1, list, kind, text,
        event, dataRef, add, apply, localization, choiceCondition, techX, techY, prerequisites, detailApply, techTree,
        details: new Map([[initial.id, Object.freeze({ nodeId: initial.id, localizationKey: null, choiceConditions: Object.freeze([]),
                    techX: 0, techY: 0, prerequisiteIds: Object.freeze([]) })]]), status, listeners: [], closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { nodeCount: { enumerable: true, get: () => state.nodes.length },
        closed: { enumerable: true, get: () => state.closed } })) as NarrativeAuthoringUi;
    states.set(facade, state);
    const onList = ((e: Event) => {
        const target = e.target;
        if (!(target instanceof Element))
            return;
        const id = target.closest<HTMLElement>("[data-narrative-node-id]")?.dataset["narrativeNodeId"];
        if (id !== undefined) {
            state.selected = id;
            publish(state, "Narrative node selected");
        }
    }) as EventListener;
    const onAdd = (() => {
        const id = (state.sequence + 1).toString(16).padStart(32, "0"), last = state.nodes[state.nodes.length - 1]!;
        const candidate = state.nodes.map(node => node.id === last.id ? Object.freeze({ ...node, nextIds: Object.freeze([id]) }) : node);
        candidate.push(Object.freeze({ id, kind: "dialogue", text: "", nextIds: Object.freeze([]), eventNodeId: null,
            dataDefinitionId: null, dataOwnerId: null }));
        state.details.set(id, Object.freeze({ nodeId: id, localizationKey: null,
            choiceConditions: Object.freeze([]), techX: 0, techY: 0, prerequisiteIds: Object.freeze([]) }));
        commit(state, candidate, id, "Narrative node added");
        state.sequence += 1;
    }) as EventListener;
    const onApply = (() => {
        const pair = dataRef.value.split(":"), candidate = state.nodes.map(node => node.id === state.selected
            ? Object.freeze({ ...node, kind: kind.value as NarrativeNodeKind, text: text.value.normalize("NFC"), eventNodeId: event.value || null,
                dataDefinitionId: pair[0] || null, dataOwnerId: pair[1] || null }) : node);
        commit(state, candidate, state.selected, "Narrative node updated");
    }) as EventListener;
    const onDetail = (() => {
        try {
            const record = Object.freeze({ nodeId: state.selected,
                localizationKey: localization.value.trim() || null, choiceConditions: Object.freeze(choiceCondition.value.trim() === "" ? [] : [
                    Object.freeze({ kind: "data" as const, key: choiceCondition.value.trim(), operator: "eq" as const, value: true })
                ]),
                techX: techX.valueAsNumber, techY: techY.valueAsNumber, prerequisiteIds: Object.freeze(prerequisites.value.split(",")
                    .map(value => value.trim()).filter(value => value.length > 0).sort()) }), candidate = new Map(state.details);
            candidate.set(state.selected, record);
            const compiled = compileNarrativeDetails(Object.freeze([...candidate
                    .values()].sort((left, right) => left.nodeId < right.nodeId ? -1 : 1)), Object.freeze(state.nodes.map(node => node.id).sort()));
            state.details = new Map(compiled.map(value => [value.nodeId, value]));
            publish(state, "Dialogue and technology details updated");
        }
        catch (error) {
            status.textContent = `Narrative details rejected · ${error instanceof Error ? error.message : "invalid values"}`;
        }
    }) as EventListener;
    for (const [port, type, listener] of [[list, "click", onList], [add, "click", onAdd], [apply, "click", onApply],
        [detailApply, "click", onDetail]] as const) {
        port.addEventListener(type, listener);
        state.listeners.push([port, type, listener]);
    }
    publish(state, "Narrative authority ready");
    return facade;
}
/** AX-APP-168 */
export function readNarrativeAuthoringNodes(ui: NarrativeAuthoringUi): readonly NarrativeNode[] { return Object.freeze(own(requireUi(ui).nodes)); }
/** AX-APP-408 */
export function readNarrativeAuthoringDetails(ui: NarrativeAuthoringUi): readonly NarrativeDetailRecord[] {
    const state = requireUi(ui);
    return compileNarrativeDetails(Object.freeze([...state
            .details.values()].sort((left, right) => left.nodeId < right.nodeId ? -1 : 1)), Object.freeze(state.nodes.map(node => node.id).sort()));
}
/** AX-APP-169 */
export function replaceNarrativeAuthoringNodes(ui: NarrativeAuthoringUi, nodes: readonly NarrativeNode[]): void {
    const state = requireUi(ui), available = new Set(nodes.map(node => node.id)), details = new Map<string, NarrativeDetailRecord>();
    for (const node of nodes)
        details.set(node.id, state.details.get(node.id) ?? Object.freeze({ nodeId: node.id, localizationKey: null,
            choiceConditions: Object.freeze([]), techX: 0, techY: 0, prerequisiteIds: Object.freeze([]) }));
    state.details = details;
    void available;
    commit(state, own(nodes), nodes[0]!.id, "Narrative authority restored");
}
/** AX-APP-409 */
export function replaceNarrativeAuthoringDetails(ui: NarrativeAuthoringUi, records: readonly NarrativeDetailRecord[]): void {
    const state = requireUi(ui), compiled = compileNarrativeDetails(records, Object.freeze(state.nodes.map(node => node.id).sort()));
    state.details = new Map(compiled.map(value => [value.nodeId, value]));
    publish(state, "Narrative details restored");
}
/** AX-APP-170 */
export function destroyNarrativeAuthoringUi(ui: NarrativeAuthoringUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Narrative authoring UI is foreign");
    if (state.closed)
        return;
    for (const [port, type, listener] of state.listeners)
        port.removeEventListener(type, listener);
    destroyNarrativeGraph(state.graph!);
    state.listeners.length = 0;
    state.nodes = [];
    state.graph = null;
    state.details.clear();
    state.root = null;
    state.events = null;
    state.data = null;
    state.localization = null;
    state.choiceCondition = null;
    state.techX = null;
    state.techY = null;
    state.prerequisites = null;
    state.detailApply = null;
    state.techTree = null;
    state.closed = true;
}
