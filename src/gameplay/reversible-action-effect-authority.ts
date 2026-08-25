import type { EffectLaneCommand } from "./effect-transaction-coordinator.ts";
import type { TypedActionEffectAuthority } from "./typed-action-effect-lane.ts";
export type ReversibleActionKind = "vfx.emit" | "ai.command" | "checkpoint.capture" | "cinematic.play";
export interface ReversibleActionSnapshot {
    readonly generation: number;
    readonly active: Readonly<Record<string, unknown>>;
}
export interface ReversibleActionEffectAuthority extends TypedActionEffectAuthority<ReversibleActionToken> {
    readonly generation: number;
    readonly closed: boolean;
}
export interface ReversibleActionToken {
    readonly typeId: ReversibleActionKind;
    readonly prior: unknown;
    readonly next: unknown;
    readonly preparedGeneration: number;
}
interface State {
    values: Map<ReversibleActionKind, unknown>;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<ReversibleActionEffectAuthority, State>(), kinds = new Set<ReversibleActionKind>([
    "vfx.emit", "ai.command", "checkpoint.capture", "cinematic.play"
]);
function requireAuthority(owner: ReversibleActionEffectAuthority): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("Reversible action authority is closed or foreign");
    return state;
}
/** AX-EVT-055 */
export function createReversibleActionEffectAuthority(): ReversibleActionEffectAuthority {
    const state: State = { values: new Map(), generation: 0,
        closed: false };
    let owner: ReversibleActionEffectAuthority;
    owner = Object.freeze(Object.defineProperties({}, {
        generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed },
        prepare: { enumerable: true, value: (command: EffectLaneCommand): ReversibleActionToken => {
                requireAuthority(owner);
                if (!kinds.has(command.typeId as ReversibleActionKind) || !Object.isFrozen(command.payload))
                    throw new RangeError("Reversible action command is invalid");
                const typeId = command.typeId as ReversibleActionKind;
                return Object.freeze({ typeId, prior: state.values.get(typeId) ?? null, next: command.payload,
                    preparedGeneration: state.generation });
            } },
        commit: { enumerable: true, value: (token: ReversibleActionToken): void => {
                const live = requireAuthority(owner);
                if (!Object.isFrozen(token) || token.preparedGeneration > live.generation)
                    throw new RangeError("Reversible action token is stale");
                live.values.set(token.typeId, token.next);
                live.generation += 1;
            } },
        rollback: { enumerable: true, value: (token: ReversibleActionToken): void => {
                const live = requireAuthority(owner);
                if (!Object.isFrozen(token) || live.generation < 1)
                    throw new RangeError("Reversible rollback token is stale");
                if (token.prior === null)
                    live.values.delete(token.typeId);
                else
                    live.values.set(token.typeId, token.prior);
                live.generation -= 1;
            } },
    })) as ReversibleActionEffectAuthority;
    states.set(owner, state);
    return owner;
}
/** AX-EVT-056 */
export function readReversibleActionSnapshot(owner: ReversibleActionEffectAuthority): ReversibleActionSnapshot {
    const state = requireAuthority(owner);
    return Object.freeze({ generation: state.generation, active: Object.freeze(Object.fromEntries([...state.values.entries()])) });
}
/** AX-EVT-057 */
export function destroyReversibleActionEffectAuthority(owner: ReversibleActionEffectAuthority): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Reversible action authority is foreign");
    if (!state.closed) {
        state.values.clear();
        state.generation = 0;
        state.closed = true;
    }
}
