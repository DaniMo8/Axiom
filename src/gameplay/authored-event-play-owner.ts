import type { AuthoredEventNode } from "./authored-event-program.ts";
import { createAuthoredEventChainPreparer, createAuthoredEventRuntime, destroyAuthoredEventRuntime,
serviceAuthoredEventRuntime, type AuthoredEventRuntime, type AuthoredEventRuntimeReceipt } from "./authored-event-runtime.ts";
import { lowerEventNodeRuntimeAuthority, type EventNodeRuntimeRecord } from "./event-node-runtime-authority.ts";
import type { EffectLane, EffectLanePreparer } from "./effect-transaction-coordinator.ts";
export interface AuthoredEventConditionSnapshot {
    readonly generation: number;
    readonly data: Readonly<Record<string, boolean | number | string>>;
    readonly inputs: ReadonlySet<string>;
    readonly contacts: ReadonlySet<string>;
}
export interface AuthoredEventPlayOwner {
    readonly pendingCount: number;
    readonly generation: number;
    readonly closed: boolean;
}
interface State {
    runtime: AuthoredEventRuntime | null;
    generation: number;
    data: Readonly<Record<string, boolean | number | string>>;
    inputs: ReadonlySet<string>;
    contacts: ReadonlySet<string>;
    preparers: Readonly<Record<EffectLane, EffectLanePreparer>> | null;
    closed: boolean;
}
const states = new WeakMap<AuthoredEventPlayOwner, State>(), key = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
function requireOwner(owner: AuthoredEventPlayOwner): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.runtime === null || state.preparers === null || !Object.isFrozen(owner))
        throw new TypeError("Authored Event Play owner is closed or foreign");
    return state;
}
function compileKeys(values: readonly string[], label: string): ReadonlySet<string> {
    if (!Object.isFrozen(values) || values.length > 65536)
        throw new RangeError(`${label} condition publication is invalid`);
    const result = new Set<string>();
    for (const value of values) {
        if (!key.test(value) || result.has(value))
            throw new RangeError(`${label} condition publication is invalid`);
        result.add(value);
    }
    return result;
}
/** AX-EVT-049 */
export function createAuthoredEventPlayOwner(nodes: readonly AuthoredEventNode[], records: readonly EventNodeRuntimeRecord[], traceCapacity:
number, preparers: Readonly<Omit<Record<EffectLane, EffectLanePreparer>, "event">>, actionPreparer?: EffectLanePreparer): AuthoredEventPlayOwner {
    if (!Object.isFrozen(preparers))
        throw new TypeError("Authored Event Play preparers are invalid");
    const runtime = createAuthoredEventRuntime(lowerEventNodeRuntimeAuthority(nodes, records), traceCapacity), state: State = {
        runtime, generation: 0, data: Object.freeze({}), inputs: new Set(), contacts: new Set(), preparers: null, closed: false
    };
    const chainPreparer = createAuthoredEventChainPreparer(runtime), eventPreparer: EffectLanePreparer = actionPreparer === undefined ? chainPreparer
        : Object.freeze(commands => {
            const chains = Object.freeze(commands.filter(command =>
            command.typeId === "event.chain")), actions = Object.freeze(commands.filter(command => command.typeId !== "event.chain")),
            chain = chains.length === 0 ? null : chainPreparer(chains), action = actions.length === 0 ? null : actionPreparer(actions);
            let closed = false;
            return Object.freeze({ commit: () => {
                    if (closed)
                        throw new TypeError("Event action candidate is closed");
                    chain?.commit();
                    try {
                        action?.commit();
                    }
                    catch (error) {
                        chain?.rollback();
                        throw error;
                    }
                },
                rollback: () => {
                    if (closed)
                        return;
                    action?.rollback();
                    chain?.rollback();
                    closed = true;
                } });
        });
    state.preparers = Object.freeze({ ...preparers, event: eventPreparer });
    const owner = Object.freeze(Object.defineProperties({}, { pendingCount: { enumerable: true, get: () => state.runtime?.pendingCount ?? 0 },
        generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed } })) as AuthoredEventPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-EVT-050 */
export function publishAuthoredEventConditions(owner: AuthoredEventPlayOwner, expectedGeneration: number,
data: Readonly<Record<string, boolean | number | string>>, inputs: readonly string[], contacts: readonly string[]): AuthoredEventConditionSnapshot {
    const state = requireOwner(owner);
    if (expectedGeneration !== state.generation || !Object.isFrozen(data) || Object.keys(data).length > 65536)
        throw new RangeError("Authored Event condition publication is stale or invalid");
    const dataCopy: Record<string, boolean | number | string> = {};
    for (const [name, value] of Object.entries(data)) {
        if (!key.test(name) || !["boolean", "number", "string"].includes(typeof value) || typeof value === "number" && !Number.isFinite(value)
            || typeof value === "string" && value.length > 4096)
            throw new RangeError("Authored Event data condition is invalid");
        dataCopy[name] = value;
    }
    state.data = Object.freeze(dataCopy);
    state.inputs = compileKeys(inputs, "input");
    state.contacts = compileKeys(contacts, "contact");
    state.generation += 1;
    return readAuthoredEventConditions(owner);
}
/** AX-EVT-051 */
export function readAuthoredEventConditions(owner: AuthoredEventPlayOwner): AuthoredEventConditionSnapshot {
    const state = requireOwner(owner);
    return Object.freeze({ generation: state.generation, data: Object.freeze({ ...state.data }),
        inputs: new Set(state.inputs), contacts: new Set(state.contacts) });
}
/** AX-EVT-052 */
export function serviceAuthoredEventPlayOwner(owner: AuthoredEventPlayOwner, tick: number, maximum: number): readonly AuthoredEventRuntimeReceipt[] {
    const state = requireOwner(owner);
    return serviceAuthoredEventRuntime(state.runtime!, tick, maximum, state.data, state.inputs, state.contacts, state.preparers!);
}
/** AX-EVT-053 */
export function destroyAuthoredEventPlayOwner(owner: AuthoredEventPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Authored Event Play owner is foreign");
    if (state.closed)
        return;
    destroyAuthoredEventRuntime(state.runtime!);
    state.runtime = null;
    state.preparers = null;
    state.data = Object.freeze({});
    state.inputs = new Set();
    state.contacts = new Set();
    state.closed = true;
}
