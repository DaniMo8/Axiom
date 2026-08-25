import type { EffectLaneCommand, PreparedEffectLane } from "./effect-transaction-coordinator.ts";
export type AuthoredStateEffectValue = boolean | number | string;
export interface AuthoredStateEffectAuthority {
    readonly read: (targetId: string, key: string) => AuthoredStateEffectValue | null;
    readonly write: (targetId: string, key: string, value: AuthoredStateEffectValue | null) => void;
}
interface Payload {
    readonly targetId: string;
    readonly key: string;
    readonly value: AuthoredStateEffectValue;
}
const stableId = /^[0-9a-f]{32}$/u;
const keyPattern = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
const types = new Set(["transform.set", "animation.play", "audio.play"]);
/** AX-EVT-041 */
export function prepareAuthoredStateEffectLane(authority: AuthoredStateEffectAuthority, commands: readonly EffectLaneCommand[]): PreparedEffectLane {
    if (!Object.isFrozen(authority) || typeof authority.read !== "function" || typeof authority.write !== "function"
        || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096)
        throw new TypeError("Authored state effect input is invalid");
    const payloads = commands.map(command => {
        const payload = command.payload as Partial<Payload>;
        if (!Object.isFrozen(command) || command.lane !== "scene" || !types.has(command.typeId) || !Object.isFrozen(payload)
            || !stableId.test(payload.targetId ?? "") || !keyPattern.test(payload.key ?? "")
            || !["boolean", "number", "string"].includes(typeof payload.value)
            || typeof payload.value === "number" && !Number.isFinite(payload.value)
            || typeof payload.value === "string" && payload.value.length > 512)
            throw new RangeError("Authored state effect command is invalid");
        return Object.freeze({ targetId: payload.targetId!, key: payload.key!, value: payload.value! });
    });
    const prior = payloads.map(payload => authority.read(payload.targetId, payload.key));
    let committed = 0, closed = false;
    return Object.freeze({ commit: () => {
            if (closed)
                throw new TypeError("Authored state candidate is closed");
            while (committed < payloads.length) {
                const payload = payloads[committed]!;
                committed += 1;
                authority.write(payload.targetId, payload.key, payload.value);
            }
        }, rollback: () => {
            if (closed)
                return;
            for (let index = committed - 1; index >= 0; index -= 1) {
                const payload = payloads[index]!;
                authority.write(payload.targetId, payload.key, prior[index]!);
            }
            committed = 0;
            closed = true;
        } });
}
