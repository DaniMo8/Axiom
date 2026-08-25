import type { SceneRouteAuthority, SceneRouteEffect } from "../gameplay/scene-route-effect-lane.ts";
/** AX-APP-254 */
export function createSceneRouteEffectAuthority(read: () => SceneRouteEffect | null, apply: (route: SceneRouteEffect | null) => void): SceneRouteAuthority {
    if (!Object.isFrozen(read) || !Object.isFrozen(apply)) {
        throw new TypeError("Scene route authority hooks are invalid");
    }
    return Object.freeze({ read, apply });
}
