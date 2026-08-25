import type { AuthoredRuntimeEventDefinition } from "./authored-event-runtime.ts";
import { evaluateEventConditions } from "./event-condition-gate.ts";
export interface EventDebugSession {
    readonly cursor: number;
    readonly eventCount: number;
    readonly closed: boolean;
}
export interface EventDebugContext {
    readonly data: Readonly<Record<string, boolean | number | string>>;
    readonly inputs: ReadonlySet<string>;
    readonly contacts: ReadonlySet<string>;
}
export interface EventDebugReceipt {
    readonly eventId: string;
    readonly dueTick: number;
    readonly passed: boolean;
    readonly failedCondition: number;
    readonly wouldRunEffectCount: number;
    readonly breakpoint: boolean;
    readonly complete: boolean;
}
interface State {
    definitions: readonly AuthoredRuntimeEventDefinition[] | null;
    breakpoints: Set<string> | null;
    cursor: number;
    closed: boolean;
}
const states = new WeakMap<EventDebugSession, State>();
const stableId = /^[0-9a-f]{32}$/u;
function requireDebugSession(owner: EventDebugSession): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.definitions === null || state.breakpoints === null)
        throw new TypeError("Event debug session is closed or foreign");
    return state;
}
/** AX-EVT-035 */
export function createEventDebugSession(definitions: readonly AuthoredRuntimeEventDefinition[]): EventDebugSession {
    if (!Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 65536)
        throw new RangeError("Event debug definitions are invalid");
    const ids = new Set<string>();
    for (const definition of definitions) {
        if (!Object.isFrozen(definition) || !stableId.test(definition.id) || ids.has(definition.id))
            throw new RangeError("Event debug definition is invalid");
        ids.add(definition.id);
    }
    const ordered = Object.freeze([...definitions].sort((left, right) => left.dueTick - right.dueTick || left.id.localeCompare(right.id)));
    const state: State = { definitions: ordered, breakpoints: new Set(), cursor: 0, closed: false };
    const owner = Object.freeze(Object.defineProperties({}, {
        cursor: { enumerable: true, get: () => state.cursor },
        eventCount: { enumerable: true, get: () => state.definitions?.length ?? 0 },
        closed: { enumerable: true, get: () => state.closed }
    })) as EventDebugSession;
    states.set(owner, state);
    return owner;
}
/** AX-EVT-036 */
export function setEventDebugBreakpoint(owner: EventDebugSession, eventId: string, enabled: boolean): void {
    const state = requireDebugSession(owner);
    if (!stableId.test(eventId) || !state.definitions!.some(value => value.id === eventId)
        || typeof enabled !== "boolean")
        throw new RangeError("Event breakpoint is invalid");
    if (enabled)
        state.breakpoints!.add(eventId);
    else
        state.breakpoints!.delete(eventId);
}
/** AX-EVT-037 */
export function seekEventDebugSession(owner: EventDebugSession, eventId: string): void {
    const state = requireDebugSession(owner);
    const index = state.definitions!.findIndex(value => value.id === eventId);
    if (index < 0)
        throw new RangeError("Event debug target is unavailable");
    state.cursor = index;
}
/** AX-EVT-038 */
export function stepEventDebugSession(owner: EventDebugSession, context: EventDebugContext): EventDebugReceipt {
    const state = requireDebugSession(owner);
    if (!Object.isFrozen(context) || !Object.isFrozen(context.data)
        || !(context.inputs instanceof Set) || !(context.contacts instanceof Set))
        throw new TypeError("Event debug context is invalid");
    if (state.cursor >= state.definitions!.length)
        throw new RangeError("Event debug session is complete");
    const definition = state.definitions![state.cursor]!;
    const condition = evaluateEventConditions(definition.conditions, context.data, context.inputs, context.contacts);
    state.cursor += 1;
    return Object.freeze({
        eventId: definition.id,
        dueTick: definition.dueTick,
        passed: condition.passed,
        failedCondition: condition.failedIndex,
        wouldRunEffectCount: condition.passed ? definition.effects.length : 0,
        breakpoint: state.breakpoints!.has(definition.id),
        complete: state.cursor === state.definitions!.length
    });
}
/** AX-EVT-039 */
export function destroyEventDebugSession(owner: EventDebugSession): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Event debug session is foreign");
    if (state.closed)
        return;
    state.definitions = null;
    state.breakpoints!.clear();
    state.breakpoints = null;
    state.closed = true;
}
