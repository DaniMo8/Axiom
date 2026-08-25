import type { EffectLaneCommand, PreparedEffectLane } from "./effect-transaction-coordinator.ts";
export type EffectDataValue = boolean | number | string;
export interface DataEffectAuthority {
    readonly read: (ownerId: string, definitionId: string) => EffectDataValue;
    readonly write: (ownerId: string, definitionId: string, value: EffectDataValue) => void;
}
const id = /^[0-9a-f]{32}$/u;
/** AX-EVT-022 */
export function prepareDataEffectLane(authority: DataEffectAuthority, commands: readonly EffectLaneCommand[]): PreparedEffectLane {
    if (!Object.isFrozen(authority) || typeof authority.read !== "function" || typeof authority.write !== "function"
        || !Array.isArray(commands) || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096)
        throw new TypeError("Data effect lane input is invalid");
    const writes = commands.map(command => {
        const payload = command.payload as Partial<{
            ownerId: string;
            definitionId: string;
            value: EffectDataValue;
        }>;
        if (command.lane !== "data" || command.typeId !== "data.set" || !Object.isFrozen(command) || typeof payload !== "object" || payload === null
            || !Object.isFrozen(payload) || !id.test(payload.ownerId ?? "") || !id.test(payload.definitionId ?? "")
            || !["boolean", "number", "string"].includes(typeof payload.value) || typeof payload.value === "number" && !Number.isFinite(payload.value))
            throw new RangeError("Data effect command is invalid");
        return Object.freeze({ ownerId: payload.ownerId!, definitionId: payload.definitionId!, value: payload.value!,
            prior: authority.read(payload.ownerId!, payload.definitionId!) });
    });
    let committed = 0, closed = false;
    return Object.freeze({ commit: () => {
            if (closed)
                throw new TypeError("Data effect candidate is closed");
            for (; committed < writes.length; committed += 1) {
                const write = writes[committed]!;
                authority.write(write.ownerId, write.definitionId, write.value);
            }
        }, rollback: () => {
            if (closed)
                return;
            for (let index = committed - 1; index >= 0; index -= 1) {
                const write = writes[index]!;
                authority.write(write.ownerId, write.definitionId, write.prior);
            }
            committed = 0;
            closed = true;
        } });
}
