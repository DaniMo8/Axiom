import { compileEventConditions, evaluateEventConditions, type EventConditionDefinition } from "./event-condition-gate.ts";
import { createEventTimeScheduler,
destroyEventTimeScheduler, drainDueAuthoredEvents, scheduleAuthoredEvent, type EventTimeScheduler } from "./event-time-scheduler.ts";
import { executeEffectTransaction, type EffectLaneCommand, type EffectLanePreparer, type EffectLane } from "./effect-transaction-coordinator.ts";
import { prepareEventChainEffectLane } from "./event-chain-effect-lane.ts";
import { recordEventFailure, type EventRetryPolicy } from "./event-retry-policy.ts";
export interface AuthoredRuntimeEventDefinition {
    readonly id: string;
    readonly kind: string;
    readonly dueTick: number;
    readonly conditions: readonly EventConditionDefinition[];
    readonly effects: readonly EffectLaneCommand[];
}
export interface AuthoredEventRuntime {
    readonly pendingCount: number;
    readonly traceCount: number;
    readonly closed: boolean;
}
export interface AuthoredEventRuntimeReceipt {
    readonly eventId: string;
    readonly tick: number;
    readonly passed: boolean;
    readonly failedCondition: number;
    readonly effectCount: number;
}
interface State {
    scheduler: EventTimeScheduler;
    definitions: Map<string, Readonly<AuthoredRuntimeEventDefinition>> | null;
    trace: AuthoredEventRuntimeReceipt[] | null;
    capacity: number;
    closed: boolean;
}
const states = new WeakMap<AuthoredEventRuntime, State>();
function requireRuntime(owner: AuthoredEventRuntime): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.definitions === null || state.trace === null || !Object.isFrozen(owner))
        throw new TypeError("authored event runtime is closed or foreign");
    return state;
}
/** AX-EVT-017 */
export function createAuthoredEventRuntime(source: readonly AuthoredRuntimeEventDefinition[], traceCapacity: number): AuthoredEventRuntime {
    if (!Array.isArray(source) || !Object.isFrozen(source) || source.length < 1 || source.length > 65536
        || !Number.isInteger(traceCapacity) || traceCapacity < 1 || traceCapacity > 65536)
        throw new RangeError("event runtime input is invalid");
    const scheduler = createEventTimeScheduler(), definitions = new Map<string, Readonly<AuthoredRuntimeEventDefinition>>();
    try {
        for (const value of source) {
            const conditions = compileEventConditions(value.conditions);
            if (!Array.isArray(value.effects) || !Object.isFrozen(value.effects) || value.effects.length > 4096 || definitions.has(value.id))
                throw new RangeError("event runtime definition is invalid");
            scheduleAuthoredEvent(scheduler, value.id, value.kind, value.dueTick);
            definitions.set(value.id, Object.freeze({ ...value, conditions, effects: Object.freeze([...value.effects]) }));
        }
    }
    catch (error) {
        destroyEventTimeScheduler(scheduler);
        throw error;
    }
    const state: State = { scheduler, definitions, trace: [], capacity: traceCapacity, closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        pendingCount: { enumerable: true, get: () => state.closed ? 0 : state.scheduler.pendingCount }, traceCount: { enumerable: true,
            get: () => state.trace?.length ?? 0 }, closed: { enumerable: true, get: () => state.closed }
    })) as AuthoredEventRuntime;
    states.set(owner, state);
    return owner;
}
/** AX-EVT-018 */
export function serviceAuthoredEventRuntime(owner:
AuthoredEventRuntime, tick: number, maximum: number, data: Readonly<Record<string, boolean | number | string>>, inputs: ReadonlySet<string>,
contacts: ReadonlySet<string>, preparers: Readonly<Record<EffectLane, EffectLanePreparer>>): readonly AuthoredEventRuntimeReceipt[] {
    const state = requireRuntime(owner), due = drainDueAuthoredEvents(state.scheduler, tick, maximum), receipts: AuthoredEventRuntimeReceipt[] = [];
    for (const command of due) {
        const definition = state.definitions!.get(command.eventId)!;
        const condition = evaluateEventConditions(definition.conditions, data, inputs, contacts);
        if (condition.passed && definition.effects.length > 0)
            executeEffectTransaction(definition.effects, preparers);
        const receipt = Object.freeze({ eventId: command.eventId, tick, passed: condition.passed,
            failedCondition: condition.failedIndex, effectCount: condition.passed ? definition.effects.length : 0 });
        receipts.push(receipt);
        state.trace!.push(receipt);
        if (state.trace!.length > state.capacity)
            state.trace!.shift();
    }
    return Object.freeze(receipts);
}
/** AX-EVT-019 */
export function readAuthoredEventRuntimeTrace(owner: AuthoredEventRuntime): readonly AuthoredEventRuntimeReceipt[] {
    return Object.freeze(requireRuntime(owner).trace!.map(value => Object.freeze({ ...value })));
}
/** AX-EVT-020 */
export function destroyAuthoredEventRuntime(owner: AuthoredEventRuntime): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("authored event runtime is foreign");
    if (!state.closed) {
        destroyEventTimeScheduler(state.scheduler);
        state.definitions = null;
        state.trace = null;
        state.closed = true;
    }
}
/** AX-EVT-026 */
export function createAuthoredEventChainPreparer(owner: AuthoredEventRuntime): EffectLanePreparer {
    const state = requireRuntime(owner);
    return Object.freeze((commands: readonly EffectLaneCommand[]) => prepareEventChainEffectLane(state.scheduler, commands));
}
/** AX-EVT-031 */
export function serviceAuthoredEventRuntimeWithRetry(owner: AuthoredEventRuntime,
policy: EventRetryPolicy, tick: number, maximum: number, data: Readonly<Record<string, boolean | number | string>>, inputs: ReadonlySet<string>,
contacts: ReadonlySet<string>, preparers: Readonly<Record<EffectLane, EffectLanePreparer>>): readonly AuthoredEventRuntimeReceipt[] {
    const state = requireRuntime(owner);
    if (policy.closed)
        throw new TypeError("Event retry policy is closed");
    const due = drainDueAuthoredEvents(state.scheduler, tick, maximum), receipts: AuthoredEventRuntimeReceipt[] = [];
    for (const command of due) {
        const definition = state.definitions!.get(command.eventId)!, condition = evaluateEventConditions(definition.conditions, data, inputs, contacts);
        let receipt: AuthoredEventRuntimeReceipt;
        if (!condition.passed)
            receipt = Object.freeze({ eventId: command.eventId, tick, passed: false,
                failedCondition: condition.failedIndex, effectCount: 0 });
        else
            try {
                if (definition.effects.length > 0)
                    executeEffectTransaction(definition.effects, preparers);
                receipt = Object.freeze({ eventId: command.eventId, tick, passed: true, failedCondition: -1,
                    effectCount: definition.effects.length });
            }
            catch (error) {
                const decision = recordEventFailure(policy,
                command.eventId, tick, error instanceof Error ? error.message.slice(0, 512) || "effect failure" : "effect failure");
                if (decision.retry)
                    scheduleAuthoredEvent(state.scheduler, command.eventId, definition.kind, decision.dueTick);
                receipt = Object.freeze({ eventId: command.eventId, tick, passed: false, failedCondition: -2, effectCount: 0 });
            }
        receipts.push(receipt);
        state.trace!.push(receipt);
        if (state.trace!.length > state.capacity)
            state.trace!.shift();
    }
    return Object.freeze(receipts);
}
