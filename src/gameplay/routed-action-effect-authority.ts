import type { EffectLaneCommand } from "./effect-transaction-coordinator.ts";
import type { TypedActionEffectAuthority } from "./typed-action-effect-lane.ts";
export interface RoutedActionToken {
    readonly authority: TypedActionEffectAuthority<unknown>;
    readonly token: unknown;
}
/** AX-EVT-059 */
export function eraseTypedActionEffectAuthority<Token>(authority: TypedActionEffectAuthority<Token>): TypedActionEffectAuthority<unknown> {
    if (!Object.isFrozen(authority))
        throw new TypeError("Typed action authority is invalid");
    return Object.freeze({ prepare: (command: EffectLaneCommand): unknown => authority.prepare(command),
        commit: (token: unknown): void => authority.commit(token as Token),
        rollback: (token: unknown): void => authority.rollback(token as Token) });
}
/** AX-EVT-058 */
export function createRoutedActionEffectAuthority(routes:
Readonly<Record<string, TypedActionEffectAuthority<unknown>>>): TypedActionEffectAuthority<RoutedActionToken> {
    if (!Object.isFrozen(routes) || Object.values(routes).some(authority => !Object.isFrozen(authority)))
        throw new TypeError("Routed action authorities are invalid");
    return Object.freeze({ prepare: (command: EffectLaneCommand): RoutedActionToken => {
            const authority = routes[command.typeId];
            if (authority === undefined)
                throw new RangeError("Action effect route is unavailable");
            return Object.freeze({ authority, token: authority.prepare(command) });
        },
        commit: (value: RoutedActionToken): void => value.authority.commit(value.token),
        rollback: (value: RoutedActionToken): void => value.authority.rollback(value.token) });
}
