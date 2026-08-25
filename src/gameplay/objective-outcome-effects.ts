import type { EffectLaneCommand } from "./effect-transaction-coordinator.ts";
export interface ObjectiveOutcomeDefinition {
    readonly objectiveId: string;
    readonly outcome: string;
    readonly dataOwnerId: string;
    readonly dataDefinitionId: string;
    readonly message: string;
    readonly nextSceneId: string | null;
}
const stable = /^[0-9a-f]{32}$/u,
scene = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u, outcome = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9]*)*$/u;
/** AX-EVT-032 */
export function composeObjectiveOutcomeEffects(definition: ObjectiveOutcomeDefinition): readonly EffectLaneCommand[] {
    if (!Object.isFrozen(definition) || !stable.test(definition.objectiveId) || !outcome.test(definition.outcome)
        || !stable.test(definition.dataOwnerId) || !stable.test(definition.dataDefinitionId) || typeof definition.message !== "string"
        || definition.message.length < 1 || definition.message.length > 512
        || definition.nextSceneId !== null && !scene.test(definition.nextSceneId))
        throw new RangeError("objective outcome is invalid");
    const effects: EffectLaneCommand[] = [Object.freeze({ lane: "data", typeId: "data.set", payload: Object.freeze({
                ownerId: definition.dataOwnerId, definitionId: definition.dataDefinitionId, value: definition.outcome
            }) }),
        Object.freeze({ lane: "ui", typeId: "ui.set", payload: Object.freeze({ key: "event.status", value: definition.message }) })];
    if (definition.nextSceneId !== null)
        effects.push(Object.freeze({ lane: "scene", typeId: "scene.route", payload: Object.freeze({
                sceneId: definition.nextSceneId, outcome: definition.outcome, objectiveId: definition.objectiveId
            }) }));
    return Object.freeze(effects);
}
