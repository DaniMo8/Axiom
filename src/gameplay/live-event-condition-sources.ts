import type { AuthoredEventConditionSnapshot, AuthoredEventPlayOwner } from "./authored-event-play-owner.ts";
import { publishAuthoredEventConditions } from "./authored-event-play-owner.ts";
export interface LiveEventConditionSources {
    readonly inventory: Readonly<Record<string, number>>;
    readonly animation: Readonly<Record<string, boolean | number | string>>;
    readonly aiState: string;
    readonly sceneState: string;
    readonly contactKeys: readonly string[];
    readonly inputKeys: readonly string[];
    readonly sceneSeconds: number;
    readonly gameSeconds: number;
    readonly realSeconds: number;
}
const segment = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
function append(target: Record<string, boolean | number | string>, prefix: string, source: Readonly<Record<string, boolean | number | string>>): void {
    for (const [key, value] of Object.entries(source)) {
        if (!segment.test(key))
            throw new RangeError("Live Event condition source key is invalid");
        target[`${prefix}.${key}`] = value;
    }
}
/** AX-EVT-054 */
export function publishLiveEventConditionSources(owner:
AuthoredEventPlayOwner, expectedGeneration: number, sources: LiveEventConditionSources): AuthoredEventConditionSnapshot {
    if (!Object.isFrozen(sources) || !Object.isFrozen(sources.inventory) || !Object.isFrozen(sources.animation)
        || !Object.isFrozen(sources.contactKeys) || !Object.isFrozen(sources.inputKeys) || !segment.test(sources.aiState)
        || typeof sources.sceneState !== "string" || sources.sceneState.length < 1 || sources.sceneState.length > 256
        || [sources.sceneSeconds, sources.gameSeconds, sources.realSeconds]
            .some(value => !Number.isFinite(value) || value < 0))
        throw new RangeError("Live Event condition sources are invalid");
    const data: Record<string, boolean | number | string> = { "ai.state": sources.aiState, "scene.state": sources.sceneState,
        "time.scene.seconds": sources.sceneSeconds, "time.game.seconds": sources.gameSeconds, "time.real.seconds": sources.realSeconds };
    append(data, "inventory", sources.inventory);
    append(data, "animation", sources.animation);
    return publishAuthoredEventConditions(owner, expectedGeneration, Object.freeze(data), sources.inputKeys, sources.contactKeys);
}
