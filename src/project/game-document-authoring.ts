import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { validateAdvancedGameSystems, type AdvancedGameSystemsDocument } from "./advanced-game-systems.ts";

export interface GameInputActionDraft {
    readonly id: string;
    readonly label: string;
    readonly bindings: readonly string[];
}
export interface GameObjectiveDraft {
    readonly id: string;
    readonly label: string;
    readonly winWhen: "completed";
}
export interface GameLoseConditionDraft {
    readonly id: string;
    readonly label: string;
    readonly loseWhen: "failed";
}
export interface GameSceneTransitionDraft {
    readonly id: string;
    readonly fromSceneId: string;
    readonly eventId: string;
    readonly toSceneId: string;
}
export interface GameInputContextDraft {
    readonly id: string;
    readonly priority: number;
    readonly devices: readonly ("keyboard" | "gamepad" | "touch")[];
    readonly accessibilityProfile: "default" | "high-contrast" | "one-handed" | "reduced-motion";
}
export interface GameAuthoringDocument {
    readonly format: "AXGAME1";
    readonly startSceneId: string;
    readonly inputActions: readonly GameInputActionDraft[];
    readonly objectives: readonly GameObjectiveDraft[];
    readonly loseConditions?: readonly GameLoseConditionDraft[];
    readonly sceneTransitions?: readonly GameSceneTransitionDraft[];
    readonly inputContexts?: readonly GameInputContextDraft[];
    readonly advancedSystems?: AdvancedGameSystemsDocument;
    readonly hud: Readonly<{ text: string; bindingDataId: string | null }>;
    readonly audio: Readonly<{ musicAssetId: string | null; captionsEnabled: boolean; captionDataId: string | null }>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const ID = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+)*$/u;
const ASSET = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/u;
const DATA = /^(?:[a-z][a-z0-9]*(?:[.:-][a-z0-9]+)*|[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/u;
const LIMITS = { maximumDepth: 16, maximumNodes: 8192, maximumStringCodeUnits: 262144, maximumOutputBytes: 1048576 } as const;
function record(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} is invalid`);
    const owned = value as Record<string, unknown>;
    if (Object.keys(owned).sort().join(",") !== [...keys].sort().join(","))
        throw new TypeError(`${label} fields are invalid`);
    return owned;
}
function text(value: unknown, label: string, maximum = 256): string {
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || value !== value.normalize("NFC"))
        throw new RangeError(`${label} is invalid`);
    return value;
}

/** AX-PRJ-221 */
export function validateGameAuthoringDocument(value: unknown): GameAuthoringDocument {
    const cloned = decodeCanonicalProjectValue(new TextEncoder().encode(canonicalizeProjectValue(value, LIMITS)), LIMITS);
    const keys = Object.keys(cloned as object), required = ["format", "startSceneId", "inputActions", "objectives", "hud", "audio"], optional
        = ["loseConditions", "sceneTransitions", "inputContexts", "advancedSystems"], owned = record(cloned, keys, "Game document");
    if (required.some(key => !keys.includes(key)) || keys.some(key => !required.includes(key) && !optional.includes(key)))
        throw new TypeError("Game document fields are invalid");
    if (owned["format"] !== "AXGAME1" || typeof owned["startSceneId"] !== "string" || !UUID.test(owned["startSceneId"])
        || !Array.isArray(owned["inputActions"]) || owned["inputActions"].length > 256
        || !Array.isArray(owned["objectives"]) || owned["objectives"].length > 256)
        throw new RangeError("Game document is invalid");
    const actionIds = new Set<string>(), inputActions = owned["inputActions"].map((candidate, index) => {
        const action = record(candidate, ["id", "label", "bindings"], `input action ${index}`), id = text(action["id"], "input action ID", 128);
        if (!ID.test(id) || actionIds.has(id) || !Array.isArray(action["bindings"]) || action["bindings"].length < 1
            || action["bindings"].length > 16)
            throw new RangeError("input action is invalid or duplicated");
        actionIds.add(id);
        return Object.freeze({ id, label: text(action["label"], "input action label"),
            bindings: Object.freeze(action["bindings"].map(binding => text(binding, "input binding", 128))) });
    });
    const objectiveIds = new Set<string>(), objectives = owned["objectives"].map((candidate, index) => {
        const objective = record(candidate, ["id", "label", "winWhen"], `objective ${index}`), id = text(objective["id"], "objective ID", 128);
        if (!ID.test(id) || objectiveIds.has(id) || objective["winWhen"] !== "completed")
            throw new RangeError("objective is invalid or duplicated");
        objectiveIds.add(id);
        return Object.freeze({ id, label: text(objective["label"], "objective label"), winWhen: "completed" as const });
    });
    const loseConditions = keys.includes("loseConditions") && Array.isArray(owned["loseConditions"]) ? owned["loseConditions"].map((candidate, index) => {
        const condition = record(candidate, ["id", "label", "loseWhen"], `lose condition ${index}`), id
            = text(condition["id"], "lose condition ID", 128);
        if (!ID.test(id) || objectiveIds.has(id) || condition["loseWhen"] !== "failed")
            throw new RangeError("lose condition is invalid or duplicated");
        objectiveIds.add(id);
        return Object.freeze({ id, label: text(condition["label"], "lose condition label"), loseWhen: "failed" as const });
    }) : Object.freeze([]);
    const transitionIds = new Set<string>(), sceneTransitions = keys.includes("sceneTransitions") && Array.isArray(owned["sceneTransitions"])
        ? owned["sceneTransitions"].map((candidate, index) => {
            const transition = record(candidate, ["id", "fromSceneId", "eventId", "toSceneId"], `Scene transition ${index}`), id
                = text(transition["id"], "Scene transition ID", 128), eventId = text(transition["eventId"], "transition event ID", 128);
            if (!ID.test(id) || transitionIds.has(id) || !ID.test(eventId) || typeof transition["fromSceneId"] !== "string"
                || !UUID.test(transition["fromSceneId"]) || typeof transition["toSceneId"] !== "string" || !UUID.test(transition["toSceneId"]))
                throw new RangeError("Scene transition is invalid or duplicated");
            transitionIds.add(id);
            return Object.freeze({ id, fromSceneId: transition["fromSceneId"], eventId, toSceneId: transition["toSceneId"] });
        }) : Object.freeze([]), contextIds = new Set<string>(), inputContexts = keys.includes("inputContexts") && Array.isArray(owned["inputContexts"])
        ? owned["inputContexts"].map((candidate, index) => {
            const context = record(candidate, ["id", "priority", "devices", "accessibilityProfile"], `input context ${index}`), id
                = text(context["id"], "input context ID", 128), devices = context["devices"], profile = context["accessibilityProfile"];
            if (!ID.test(id) || contextIds.has(id) || !Number.isSafeInteger(context["priority"]) || typeof context["priority"] !== "number"
                || context["priority"] < 0 || context["priority"] > 255 || !Array.isArray(devices) || devices.length < 1 || devices.length > 3
                || new Set(devices).size !== devices.length || devices.some(value => !["keyboard", "gamepad", "touch"].includes(value as string))
                || !["default", "high-contrast", "one-handed", "reduced-motion"].includes(profile as string))
                throw new RangeError("input context is invalid or duplicated");
            contextIds.add(id);
            return Object.freeze({ id, priority: context["priority"], devices: Object.freeze([...devices]) as GameInputContextDraft["devices"],
                accessibilityProfile: profile as GameInputContextDraft["accessibilityProfile"] });
        }) : Object.freeze([]);
    const hud = record(owned["hud"], ["text", "bindingDataId"], "HUD"), audio
        = record(owned["audio"], ["musicAssetId", "captionsEnabled", "captionDataId"], "audio");
    const nullableId = (candidate: unknown, label: string, pattern: RegExp): string | null => {
        if (candidate === null) return null;
        const result = text(candidate, label, 128);
        if (!pattern.test(result)) throw new RangeError(`${label} is invalid`);
        return result;
    };
    if (typeof audio["captionsEnabled"] !== "boolean") throw new TypeError("audio captions setting is invalid");
    const result = { format: "AXGAME1" as const, startSceneId: owned["startSceneId"] as string, inputActions: Object.freeze(inputActions),
        objectives: Object.freeze(objectives), hud: Object.freeze({ text: text(hud["text"], "HUD text", 1024),
            bindingDataId: nullableId(hud["bindingDataId"], "HUD binding", DATA) }),
        audio: Object.freeze({ musicAssetId: nullableId(audio["musicAssetId"], "music Asset ID", ASSET),
            captionsEnabled: audio["captionsEnabled"], captionDataId: nullableId(audio["captionDataId"], "caption Data ID", DATA) }) };
    return Object.freeze({ ...result, ...(keys.includes("loseConditions") ? { loseConditions: Object.freeze(loseConditions) } : {}),
        ...(keys.includes("sceneTransitions") ? { sceneTransitions: Object.freeze(sceneTransitions) } : {}),
        ...(keys.includes("inputContexts") ? { inputContexts: Object.freeze(inputContexts) } : {}),
        ...(keys.includes("advancedSystems") ? { advancedSystems: validateAdvancedGameSystems(owned["advancedSystems"]) } : {}) });
}
