import type { EffectLaneCommand, PreparedEffectLane } from "./effect-transaction-coordinator.ts";
export interface SceneRouteEffect {
    readonly sceneId: string;
    readonly outcome: string;
    readonly objectiveId: string;
}
export interface SceneRouteAuthority {
    readonly read: () => SceneRouteEffect | null;
    readonly apply: (route: SceneRouteEffect | null) => void;
}
const scenePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const identifierPattern = /^[0-9a-f]{32}$/u;
const outcomePattern = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
/** AX-EVT-033 */
export function prepareSceneRouteEffectLane(authority: SceneRouteAuthority, commands: readonly EffectLaneCommand[]): PreparedEffectLane {
    if (!Object.isFrozen(authority)
        || typeof authority.read !== "function"
        || typeof authority.apply !== "function"
        || !Array.isArray(commands)
        || !Object.isFrozen(commands)
        || commands.length < 1
        || commands.length > 4096) {
        throw new TypeError("Scene route lane input is invalid");
    }
    const routes = commands.map((command) => {
        const payload = command.payload as Partial<SceneRouteEffect>;
        if (!Object.isFrozen(command)
            || command.lane !== "scene"
            || command.typeId !== "scene.route"
            || !Object.isFrozen(payload)
            || !scenePattern.test(payload.sceneId ?? "")
            || !outcomePattern.test(payload.outcome ?? "")
            || !identifierPattern.test(payload.objectiveId ?? "")) {
            throw new RangeError("Scene route command is invalid");
        }
        return Object.freeze({
            sceneId: payload.sceneId!,
            outcome: payload.outcome!,
            objectiveId: payload.objectiveId!
        });
    });
    const prior = authority.read();
    let committed = 0;
    let closed = false;
    return Object.freeze({
        commit: () => {
            if (closed)
                throw new TypeError("Scene route candidate is closed");
            while (committed < routes.length) {
                const route = routes[committed]!;
                committed += 1;
                authority.apply(route);
            }
        },
        rollback: () => {
            if (closed)
                return;
            if (committed > 0)
                authority.apply(prior);
            committed = 0;
            closed = true;
        }
    });
}
