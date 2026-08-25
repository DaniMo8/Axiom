import assert from "node:assert/strict";
import test from "node:test";
import { validateAdvancedGameSystems } from "../src/project/advanced-game-systems.ts";

const document = Object.freeze({ format: "AXADVGAME1" as const,
    visualFunctions: Object.freeze([Object.freeze({ id: "combat.hit", entryNodeId: "entry", parameterIds: Object.freeze(["damage"]) })]),
    behaviorTrees: Object.freeze([Object.freeze({ id: "guard", rootNodeId: "patrol", perceptionChannels: Object.freeze(["sight", "sound"]) })]),
    abilities: Object.freeze([Object.freeze({ id: "dash", inputActionId: "move.dash", cooldownSeconds: 1, effectEventId: "ability.dash" })]),
    multiplayer: Object.freeze({ commandModel: "authoritative" as const, rollbackFrames: 8, replaySeconds: 30, diagnostics: true }),
    cinematics: Object.freeze([Object.freeze({ id: "intro", durationSeconds: 5, shotIds: Object.freeze(["shot.intro"]),
        audioAssetIds: Object.freeze(["a".repeat(32)]), captionDataIds: Object.freeze(["caption.intro"]) })]),
    hudProfiles: Object.freeze([Object.freeze({ id: "compact", minimumWidth: 320, focusIds: Object.freeze(["menu.play"]), locale: "en-AU" })]),
    audioMixes: Object.freeze([Object.freeze({ id: "dialogue", musicGain: .4, effectsGain: .7, dialogueGain: 1, ducking: .5,
        concurrency: 16, voiceBudget: 32 })]) });

test("AX-PRJ-226 validates and owns every advanced Game policy group", () => {
    const validated = validateAdvancedGameSystems(document);
    assert.deepEqual(validated, document);
    assert.ok(Object.isFrozen(validated.audioMixes));
    assert.throws(() => validateAdvancedGameSystems(Object.freeze({ ...document, multiplayer: Object.freeze({ ...document.multiplayer,
            rollbackFrames: 1000 }) })), /rollback frames/u);
});
