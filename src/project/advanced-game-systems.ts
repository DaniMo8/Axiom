import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";

export interface AdvancedGameSystemsDocument {
    readonly format: "AXADVGAME1";
    readonly visualFunctions: readonly Readonly<{ id: string; entryNodeId: string; parameterIds: readonly string[] }> [];
    readonly behaviorTrees: readonly Readonly<{ id: string; rootNodeId: string; perceptionChannels: readonly string[] }> [];
    readonly abilities: readonly Readonly<{ id: string; inputActionId: string; cooldownSeconds: number; effectEventId: string }> [];
    readonly multiplayer: Readonly<{ commandModel: "authoritative" | "lockstep"; rollbackFrames: number; replaySeconds: number;
        diagnostics: boolean }>;
    readonly cinematics: readonly Readonly<{ id: string; durationSeconds: number; shotIds: readonly string[]; audioAssetIds: readonly string[];
        captionDataIds: readonly string[] }> [];
    readonly hudProfiles: readonly Readonly<{ id: string; minimumWidth: number; focusIds: readonly string[]; locale: string }> [];
    readonly audioMixes: readonly Readonly<{ id: string; musicGain: number; effectsGain: number; dialogueGain: number; ducking: number;
        concurrency: number; voiceBudget: number }> [];
}
const LIMITS = { maximumDepth: 24, maximumNodes: 32768, maximumStringCodeUnits: 262144, maximumOutputBytes: 1048576 } as const;
const ID = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+)*$/u, ASSET = /^[0-9a-f]{32}$/u;
function object(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new TypeError(`${label} is invalid`);
    const record = value as Record<string, unknown>;
    if (Object.keys(record).sort().join(",") !== [...keys].sort().join(",")) throw new TypeError(`${label} fields are invalid`);
    return record;
}
function id(value: unknown, label: string): string {
    if (typeof value !== "string" || !ID.test(value)) throw new RangeError(`${label} ID is invalid`);
    return value;
}
function ids(value: unknown, label: string, asset = false): readonly string[] {
    if (!Array.isArray(value) || value.length > 256 || value.some(item => typeof item !== "string"
        || !(asset ? ASSET : ID).test(item)) || new Set(value).size !== value.length) throw new RangeError(`${label} IDs are invalid`);
    return Object.freeze([...value]);
}
function number(value: unknown, minimum: number, maximum: number, label: string): number {
    if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > maximum) throw new RangeError(`${label} is invalid`);
    return value;
}
/** AX-PRJ-226 */
export function validateAdvancedGameSystems(value: unknown): AdvancedGameSystemsDocument {
    const cloned = decodeCanonicalProjectValue(new TextEncoder().encode(canonicalizeProjectValue(value, LIMITS)), LIMITS), root = object(cloned,
        ["format", "visualFunctions", "behaviorTrees", "abilities", "multiplayer", "cinematics", "hudProfiles", "audioMixes"], "advanced Game");
    if (root["format"] !== "AXADVGAME1") throw new RangeError("advanced Game format is invalid");
    const list = <T>(name: string, map: (record: Record<string, unknown>, index: number) => T): readonly T[] => {
        const source = root[name]; if (!Array.isArray(source) || source.length > 256) throw new RangeError(`${name} are invalid`);
        return Object.freeze(source.map((item, index) => map(item as Record<string, unknown>, index)));
    }, visualFunctions = list("visualFunctions", item => { const row = object(item, ["id", "entryNodeId", "parameterIds"], "visual function");
        return Object.freeze({ id: id(row["id"], "visual function"), entryNodeId: id(row["entryNodeId"], "entry node"),
            parameterIds: ids(row["parameterIds"], "parameter") }); }), behaviorTrees = list("behaviorTrees", item => {
        const row = object(item, ["id", "rootNodeId", "perceptionChannels"], "behavior tree"); return Object.freeze({ id: id(row["id"], "behavior tree"),
            rootNodeId: id(row["rootNodeId"], "root node"), perceptionChannels: ids(row["perceptionChannels"], "perception channel") });
    }), abilities = list("abilities", item => { const row = object(item, ["id", "inputActionId", "cooldownSeconds", "effectEventId"], "ability");
        return Object.freeze({ id: id(row["id"], "ability"), inputActionId: id(row["inputActionId"], "input action"),
            cooldownSeconds: number(row["cooldownSeconds"], 0, 86400, "ability cooldown"), effectEventId: id(row["effectEventId"], "effect event") });
    }), multiplayerSource = object(root["multiplayer"], ["commandModel", "rollbackFrames", "replaySeconds", "diagnostics"], "multiplayer");
    if (!["authoritative", "lockstep"].includes(multiplayerSource["commandModel"] as string) || typeof multiplayerSource["diagnostics"] !== "boolean")
        throw new RangeError("multiplayer policy is invalid");
    const multiplayer = Object.freeze({ commandModel: multiplayerSource["commandModel"] as "authoritative" | "lockstep",
        rollbackFrames: number(multiplayerSource["rollbackFrames"], 0, 600, "rollback frames"),
        replaySeconds: number(multiplayerSource["replaySeconds"], 0, 86400, "replay seconds"), diagnostics: multiplayerSource["diagnostics"] }),
    cinematics = list("cinematics", item => { const row = object(item,
        ["id", "durationSeconds", "shotIds", "audioAssetIds", "captionDataIds"], "cinematic"); return Object.freeze({ id: id(row["id"], "cinematic"),
            durationSeconds: number(row["durationSeconds"], .001, 86400, "cinematic duration"), shotIds: ids(row["shotIds"], "shot"),
            audioAssetIds: ids(row["audioAssetIds"], "audio Asset", true), captionDataIds: ids(row["captionDataIds"], "caption Data") });
    }), hudProfiles = list("hudProfiles", item => { const row = object(item, ["id", "minimumWidth", "focusIds", "locale"], "HUD profile");
        if (typeof row["locale"] !== "string" || row["locale"].length < 2 || row["locale"].length > 35) throw new RangeError("HUD locale is invalid");
        return Object.freeze({ id: id(row["id"], "HUD profile"), minimumWidth: number(row["minimumWidth"], 1, 16384, "HUD width"),
            focusIds: ids(row["focusIds"], "focus"), locale: row["locale"] }); }), audioMixes = list("audioMixes", item => {
        const row = object(item, ["id", "musicGain", "effectsGain", "dialogueGain", "ducking", "concurrency", "voiceBudget"], "audio mix");
        return Object.freeze({ id: id(row["id"], "audio mix"), musicGain: number(row["musicGain"], 0, 4, "music gain"),
            effectsGain: number(row["effectsGain"], 0, 4, "effects gain"), dialogueGain: number(row["dialogueGain"], 0, 4, "dialogue gain"),
            ducking: number(row["ducking"], 0, 1, "ducking"), concurrency: number(row["concurrency"], 1, 256, "concurrency"),
            voiceBudget: number(row["voiceBudget"], 1, 256, "voice budget") }); });
    return Object.freeze({ format: "AXADVGAME1", visualFunctions, behaviorTrees, abilities, multiplayer, cinematics, hudProfiles, audioMixes });
}
