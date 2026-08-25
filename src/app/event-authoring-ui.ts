import { compileAuthoredEventProgram,
destroyAuthoredEventProgram, type AuthoredEventNode, type AuthoredEventProgram } from "../gameplay/authored-event-program.ts";
import { queryEventEffectCapabilities, type EventEffectCatalog } from "../gameplay/event-effect-catalog.ts";
import { validateAndStageEventEffect } from "../gameplay/event-authoring-discovery.ts";
import type { AuthoredEventRuntimeReceipt } from "../gameplay/authored-event-runtime.ts";
import type { EventDeadLetter } from "../gameplay/event-retry-policy.ts";
import { projectAuthoredEventGraph } from "../gameplay/event-graph-projection.ts";
export type EventAuthoringNavigator = (domain: "world" | "assets" | "game" | "data", sourceId: string | null) => void;
export interface EventAuthoringUi {
    readonly nodeCount: number;
    readonly closed: boolean;
}
export interface EventAuthoringEditReceipt {
    readonly operation: number;
    readonly nodeId: string;
    readonly typeId: string;
    readonly targetEntityId: string | null;
    readonly nodeCount: number;
}
export interface EventAuthoringEdgeReceipt {
    readonly operation: number;
    readonly nodeId: string;
    readonly nextIds: readonly string[];
}
export interface UnsupportedEventEffect {
    readonly typeId: string;
    readonly reason: string;
}
interface State {
    root: Document | null;
    list: HTMLElement | null;
    type: HTMLSelectElement | null;
    target: HTMLInputElement | null;
    reveal: HTMLButtonElement | null;
    payload: HTMLInputElement | null;
    add: HTMLButtonElement | null;
    apply: HTMLButtonElement | null;
    remove: HTMLButtonElement | null;
    status: HTMLOutputElement | null;
    readiness: HTMLOutputElement | null;
    blockers: HTMLElement | null;
    nodes: AuthoredEventNode[];
    program: AuthoredEventProgram | null;
    catalog: EventEffectCatalog | null;
    payloads: Map<string, string>;
    selected: string;
    sequence: number;
    operation: number;
    listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]>;
    navigator: EventAuthoringNavigator | null;
    allowedTypes: readonly string[];
    pendingPortNodeId: string | null;
    selectionPublisher: ((nodeId: string) => void) | null;
    graphPositions: Map<string, readonly [
        number,
        number
    ]>;
    closed: boolean;
}
const states = new WeakMap<EventAuthoringUi, State>(), entityId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function requireUi(ui: EventAuthoringUi): State {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("Event authoring UI is closed or foreign");
    return state;
}
/** AX-APP-247 */
export function publishEventRuntimeTrace(ui: EventAuthoringUi, receipts: readonly AuthoredEventRuntimeReceipt[]): void {
    const state = requireUi(ui);
    if (!Array.isArray(receipts) || !Object.isFrozen(receipts) || receipts.length > 4096
        || receipts.some(receipt => !Object.isFrozen(receipt)))
        throw new TypeError("Event runtime receipts are invalid");
    const passed = receipts.filter(receipt =>
    receipt.passed).length, effects = receipts.reduce((sum, receipt) => sum + receipt.effectCount, 0), failed = receipts.length - passed;
    state.status!.textContent = receipts.length === 0 ? "Runtime trace · no due events"
        : `Runtime trace · ${passed} passed · ${failed} gated · ${effects} effects committed`;
    const fragment = state.root!.createDocumentFragment();
    for (const receipt of receipts) {
        const item = state.root!.createElement("li"), button = state.root!.createElement("button");
        button.type = "button";
        button.dataset["eventTraceNode"] = receipt.eventId;
        const result = receipt.passed ? `${receipt.effectCount} effects` : `gated at ${receipt.failedCondition}`;
        button.textContent = `${receipt.eventId.slice(0, 8)} · tick ${receipt.tick} · ${result}`;
        item.append(button);
        fragment.append(item);
    }
    state.blockers!.replaceChildren(fragment);
}
/** AX-APP-253 */
export function publishEventDeadLetters(ui: EventAuthoringUi, letters: readonly EventDeadLetter[]): void {
    const state = requireUi(ui);
    if (!Array.isArray(letters) || !Object.isFrozen(letters) || letters.length > 4096 || letters.some(value => !Object.isFrozen(value)))
        throw new TypeError("Event dead letters are invalid");
    state.readiness!.textContent = letters.length === 0 ? "Event runtime healthy · no dead letters"
        : `Event runtime needs attention · ${letters.length} dead letter${letters.length === 1 ? "" : "s"}`;
}
function ownedNodes(nodes: readonly AuthoredEventNode[]): AuthoredEventNode[] {
    return nodes.map(node => Object.freeze({ id: node.id, typeId: node.typeId, targetEntityId: node.targetEntityId,
        nextIds: Object.freeze([...node.nextIds]) }));
}
function publish(state: State, message: string): void {
    const documentValue = state.root!, fragment = documentValue.createDocumentFragment();
    const graph = state.nodes.length === 0 ? Object.freeze([]) : projectAuthoredEventGraph(Object.freeze([...state.nodes]));
    state.nodes.forEach((node, index) => {
        const row = documentValue.createElement("div"),
        button = documentValue.createElement("button"), order = documentValue.createElement("small"), label = documentValue.createElement("span");
        row.className = "event-graph-node";
        row.dataset["graphDepth"] = String(graph[index]!.depth);
        row.draggable = true;
        row.dataset["eventNodeId"] = node.id;
        const position = state.graphPositions.get(node.id);
        if (position !== undefined)
            row.style.transform = `translate(${position[0]}px, ${position[1]}px)`;
        row.dataset["graphOrder"] = String(index);
        row.style.marginInlineStart = `${graph[index]!.depth * 18}px`;
        button.type = "button";
        button.className = "event-node-row";
        button.dataset["eventNodeId"] = node.id;
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(node.id === state.selected));
        order.textContent = `${String(index + 1).padStart(2, "0")} · D${graph[index]!.depth}`;
        button.title = graph[index]!.summary;
        const edges = documentValue.createElement("small");
        label.textContent = node.typeId;
        edges.textContent = `→ ${node.nextIds.length}`;
        edges.setAttribute("aria-label", `${node.nextIds.length} outgoing edges`);
        button.append(order, label, edges);
        const input = documentValue.createElement("button"), output = documentValue.createElement("button");
        input.type = "button";
        input.dataset["eventPort"] = "target";
        input.dataset["eventPortNodeId"] = node.id;
        input.setAttribute("aria-label", `Connect into ${node.typeId}`);
        input.textContent = "◉";
        output.type = "button";
        output.dataset["eventPort"] = "source";
        output.dataset["eventPortNodeId"] = node.id;
        output.setAttribute("aria-label", `Connect from ${node.typeId}`);
        output.textContent = "◉";
        row.append(input, button, output);
        fragment.append(row);
    });
    state.list!.replaceChildren(fragment);
    const selected = state.nodes.find(node => node.id === state.selected)!;
    state.type!.value = selected.typeId;
    state.target!.value = selected.targetEntityId ?? "";
    state.reveal!.disabled = selected.targetEntityId === null;
    state.payload!.value = state.payloads.get(selected.id) ?? "";
    state.selectionPublisher?.(selected.id);
    state.remove!.disabled = state.nodes.length === 1 || selected.nextIds.length !== 0;
    state.status!.textContent = message;
    state.readiness!.textContent = `Project not ready · active event authority valid · ${state.nodes.length} typed nodes`;
    const blockerFragment = documentValue.createDocumentFragment();
    for (const blocker of [Object.freeze({ message: "Capability providers require project configuration", domain: "assets" as const }),
        Object.freeze({ message: "Runtime condition/effect dispatch is not connected", domain: "game" as const })]) {
        const item = documentValue.createElement("li"), button = documentValue.createElement("button");
        button.type = "button";
        button.textContent = blocker.message;
        button.dataset["readinessDomain"] = blocker.domain;
        item.append(button);
        blockerFragment.append(item);
    }
    state.blockers!.replaceChildren(blockerFragment);
}
function commitCandidate(state: State, candidate: AuthoredEventNode[], candidatePayloads: Map<string, string>, selected: string, message: string): void {
    const frozen = Object.freeze(ownedNodes(candidate)), program = compileAuthoredEventProgram(frozen), previous = state.program!;
    state.nodes = [...frozen];
    state.program = program;
    state.payloads = candidatePayloads;
    state.selected = selected;
    destroyAuthoredEventProgram(previous);
    publish(state, message);
}
function nextNodeId(state: State): string {
    state.sequence += 1;
    if (!Number.isSafeInteger(state.sequence) || state.sequence > 0xffffffff)
        throw new RangeError("Event node identity capacity is exhausted");
    return state.sequence.toString(16).padStart(32, "0");
}
/** AX-APP-158 */
export function initializeEventAuthoringUi(root: Document, catalog: EventEffectCatalog): EventAuthoringUi {
    if (root === null || typeof root !== "object" || typeof root.getElementById !== "function")
        throw new TypeError("Event authoring document is invalid");
    const get = (id: string): HTMLElement | null => root.getElementById(id),
    list = get("event-node-list"), type = get("event-node-type"), target = get("event-node-target"), payload = get("event-node-payload"),
    add = get("event-node-add"), apply = get("event-node-apply"), remove = get("event-node-delete"), reveal = get("event-node-target-reveal"),
    status = get("event-authoring-status"), readiness = get("project-readiness-status"), blockers = get("project-readiness-blockers");
    if (!(list instanceof HTMLElement) || !(type instanceof HTMLSelectElement) || !(target instanceof HTMLInputElement)
        || !(payload instanceof HTMLInputElement) || !(reveal instanceof HTMLButtonElement)
        || !(add instanceof HTMLButtonElement) || !(apply instanceof HTMLButtonElement) || !(remove instanceof HTMLButtonElement)
        || !(status instanceof HTMLOutputElement) || !(readiness instanceof HTMLOutputElement) || !(blockers instanceof HTMLElement)
        || [list, type, target, payload, add, apply, remove, reveal, status, readiness, blockers].some(port => !port.isConnected))
        throw new Error("Event authoring ports are invalid");
    const initial = Object.freeze({ id: "00000000000000000000000000000001", typeId: "input.activate", targetEntityId: null,
        nextIds: Object.freeze([]) }), program = compileAuthoredEventProgram(Object.freeze([initial]));
    const effectTypes = queryEventEffectCapabilities(catalog, Object.freeze({ prefix: "", payloadKind: null, maximum: 256 }))
        .map(capability => capability.typeId), allowedTypes = Object.freeze(["input.activate", "condition.flag", ...effectTypes]);
    type.replaceChildren(...allowedTypes.map(value => {
        const option = root.createElement("option");
        option.value = value;
        option.textContent = value;
        return option;
    }));
    const state: State = { root, list, type, target, reveal, payload, add, apply, remove, status, readiness, blockers, nodes: [initial], program,
        catalog, payloads: new Map([[initial.id, ""]]), selected: initial.id, sequence: 1, operation: 0, listeners: [], navigator: null,
        allowedTypes, pendingPortNodeId: null, selectionPublisher: null, graphPositions: new Map(), closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { nodeCount: { enumerable: true, get: () => state.nodes.length },
        closed: { enumerable: true, get: () => state.closed } })) as EventAuthoringUi;
    states.set(facade, state);
    const onList = ((event: Event) => {
        const targetElement = event.target;
        if (!(targetElement instanceof Element))
            return;
        const port = targetElement.closest<HTMLElement>("[data-event-port]"), portNodeId = port?.dataset["eventPortNodeId"];
        if (port !== null && portNodeId !== undefined) {
            if (port.dataset["eventPort"] === "source") {
                state.pendingPortNodeId = portNodeId;
                state.status!.textContent = `Choose a target port for ${portNodeId.slice(0, 8)}`;
                return;
            }
            const sourceId = state.pendingPortNodeId;
            if (sourceId === null) {
                state.status!.textContent = "Choose a source port first";
                return;
            }
            try {
                const source = state.nodes.find(node => node.id === sourceId)!;
                applyEventAuthoringEdges(facade, sourceId, Object.freeze([...new Set([...source.nextIds, portNodeId])].sort()));
                state.pendingPortNodeId = null;
                state.status!.textContent = `Connected ${sourceId.slice(0, 8)} to ${portNodeId.slice(0, 8)}`;
            }
            catch (error) {
                state.status!.textContent = `Edge rejected: ${error instanceof Error ? error.message : "invalid graph"}`;
            }
            return;
        }
        const id = targetElement.closest<HTMLElement>("[data-event-node-id]")?.dataset["eventNodeId"];
        if (id !== undefined && state.nodes.some(node => node.id === id)) {
            state.selected = id;
            publish(state, "Event node selected");
        }
    }) as EventListener;
    const onGraphKey = ((event: Event) => {
        if (!(event instanceof KeyboardEvent) || !event.altKey || event.key !== "ArrowDown")
            return;
        event.preventDefault();
        const index = state.nodes.findIndex(node => node.id === state.selected), next = state.nodes[index + 1];
        if (next === undefined) {
            state.status!.textContent = "No following node is available to connect";
            return;
        }
        const selected = state.nodes[index]!;
        if (selected.nextIds.includes(next.id)) {
            state.status!.textContent = "Selected nodes are already connected";
            return;
        }
        try {
            applyEventAuthoringEdges(facade, selected.id, Object.freeze([...selected.nextIds, next.id].sort()));
            state.status!.textContent = `Connected ${selected.id.slice(0, 8)} to ${next.id.slice(0, 8)}`;
        }
        catch (error) {
            state.status!.textContent = `Edge rejected: ${error instanceof Error ? error.message : "invalid graph"}`;
        }
    }) as EventListener;
    const onGraphDrag = ((event: Event) => {
        if (!(event instanceof DragEvent))
            return;
        const target = event.target;
        if (!(target instanceof Element))
            return;
        const nodeId = target.closest<HTMLElement>("[data-event-node-id]")?.dataset["eventNodeId"];
        if (nodeId === undefined)
            return;
        const bounds = state.list!.getBoundingClientRect(), x = Math.round(event.clientX - bounds.left), y = Math.round(event.clientY - bounds.top);
        if (!Number.isFinite(x) || !Number.isFinite(y))
            return;
        state.graphPositions.set(nodeId, Object.freeze([Math.max(-2048, Math.min(2048, x)), Math.max(-2048, Math.min(2048, y))]));
        publish(state, "Event graph node repositioned");
    }) as EventListener;
    const onAdd = (() => {
        const id = nextNodeId(state), prior = state.nodes[state.nodes.length - 1]!;
        const candidate = state.nodes.map(node => node.id === prior.id ? Object.freeze({ ...node, nextIds: Object.freeze([id]) }) : node);
        candidate.push(Object.freeze({ id, typeId: "data.number", targetEntityId: null, nextIds: Object.freeze([]) }));
        const candidatePayloads = new Map(state.payloads);
        candidatePayloads.set(id, "0");
        commitCandidate(state, candidate, candidatePayloads, id, "Typed event node added");
    }) as EventListener;
    const onApply = (() => {
        const typeId = type.value, targetId = target.value.trim().toLowerCase();
        if (!state.allowedTypes.includes(typeId) || targetId.length > 0 && !entityId.test(targetId)) {
            status.textContent = "Node requires an approved type and optional stable entity UUID";
            return;
        }
        if (!["input.activate", "condition.flag"].includes(typeId)) {
            try {
                const payloadValue = typeId === "data.number" ? Number(payload.value) : JSON.parse(payload.value) as unknown, receipt
                = validateAndStageEventEffect(state.catalog!, typeId, state.selected, targetId.length === 0 ? null : targetId, 0, 0, payloadValue);
                if (!receipt.accepted) {
                    status.textContent = receipt.message;
                    (receipt.field === "targetEntityId" ? target : receipt.field === "typeId" ? type : payload).focus();
                    return;
                }
            }
            catch {
                status.textContent = "Payload must be valid JSON for this effect type.";
                payload.focus();
                return;
            }
        }
        const candidate = state.nodes.map(node => node.id === state.selected ? Object.freeze({ ...node, typeId,
            targetEntityId: targetId.length === 0 ? null : targetId }) : node);
        const candidatePayloads = new Map(state.payloads);
        candidatePayloads.set(state.selected, payload.value);
        commitCandidate(state, candidate, candidatePayloads, state.selected, "Typed event node updated");
    }) as EventListener;
    const onRemove = (() => {
        const selected = state.nodes.find(node => node.id === state.selected)!;
        if (state.nodes.length === 1 || selected.nextIds.length !== 0) {
            status.textContent = "Only a terminal non-entry node can be deleted";
            return;
        }
        const candidate = state.nodes.filter(node => node.id !== selected.id).map(node => node.nextIds.includes(selected.id)
            ? Object.freeze({ ...node, nextIds: Object.freeze(node.nextIds.filter(id => id !== selected.id)) }) : node);
        const candidatePayloads = new Map(state.payloads);
        candidatePayloads.delete(selected.id);
        commitCandidate(state, candidate, candidatePayloads, candidate[candidate.length - 1]!.id, "Terminal event node deleted");
    }) as EventListener;
    const onNavigate = ((event: Event) => {
        const targetElement = event.target;
        if (!(targetElement instanceof Element))
            return;
        const domain = targetElement.closest<HTMLElement>("[data-readiness-domain]")?.dataset["readinessDomain"];
        const traceNode = targetElement.closest<HTMLElement>("[data-event-trace-node]")?.dataset["eventTraceNode"];
        const selectedTarget = state.nodes.find(node => node.id === state.selected)?.targetEntityId ?? null;
        if (traceNode !== undefined && state.nodes.some(node => node.id === traceNode)) {
            state.selected = traceNode;
            publish(state, `Selected runtime Event ${traceNode.slice(0, 8)}`);
            state.navigator?.("game", traceNode);
        }
        else if (targetElement === state.reveal && selectedTarget !== null)
            state.navigator?.("world", selectedTarget);
        else if (domain === "world" || domain === "assets" || domain === "game" || domain === "data")
            state.navigator?.(domain, null);
        if (state.navigator === null)
            state.status!.textContent = "Navigation is unavailable in this session";
    }) as EventListener;
    for (const [port, eventType, listener] of [[list, "click", onList], [list, "keydown", onGraphKey], [list, "dragend", onGraphDrag],
        [add, "click", onAdd], [apply, "click", onApply],
        [remove, "click", onRemove], [reveal, "click", onNavigate], [blockers, "click", onNavigate]] as const) {
        port.addEventListener(eventType, listener);
        state.listeners.push([port, eventType, listener]);
    }
    publish(state, "Active typed event authority ready");
    return facade;
}
/** AX-APP-159 */
export function readEventAuthoringNodes(ui: EventAuthoringUi): readonly AuthoredEventNode[] {
    return Object.freeze(ownedNodes(requireUi(ui).nodes));
}
/** AX-APP-293 */
export function selectEventAuthoringNode(ui: EventAuthoringUi, nodeId: string): void {
    const state = requireUi(ui);
    if (!state.nodes.some(node => node.id === nodeId))
        throw new RangeError("Event authoring node is unavailable");
    state.selected = nodeId;
    publish(state, `Selected Play entry ${nodeId.slice(0, 8)}`);
}
/** AX-APP-351 */
export function applyEventAuthoringEdit(ui:
EventAuthoringUi, nodeId: string, typeId: string, targetEntityId: string | null, payload: string): EventAuthoringEditReceipt {
    const state = requireUi(ui), target = targetEntityId?.trim().toLowerCase() ?? null;
    if (!state.nodes.some(node => node.id === nodeId) || !state.allowedTypes.includes(typeId)
        || target !== null && !entityId.test(target) || typeof payload !== "string" || payload.length > 65536)
        throw new RangeError("Event authoring edit is invalid");
    if (!["input.activate", "condition.flag"].includes(typeId)) {
        let value: unknown;
        try {
            value = typeId === "data.number" ? Number(payload) : JSON.parse(payload) as unknown;
        }
        catch {
            throw new RangeError("Event authoring payload is invalid");
        }
        const staged = validateAndStageEventEffect(state.catalog!, typeId, nodeId, target, 0, 0, value);
        if (!staged.accepted)
            throw new RangeError(staged.message);
    }
    const candidate = state.nodes.map(node => node.id === nodeId ? Object.freeze({ ...node, typeId,
        targetEntityId: target }) : node), candidatePayloads = new Map(state.payloads);
    candidatePayloads.set(nodeId, payload);
    state.selected = nodeId;
    commitCandidate(state, candidate, candidatePayloads, nodeId, "Typed event node updated by command");
    return Object.freeze({ operation: ++state.operation, nodeId, typeId, targetEntityId: target, nodeCount: state.nodes.length });
}
/** AX-APP-352 */
export function applyEventAuthoringEdges(ui: EventAuthoringUi, nodeId: string, nextIds: readonly string[]): EventAuthoringEdgeReceipt {
    const state = requireUi(ui);
    if (!state.nodes.some(node => node.id === nodeId) || !Array.isArray(nextIds) || !Object.isFrozen(nextIds)
        || nextIds.length > 256)
        throw new RangeError("Event authoring edges are invalid");
    const owned = Object.freeze([...nextIds]), candidate = state.nodes.map(node => node.id === nodeId
        ? Object.freeze({ ...node, nextIds: owned }) : node), program = compileAuthoredEventProgram(Object.freeze(candidate));
    destroyAuthoredEventProgram(program);
    commitCandidate(state, candidate, new Map(state.payloads), nodeId, "Event graph edges updated by command");
    return Object.freeze({ operation: ++state.operation, nodeId, nextIds: Object.freeze([...owned]) });
}
/** AX-APP-184 */
export function setEventAuthoringNavigator(ui: EventAuthoringUi, navigator: EventAuthoringNavigator | null): void {
    const state = requireUi(ui);
    if (navigator !== null && typeof navigator !== "function")
        throw new TypeError("Event authoring navigator is invalid");
    state.navigator = navigator;
}
/** AX-APP-393 */
export function setEventAuthoringSelectionPublisher(ui: EventAuthoringUi, publisher: ((nodeId: string) => void) | null): void {
    const state = requireUi(ui);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("Event selection publisher is invalid");
    state.selectionPublisher = publisher;
    publisher?.(state.selected);
}
/** AX-APP-273 */
export function setEventAuthoringUnsupportedEffects(ui: EventAuthoringUi, effects: readonly UnsupportedEventEffect[]): void {
    const state = requireUi(ui);
    if (!Object.isFrozen(effects) || effects.length > 256 || effects.some(effect => !Object.isFrozen(effect)
        || !state.allowedTypes.includes(effect.typeId) || effect.reason.length < 1 || effect.reason.length > 256))
        throw new RangeError("Unsupported Event effects are invalid");
    const byType = new Map(effects.map(effect => [effect.typeId, effect.reason]));
    for (const option of state.type!.options) {
        const reason = byType.get(option.value);
        option.disabled = reason !== undefined;
        option.title = reason ?? "";
    }
    const selectedReason = byType.get(state.nodes.find(node => node.id === state.selected)!.typeId);
    if (selectedReason !== undefined)
        state.status!.textContent = `Effect unavailable: ${selectedReason}`;
}
/** AX-APP-165 */
export function replaceEventAuthoringNodes(ui: EventAuthoringUi, nodes: readonly AuthoredEventNode[]): void {
    const state = requireUi(ui), frozen = Object.freeze(ownedNodes(nodes)), program = compileAuthoredEventProgram(frozen), previous = state.program!;
    const restoredTypes = [...new Set(frozen.map(node => node.typeId))].sort();
    for (const typeId of restoredTypes)
        if (![...state.type!.options].some(option => option.value === typeId)) {
            const option = state.root!.createElement("option");
            option.value = typeId;
            option.textContent = typeId;
            state.type!.append(option);
        }
    state.nodes = [...frozen];
    state.program = program;
    state.selected = frozen[0]!.id;
    state.sequence = frozen.reduce((maximum, node) => Math.max(maximum, Number.parseInt(node.id.slice(-8), 16)), 0);
    state.payloads = new Map(frozen.map(node => [node.id, ""]));
    destroyAuthoredEventProgram(previous);
    publish(state, "Authored Events restored");
}
/** AX-APP-160 */
export function destroyEventAuthoringUi(ui: EventAuthoringUi): void {
    const state = states.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("Event authoring UI is foreign");
    if (state.closed)
        return;
    for (const [port, eventType, listener] of state.listeners)
        port.removeEventListener(eventType, listener);
    state.listeners.length = 0;
    destroyAuthoredEventProgram(state.program!);
    state.nodes = [];
    state.payloads.clear();
    state.graphPositions.clear();
    state.pendingPortNodeId = null;
    state.selectionPublisher = null;
    state.program = null;
    state.root = null;
    state.list = null;
    state.type = null;
    state.target = null;
    state.reveal = null;
    state.payload = null;
    state.catalog = null;
    state.navigator = null;
    state.add = null;
    state.apply = null;
    state.remove = null;
    state.status = null;
    state.readiness = null;
    state.blockers = null;
    state.closed = true;
}
