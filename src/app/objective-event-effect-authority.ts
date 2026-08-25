import { readGameTriggerObjectiveState, setGameTriggerObjectiveState, type GameTriggerCoordinator } from "./game-trigger-coordinator.ts";
import type { ObjectiveState } from "../gameplay/trigger-runtime.ts";
import type { TypedActionEffectAuthority } from "../gameplay/typed-action-effect-lane.ts";
import type { EffectLaneCommand } from "../gameplay/effect-transaction-coordinator.ts";
interface ObjectiveToken {
    readonly objectiveId: string;
    readonly prior: ObjectiveState;
    readonly next: ObjectiveState;
}
const stableId = /^[0-9a-f]{32}$/u;
/** AX-APP-292 */
export function createObjectiveEventEffectAuthority(coordinator: GameTriggerCoordinator): TypedActionEffectAuthority<ObjectiveToken> {
    if (!Object.isFrozen(coordinator) || coordinator.closed)
        throw new TypeError("Objective Event authority input is invalid");
    return Object.freeze({ prepare: (command: EffectLaneCommand): ObjectiveToken => {
            const payload = command.payload as {
                readonly objectiveId?: string;
                readonly state?: ObjectiveState;
            };
            if (command.typeId !== "objective.set" || !Object.isFrozen(payload) || !stableId.test(payload.objectiveId ?? "")
                || !["hidden", "active", "succeeded", "failed"].includes(payload.state ?? ""))
                throw new RangeError("Objective Event command is invalid");
            return Object.freeze({ objectiveId: payload.objectiveId!, prior: readGameTriggerObjectiveState(coordinator, payload.objectiveId!),
                next: payload.state! });
        }, commit: (token: ObjectiveToken) => setGameTriggerObjectiveState(coordinator, token.objectiveId, token.next),
        rollback: (token: ObjectiveToken) => setGameTriggerObjectiveState(coordinator, token.objectiveId, token.prior) });
}
