import type { EffectLaneCommand, PreparedEffectLane } from "./effect-transaction-coordinator.ts";
export type PresentationEffectValue = boolean | number | string;
export interface PresentationEffectAuthority {
    readonly read: (key: string) => PresentationEffectValue;
    readonly write: (key: string, value: PresentationEffectValue) => void;
}
const key = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
/** AX-EVT-024 */
export function preparePresentationEffectLane(lane:
"scene" | "ui", authority: PresentationEffectAuthority, commands: readonly EffectLaneCommand[]): PreparedEffectLane {
    if (lane !== "scene" && lane !== "ui" || !Object.isFrozen(authority) || typeof authority.read !== "function" || typeof authority.write !== "function"
        || !Array.isArray(commands) || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096)
        throw new TypeError("presentation effect lane input is invalid");
    const writes = commands.map(command => {
        const payload = command.payload as Partial<{
            key: string;
            value: PresentationEffectValue;
        }>;
        if (!Object.isFrozen(command) || command.lane !== lane || command.typeId !== `${lane}.set` || typeof payload !== "object" || payload === null
            || !Object.isFrozen(payload) || !key.test(payload.key ?? "") || !["boolean", "number", "string"].includes(typeof payload.value)
            || typeof payload.value === "number" && !Number.isFinite(payload.value))
            throw new RangeError("presentation effect command is invalid");
        return Object.freeze({ key: payload.key!, value: payload.value!, prior: authority.read(payload.key!) });
    });
    let committed = 0, closed = false;
    return Object.freeze({ commit: () => {
            if (closed)
                throw new TypeError("presentation effect candidate is closed");
            for (; committed < writes.length; committed += 1)
                authority.write(writes[committed]!.key, writes[committed]!.value);
        }, rollback: () => {
            if (closed)
                return;
            for (let index = committed - 1; index >= 0; index -= 1)
                authority.write(writes[index]!.key, writes[index]!.prior);
            committed = 0;
            closed = true;
        } });
}
