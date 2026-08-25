import { instantiateEventSubgraph } from "../gameplay/event-subgraph.ts";
import { createEventDebugSession, destroyEventDebugSession, seekEventDebugSession, setEventDebugBreakpoint,
stepEventDebugSession, type EventDebugContext, type EventDebugReceipt, type EventDebugSession } from "../gameplay/event-debug-session.ts";
export interface EventDebugUi {
    readonly closed: boolean;
}
interface State {
    session: EventDebugSession | null;
    eventId: string | null;
    buttons: readonly HTMLButtonElement[];
    listeners: readonly EventListener[];
    status: HTMLOutputElement;
    closed: boolean;
}
export interface EventDebugControlReceipt {
    readonly action: "breakpoint" | "seek";
    readonly eventId: string;
    readonly cursor: number;
    readonly enabled: boolean | null;
}
const states = new WeakMap<EventDebugUi, State>();
/** AX-APP-255 */
export function initializeEventDebugUi(root: Document): EventDebugUi {
    const template = root.querySelector<HTMLInputElement>("#event-subgraph-template"), namespace = root
        .querySelector<HTMLInputElement>("#event-subgraph-namespace"),
        parameterName = root.querySelector<HTMLInputElement>("#event-subgraph-parameter"),
        parameterType = root.querySelector<HTMLSelectElement>("#event-subgraph-parameter-type"), parameterSchema = root
        .querySelector<HTMLInputElement>("#event-subgraph-schema"), parameterValue = root.querySelector<HTMLInputElement>("#event-subgraph-value"),
        instantiate = root.querySelector<HTMLButtonElement>("#event-subgraph-instantiate"), breakpoint
        = root.querySelector<HTMLButtonElement>("#event-debug-breakpoint"), seek = root.querySelector<HTMLButtonElement>("#event-debug-seek"),
        step = root.querySelector<HTMLButtonElement>("#event-debug-step"), status = root.querySelector<HTMLOutputElement>("#event-debug-status");
    if (template === null || namespace === null || parameterName === null || parameterType === null || parameterSchema === null
        || parameterValue === null
        || instantiate === null || breakpoint === null || seek === null || step === null || status === null)
        throw new TypeError("Event debug UI ports are invalid");
    let state: State;
    const build = () => {
        try {
            if (state.session !== null)
                destroyEventDebugSession(state.session);
            const scalar = Number(parameterValue.value), parsed = parameterType.value === "record"
                ? Object.freeze(JSON
                    .parse(parameterValue.value) as Record<string, boolean | number | string>) : null, value = parameterType.value === "number" ? scalar
                : parameterType.value === "boolean" ? parameterValue.value === "true" ? true
                    : parameterValue.value === "false" ? false : Number.NaN
                    : parameterType.value === "record" ? parsed! : parameterValue.value;
            if (typeof value === "number" && !Number.isFinite(value))
                throw new RangeError("Parameter must be a finite number or boolean");
            const options = parameterType.value === "enum" ? Object.freeze(parameterSchema.value.split(",")
                .map(option => option.trim()).filter(Boolean).sort()) : undefined, fields = parameterType.value === "record"
                ? Object.freeze(JSON.parse(parameterSchema.value) as Record<string, "boolean" | "number" | "string">)
                : undefined, schema = Object.freeze({ name: parameterName.value,
                type: parameterType.value as "boolean" | "enum" | "number" | "record" | "string",
                ...(options === undefined ? {} : { options }),
                ...(fields === undefined ? {} : { fields }) }), definition = Object.freeze({ id: template.value, parameters: Object.freeze([schema]),
                nodes: Object.freeze([Object.freeze({ localId: "entry", kind: "event.subgraph", dueTickOffset: 0,
                        conditions: Object.freeze([Object.freeze({ kind: "data" as const, key: "debug.parameter",
                                operator: "gte" as const, value: `$${parameterName.value}` })]), effects: Object.freeze([]) })]) });
            const events = instantiateEventSubgraph(definition, Object.freeze({ namespaceId: namespace.value, startTick: 0,
                parameters: Object.freeze({ [parameterName.value]: value }) }));
            state.session = createEventDebugSession(events);
            state.eventId = events[0]!.id;
            status.textContent = `Subgraph ready · ${events.length} event · ${parameterType.value} parameter ${parameterName.value}`;
        }
        catch (error) {
            status.textContent = `Subgraph rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }, toggle = () => {
        try {
            const session = state.session!;
            const eventId = state.eventId!;
            setEventDebugBreakpoint(session, eventId, true);
            status.textContent = "Breakpoint enabled";
        }
        catch (error) {
            status.textContent = `Breakpoint rejected: ${error instanceof Error ? error.message : "build first"}`;
        }
    }, fromHere = () => {
        try {
            seekEventDebugSession(state.session!, state.eventId!);
            status.textContent = "Simulation cursor moved";
        }
        catch (error) {
            status.textContent = `Seek rejected: ${error instanceof Error ? error.message : "build first"}`;
        }
    }, next = () => {
        try {
            const receipt = stepEventDebugSession(state.session!, Object.freeze({ data: Object.freeze({}),
                inputs: Object.freeze(new Set<string>()), contacts: Object.freeze(new Set<string>()) }));
            status.textContent = `Step ${receipt.passed ? "passed" : "blocked"} · ${receipt.wouldRunEffectCount} effects`;
        }
        catch (error) {
            status.textContent = `Step unavailable: ${error instanceof Error ? error.message : "build first"}`;
        }
    };
    const listeners = [build, toggle, fromHere, next] as const, buttons = [instantiate, breakpoint, seek, step] as const;
    state = { session: null, eventId: null, buttons, listeners, status, closed: false };
    buttons.forEach((button, index) => button.addEventListener("click", listeners[index]!));
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as EventDebugUi;
    states.set(owner, state);
    return owner;
}
/** AX-APP-316 */
export function bindEventDebugUiToAuthoredNodes(owner: EventDebugUi, nodes: readonly Readonly<{
    readonly id: string;
    readonly typeId: string;
}>[], entryId: string): void {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)
        || !Array.isArray(nodes) || !Object.isFrozen(nodes))
        throw new TypeError("Event debug authored binding is invalid");
    const definitions = Object.freeze(nodes.map(node => Object.freeze({ id: node.id, kind: node.typeId,
        dueTick: node.id === entryId ? 0 : 1,
        conditions: Object.freeze([]), effects: Object.freeze([]) })));
    if (state.session !== null)
        destroyEventDebugSession(state.session);
    state.session = createEventDebugSession(definitions);
    state.eventId = entryId;
    seekEventDebugSession(state.session, entryId);
}
function requireEventDebugUi(owner: EventDebugUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner) || state.session === null)
        throw new TypeError("Event debug UI session is unavailable");
    return state;
}
/** AX-APP-323 */
export function setEventDebugUiBreakpoint(owner: EventDebugUi, eventId: string, enabled: boolean): EventDebugControlReceipt {
    const state = requireEventDebugUi(owner);
    setEventDebugBreakpoint(state.session!, eventId, enabled);
    state.status.textContent = `Breakpoint ${enabled ? "enabled" : "disabled"}`;
    return Object.freeze({ action: "breakpoint", eventId, cursor: state.session!.cursor, enabled });
}
/** AX-APP-324 */
export function seekEventDebugUi(owner: EventDebugUi, eventId: string): EventDebugControlReceipt {
    const state = requireEventDebugUi(owner);
    seekEventDebugSession(state.session!, eventId);
    state.eventId = eventId;
    state.status.textContent = "Simulation cursor moved";
    return Object.freeze({ action: "seek", eventId, cursor: state.session!.cursor, enabled: null });
}
/** AX-APP-325 */
export function stepEventDebugUi(owner: EventDebugUi, context: EventDebugContext): EventDebugReceipt {
    const state = requireEventDebugUi(owner), receipt = stepEventDebugSession(state.session!, context);
    state.status.textContent = `Step ${receipt.passed ? "passed" : "blocked"} · ${receipt.wouldRunEffectCount} effects`;
    return Object.freeze({ ...receipt });
}
/** AX-APP-256 */
export function destroyEventDebugUi(owner: EventDebugUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Event debug UI is foreign");
    if (state.closed)
        return;
    state.buttons.forEach((button, index) => button.removeEventListener("click", state.listeners[index]!));
    if (state.session !== null)
        destroyEventDebugSession(state.session);
    state.session = null;
    state.eventId = null;
    state.closed = true;
}
