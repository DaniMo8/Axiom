const id = /^[0-9a-f]{32}$/u, kind = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
export interface ScheduledEventCommand {
    readonly eventId: string;
    readonly kind: string;
    readonly dueTick: number;
}
export interface EventTimeScheduler {
    readonly pendingCount: number;
    readonly closed: boolean;
}
interface State {
    commands: ScheduledEventCommand[] | null;
    ids: Set<string> | null;
    closed: boolean;
}
const states = new WeakMap<EventTimeScheduler, State>();
function requireScheduler(owner: EventTimeScheduler): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.commands === null || state.ids === null || !Object.isFrozen(owner))
        throw new TypeError("event scheduler is closed or foreign");
    return state;
}
/** AX-EVT-009 */
export function createEventTimeScheduler(): EventTimeScheduler {
    const state: State = { commands: [], ids: new Set(),
        closed: false }, owner = Object.freeze(Object.defineProperties({}, { pendingCount: { enumerable: true, get: () => state.commands?.length ?? 0 },
        closed: { enumerable: true, get: () => state.closed } })) as EventTimeScheduler;
    states.set(owner, state);
    return owner;
}
/** AX-EVT-010 */
export function scheduleAuthoredEvent(owner: EventTimeScheduler, eventId: string, eventKind: string, dueTick: number): void {
    const state = requireScheduler(owner);
    if (!id.test(eventId) || !kind.test(eventKind) || !Number.isSafeInteger(dueTick) || dueTick < 0 || state.ids!.has(eventId)
        || state.commands!.length >= 65536)
        throw new RangeError("scheduled event is invalid");
    state.commands!.push(Object.freeze({ eventId, kind: eventKind, dueTick }));
    state.ids!.add(eventId);
}
/** AX-EVT-011 */
export function cancelAuthoredEvent(owner: EventTimeScheduler, eventId: string): boolean {
    const state = requireScheduler(owner);
    if (!id.test(eventId))
        throw new RangeError("event cancellation ID is invalid");
    const index = state.commands!.findIndex(value => value.eventId === eventId);
    if (index < 0)
        return false;
    state.commands!.splice(index, 1);
    state.ids!.delete(eventId);
    return true;
}
/** AX-EVT-012 */
export function drainDueAuthoredEvents(owner: EventTimeScheduler, tick: number, maximum: number): readonly ScheduledEventCommand[] {
    const state = requireScheduler(owner);
    if (!Number.isSafeInteger(tick) || tick < 0 || !Number.isInteger(maximum) || maximum < 1 || maximum > 4096)
        throw new RangeError("event drain is invalid");
    state.commands!.sort((a, b) => a.dueTick - b.dueTick || a.eventId.localeCompare(b.eventId));
    let count = 0;
    while (count < state.commands!.length && count < maximum && state.commands![count]!.dueTick <= tick)
        count += 1;
    const due = Object.freeze(state.commands!.splice(0, count));
    for (const command of due)
        state.ids!.delete(command.eventId);
    return due;
}
/** AX-EVT-013 */
export function destroyEventTimeScheduler(owner: EventTimeScheduler): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("event scheduler is foreign");
    if (!state.closed) {
        state.commands = null;
        state.ids = null;
        state.closed = true;
    }
}
