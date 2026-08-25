import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
export type AdvancedAssetRecipeKind = "impostor" | "material-graph" | "retarget-bake" | "vfx-graph" | "destruction"
    | "audio-processing" | "prefab-variant";
export interface AdvancedAssetRecipe {
    readonly assetId: string; readonly kind: AdvancedAssetRecipeKind; readonly name: string;
    readonly dependencies: readonly string[]; readonly settings: Readonly<Record<string, unknown>>;
}
const ID = /^[0-9a-f]{32}$/u, NAME = /^[^\u0000-\u001f\u007f-\u009f]{1,128}$/u;
const kinds = new Set<AdvancedAssetRecipeKind>(["impostor", "material-graph", "retarget-bake", "vfx-graph", "destruction",
    "audio-processing", "prefab-variant"]), limits = Object.freeze({ maximumDepth: 32, maximumNodes: 1000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
function number(record: Readonly<Record<string, unknown>>, key: string, minimum: number, maximum: number): number {
    const value = record[key]; if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > maximum)
        throw new RangeError(`${key} is invalid`); return value;
}
function array(record: Readonly<Record<string, unknown>>, key: string, maximum: number): readonly unknown[] {
    const value = record[key]; if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > maximum)
        throw new RangeError(`${key} is invalid`); return value;
}
function validateSettings(kind: AdvancedAssetRecipeKind, settings: Readonly<Record<string, unknown>>): void {
    if (!Object.isFrozen(settings) || Object.getPrototypeOf(settings) !== Object.prototype) throw new TypeError("Advanced settings are invalid");
    if (kind === "impostor") { number(settings, "angles", 4, 64); number(settings, "resolution", 64, 8192); }
    else if (kind === "material-graph") { array(settings, "nodes", 4096); array(settings, "edges", 16384); array(settings, "variants", 64); }
    else if (kind === "retarget-bake") { array(settings, "jointMap", 512); array(settings, "clips", 4096); number(settings, "sampleRate", 1, 240); }
    else if (kind === "vfx-graph") { array(settings, "emitters", 256); array(settings, "trails", 256); array(settings, "decals", 256); }
    else if (kind === "destruction") { number(settings, "chunkCount", 1, 4096); number(settings, "breakThreshold", .0001, 1e12); }
    else if (kind === "audio-processing") {
        const start = number(settings, "trimStart", 0, 86400), end = number(settings, "trimEnd", 0, 86400);
        if (end <= start || !["source", "pcm", "opus", "aac"].includes(String(settings["compression"])))
            throw new RangeError("Audio trim or compression is invalid");
        number(settings, "waveformBins", 32, 8192);
    }
    else { array(settings, "overrides", 4096); if (typeof settings["propagate"] !== "boolean") throw new TypeError("Prefab propagation is invalid"); }
    canonicalizeProjectValue(settings, limits);
}
function freezeValue<T>(value: T): T {
    if (Array.isArray(value)) { value.forEach(freezeValue); return Object.freeze(value); }
    if (value !== null && typeof value === "object") { Object.values(value).forEach(freezeValue); return Object.freeze(value); }
    return value;
}
/** AX-AST-155 */
export function compileAdvancedAssetRecipes(input: readonly AdvancedAssetRecipe[]): readonly AdvancedAssetRecipe[] {
    if (!Array.isArray(input) || !Object.isFrozen(input) || input.length > 4096)
        throw new RangeError("Advanced Asset recipes are invalid");
    const result = input.map(recipe => {
        if (!Object.isFrozen(recipe) || !ID.test(recipe.assetId) || !kinds.has(recipe.kind) || !NAME.test(recipe.name)
            || recipe.name.trim() !== recipe.name || !Array.isArray(recipe.dependencies) || !Object.isFrozen(recipe.dependencies)
            || recipe.dependencies.length > 256 || recipe.dependencies.some((id: string) => !ID.test(id)))
            throw new RangeError("Advanced Asset recipe is invalid");
        const dependencies = Object.freeze([...recipe.dependencies].sort());
        if (new Set(dependencies).size !== dependencies.length || dependencies.includes(recipe.assetId))
            throw new RangeError("Advanced Asset dependencies are invalid");
        validateSettings(recipe.kind, recipe.settings);
        const settings = Object.freeze({ ...recipe.settings });
        return Object.freeze({ assetId: recipe.assetId, kind: recipe.kind, name: recipe.name, dependencies, settings });
    }).sort((a, b) => a.assetId.localeCompare(b.assetId));
    if (result.some((recipe, index) => index > 0 && result[index - 1]!.assetId === recipe.assetId))
        throw new RangeError("Advanced Asset identity is duplicated");
    return Object.freeze(result);
}
/** AX-AST-156 */
export function encodeAdvancedAssetRecipes(input: readonly AdvancedAssetRecipe[]): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(Object.freeze({ format: "AXADVANCEDASSET1",
        recipes: compileAdvancedAssetRecipes(input) }), limits));
}
/** AX-AST-157 */
export function decodeAdvancedAssetRecipes(bytes: Uint8Array): readonly AdvancedAssetRecipe[] {
    const value = decodeCanonicalProjectValue(bytes, limits) as Record<string, unknown>;
    if (value["format"] !== "AXADVANCEDASSET1" || !Array.isArray(value["recipes"])) throw new TypeError("Advanced Asset document is invalid");
    const recipes = Object.freeze(value["recipes"].map(candidate => {
        const recipe = candidate as AdvancedAssetRecipe;
        return Object.freeze({ ...recipe, dependencies: Object.freeze([...recipe.dependencies]), settings: freezeValue({ ...recipe.settings }) });
    }));
    const compiled = compileAdvancedAssetRecipes(recipes), canonical = encodeAdvancedAssetRecipes(compiled);
    if (canonical.length !== bytes.length || canonical.some((byte, index) => byte !== bytes[index]))
        throw new TypeError("Advanced Asset document is not canonical");
    return compiled;
}
