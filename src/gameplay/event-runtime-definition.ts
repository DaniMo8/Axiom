import { compileEventConditions, type EventConditionDefinition } from "./event-condition-gate.ts";
import type { AuthoredRuntimeEventDefinition } from "./authored-event-runtime.ts";
import type { EffectLaneCommand } from "./effect-transaction-coordinator.ts";
const id = /^[0-9a-f]{32}$/u, kind = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
/** AX-EVT-021 */
export function composeAuthoredRuntimeEvent(idValue: string, eventKind:
string, dueTick: number, conditions: readonly EventConditionDefinition[], effects: readonly EffectLaneCommand[]): AuthoredRuntimeEventDefinition {
    if (!id.test(idValue) || !kind.test(eventKind) || !Number.isSafeInteger(dueTick) || dueTick < 0
        || !Array.isArray(effects) || !Object.isFrozen(effects) || effects.length > 4096)
        throw new RangeError("runtime event draft is invalid");
    const compiled = compileEventConditions(conditions), ownedEffects = effects.map(effect => {
        if (!Object.isFrozen(effect) || !kind.test(effect.typeId)
            || !["data", "spawn", "scene", "ui", "event"].includes(effect.lane))
            throw new RangeError("runtime event effect is invalid");
        return Object.freeze({ ...effect });
    });
    return Object.freeze({ id: idValue, kind: eventKind, dueTick, conditions: compiled, effects: Object.freeze(ownedEffects) });
}
