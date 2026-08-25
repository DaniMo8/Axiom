export interface EventRetryDecision {
    readonly retry: boolean;
    readonly attempt: number;
    readonly dueTick: number;
    readonly deadLettered: boolean;
}
export interface EventDeadLetter {
    readonly eventId: string;
    readonly attempt: number;
    readonly tick: number;
    readonly reason: string;
}
export interface EventRetryPolicy {
    readonly deadLetterCount: number;
    readonly closed: boolean;
}
interface State {
    attempts: Map<string, number> | null;
    dead: EventDeadLetter[] | null;
    maximumAttempts: number;
    baseDelay: number;
    capacity: number;
    closed: boolean;
}
const states = new WeakMap<EventRetryPolicy, State>(), id = /^[0-9a-f]{32}$/u;
function requirePolicy(owner: EventRetryPolicy): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.attempts === null || state.dead === null || !Object.isFrozen(owner))
        throw new TypeError("Event retry policy is closed or foreign");
    return state;
}
/** AX-EVT-027 */
export function createEventRetryPolicy(maximumAttempts: number, baseDelayTicks: number, deadLetterCapacity: number): EventRetryPolicy {
    if (!Number.isInteger(maximumAttempts) || maximumAttempts < 0 || maximumAttempts > 16 || !Number.isSafeInteger(baseDelayTicks)
        || baseDelayTicks < 1 || baseDelayTicks > 1000000 || !Number.isInteger(deadLetterCapacity) || deadLetterCapacity < 1 || deadLetterCapacity > 65536)
        throw new RangeError("Event retry policy input is invalid");
    const state: State = { attempts: new Map(), dead: [], maximumAttempts, baseDelay: baseDelayTicks, capacity: deadLetterCapacity,
        closed: false }, owner = Object.freeze(Object.defineProperties({}, { deadLetterCount: { enumerable: true, get: () => state.dead?.length ?? 0 },
        closed: { enumerable: true, get: () => state.closed } })) as EventRetryPolicy;
    states.set(owner, state);
    return owner;
}
/** AX-EVT-028 */
export function recordEventFailure(owner: EventRetryPolicy, eventId: string, tick: number, reason: string): EventRetryDecision {
    const state = requirePolicy(owner);
    if (!id.test(eventId) || !Number.isSafeInteger(tick) || tick < 0 || typeof reason !== "string" || reason.length < 1 || reason.length > 512)
        throw new RangeError("Event failure record is invalid");
    const attempt = (state.attempts!.get(eventId) ?? 0) + 1;
    state.attempts!.set(eventId, attempt);
    if (attempt <= state.maximumAttempts)
        return Object.freeze({ retry: true, attempt,
            dueTick: tick + Math.min(Number.MAX_SAFE_INTEGER - tick, state.baseDelay * 2 ** (attempt - 1)), deadLettered: false });
    state.attempts!.delete(eventId);
    state.dead!.push(Object.freeze({ eventId, attempt, tick, reason }));
    if (state.dead!.length > state.capacity)
        state.dead!.shift();
    return Object.freeze({ retry: false, attempt, dueTick: tick, deadLettered: true });
}
/** AX-EVT-029 */
export function readEventDeadLetters(owner: EventRetryPolicy): readonly EventDeadLetter[] {
    return Object.freeze(requirePolicy(owner).dead!.map(value => Object.freeze({ ...value })));
}
/** AX-EVT-030 */
export function destroyEventRetryPolicy(owner: EventRetryPolicy): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Event retry policy is foreign");
    if (!state.closed) {
        state.attempts = null;
        state.dead = null;
        state.closed = true;
    }
}
