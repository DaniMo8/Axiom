import type { EffectLaneCommand, PreparedEffectLane } from "./effect-transaction-coordinator.ts";
export interface TypedActionEffectAuthority<Token> {
    readonly prepare: (command: EffectLaneCommand) => Token;
    readonly commit: (token: Token) => void;
    readonly rollback: (token: Token) => void;
}
const types = new Set(["vfx.emit", "ai.command", "objective.set", "checkpoint.capture", "cinematic.play"]);
/** AX-EVT-045 */
export function prepareTypedActionEffectLane<Token>(authority: TypedActionEffectAuthority<Token>, commands: readonly EffectLaneCommand[]): PreparedEffectLane {
    if (!Object.isFrozen(authority) || typeof authority.prepare !== "function" || typeof authority.commit !== "function"
        || typeof authority.rollback !== "function" || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096)
        throw new TypeError("Typed action effect input is invalid");
    const tokens = commands.map(command => {
        if (!Object.isFrozen(command) || !types.has(command.typeId)
            || command.lane !== "event" && command.lane !== "scene" || !Object.isFrozen(command.payload))
            throw new RangeError("Typed action effect command is invalid");
        return authority.prepare(command);
    });
    let committed = 0, closed = false;
    return Object.freeze({ commit: () => {
            if (closed)
                throw new TypeError("Typed action candidate is closed");
            while (committed < tokens.length) {
                const token = tokens[committed]!;
                committed += 1;
                authority.commit(token);
            }
        }, rollback: () => {
            if (closed)
                return;
            for (let index = committed - 1; index >= 0; index -= 1)
                authority.rollback(tokens[index]!);
            committed = 0;
            closed = true;
        } });
}
