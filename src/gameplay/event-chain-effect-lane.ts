import type { EffectLaneCommand, PreparedEffectLane } from "./effect-transaction-coordinator.ts";
import { cancelAuthoredEvent, scheduleAuthoredEvent, type EventTimeScheduler } from "./event-time-scheduler.ts";
const id = /^[0-9a-f]{32}$/u, kind = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
/** AX-EVT-025 */
export function prepareEventChainEffectLane(scheduler: EventTimeScheduler, commands: readonly EffectLaneCommand[]): PreparedEffectLane {
    if (scheduler.closed || !Array.isArray(commands) || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096)
        throw new TypeError("event chain lane input is invalid");
    const events = commands.map(command => {
        const payload = command.payload as Partial<{
            eventId: string;
            kind: string;
            dueTick: number;
        }>;
        if (!Object.isFrozen(command) || command.lane !== "event" || command.typeId !== "event.schedule" || !Object.isFrozen(payload)
            || !id.test(payload.eventId ?? "") || !kind.test(payload.kind ?? "") || !Number.isSafeInteger(payload.dueTick) || payload.dueTick! < 0)
            throw new RangeError("event chain command is invalid");
        return Object.freeze({ eventId: payload.eventId!, kind: payload.kind!, dueTick: payload.dueTick! });
    });
    let committed = 0, closed = false;
    return Object.freeze({ commit: () => {
            if (closed)
                throw new TypeError("event chain candidate is closed");
            for (; committed < events.length; committed += 1) {
                const event = events[committed]!;
                scheduleAuthoredEvent(scheduler, event.eventId, event.kind, event.dueTick);
            }
        }, rollback: () => {
            if (closed)
                return;
            for (let index = committed - 1; index >= 0; index -= 1)
                cancelAuthoredEvent(scheduler, events[index]!.eventId);
            committed = 0;
            closed = true;
        } });
}
