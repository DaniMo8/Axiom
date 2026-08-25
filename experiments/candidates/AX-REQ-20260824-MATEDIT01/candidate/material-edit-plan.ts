export type MaterialTextureChannel = "base-color" | "metallic-roughness" | "normal" | "occlusion" | "emissive";
export type MaterialAlphaMode = "OPAQUE" | "MASK" | "BLEND";
export interface MaterialValues {
    readonly baseColor: readonly [
        number,
        number,
        number,
        number
    ];
    readonly metallic: number;
    readonly roughness: number;
    readonly normalScale: number;
    readonly occlusionStrength: number;
    readonly emissive: readonly [
        number,
        number,
        number
    ];
    readonly alphaMode: MaterialAlphaMode;
    readonly alphaCutoff: number;
    readonly doubleSided: boolean;
    readonly textures: Readonly<Record<MaterialTextureChannel, string | null>>;
}
export interface MaterialEditInput {
    readonly assetId: string;
    readonly displayName: string;
    readonly slotKey: string;
    readonly expectedAssetRevision: number;
    readonly expectedDependencyRevision: number;
    readonly current: MaterialValues;
    readonly proposed: MaterialValues;
    readonly currentDependencies: readonly string[];
    readonly availableTextures: readonly string[];
    readonly usedBy: readonly string[];
    readonly blenderAvailable: boolean;
    readonly slotPresentAfterReimport: boolean;
}
interface Problem {
    readonly severity: "blocker" | "warning";
    readonly code: string;
    readonly field: string;
    readonly message: string;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const CHANNELS = Object.freeze(["base-color", "metallic-roughness", "normal", "occlusion", "emissive"] as const);
const linear = new Set<MaterialTextureChannel>(["metallic-roughness", "normal", "occlusion"]);
function plainFrozen(value: object, keys: readonly string[], label: string): void {
    if (!Object.isFrozen(value) || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
        || Object.keys(value).sort().join("\0") !== [...keys].sort().join("\0"))
        throw new TypeError(`${label} is invalid`);
    for (const key of keys) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError(`${label} fields are invalid`);
    }
}
function text(value: string, maximum: number, label: string, pattern?: RegExp): string {
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || value !== value.normalize("NFC")
        || value.trim() !== value || /[\u0000-\u001f\u007f-\u009f]/u.test(value) || (pattern && !pattern.test(value)))
        throw new RangeError(`${label} is invalid`);
    return value;
}
function ids(values: readonly string[], label: string): readonly string[] {
    if (!Array.isArray(values) || !Object.isFrozen(values) || values.length > 16384)
        throw new TypeError(`${label} is invalid`);
    let prior = "";
    return Object.freeze(values.map(value => {
        if (!UUID.test(value) || value <= prior)
            throw new RangeError(`${label} is invalid`);
        prior = value;
        return value;
    }));
}
function tuple(values: readonly number[], length: number, minimum: number, maximum: number, label: string): readonly number[] {
    if (!Array.isArray(values) || !Object.isFrozen(values) || values.length !== length
        || values.some(value => !Number.isFinite(value) || value < minimum || value > maximum))
        throw new RangeError(`${label} is invalid`);
    return Object.freeze([...values]);
}
function ownValues(value: MaterialValues): MaterialValues {
    plainFrozen(value, ["baseColor", "metallic",
        "roughness", "normalScale", "occlusionStrength", "emissive", "alphaMode", "alphaCutoff", "doubleSided", "textures"], "material values");
    plainFrozen(value.textures, CHANNELS, "material textures");
    if (![value.metallic, value.roughness, value.occlusionStrength, value.alphaCutoff].every(item => Number.isFinite(item) && item >= 0 && item <= 1)
        || !Number.isFinite(value.normalScale) || value.normalScale < 0 || value.normalScale > 8
        || !["OPAQUE", "MASK", "BLEND"].includes(value.alphaMode) || typeof value.doubleSided !== "boolean")
        throw new RangeError("material factors are invalid");
    const textures = {} as Record<MaterialTextureChannel, string | null>;
    for (const channel of CHANNELS) {
        const id = value.textures[channel];
        if (id !== null && !UUID.test(id))
            throw new RangeError("texture Asset ID is invalid");
        textures[channel] = id;
    }
    return Object.freeze({ baseColor: tuple(value.baseColor, 4, 0, 1, "base color") as readonly [
            number,
            number,
            number,
            number
        ], metallic: value.metallic,
        roughness: value.roughness, normalScale: value.normalScale, occlusionStrength: value.occlusionStrength,
        emissive: tuple(value.emissive, 3, 0, 100, "emissive") as readonly [
            number,
            number,
            number
        ], alphaMode: value.alphaMode,
        alphaCutoff: value.alphaMode === "MASK" ? value.alphaCutoff : .5, doubleSided: value.doubleSided, textures: Object.freeze(textures) });
}
function valuesEqual(a: MaterialValues, b: MaterialValues): boolean {
    if (a.metallic !== b.metallic || a.roughness !== b.roughness || a.normalScale !== b.normalScale
        || a.occlusionStrength !== b.occlusionStrength || a.alphaMode !== b.alphaMode || a.alphaCutoff !== b.alphaCutoff
        || a.doubleSided !== b.doubleSided)
        return false;
    for (let index = 0; index < 4; index += 1)
        if (a.baseColor[index] !== b.baseColor[index])
            return false;
    for (let index = 0; index < 3; index += 1)
        if (a.emissive[index] !== b.emissive[index])
            return false;
    return CHANNELS.every(channel => a.textures[channel] === b.textures[channel]);
}
/** Isolated candidate for provisional asset.material-edit-plan@1. Not production authority. */
export function planMaterialAssetEdit(input: MaterialEditInput) {
    plainFrozen(input, ["assetId", "displayName", "slotKey", "expectedAssetRevision", "expectedDependencyRevision", "current",
        "proposed", "currentDependencies", "availableTextures", "usedBy", "blenderAvailable", "slotPresentAfterReimport"], "material edit input");
    if (!UUID.test(input.assetId))
        throw new RangeError("Material Asset ID is invalid");
    const displayName
    = text(input.displayName, 160, "material name"), slotKey = text(input.slotKey, 128, "material slot key", /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/u);
    if (![input.expectedAssetRevision, input.expectedDependencyRevision].every(value => Number.isSafeInteger(value) && value >= 0)
        || typeof input.blenderAvailable !== "boolean" || typeof input.slotPresentAfterReimport !== "boolean")
        throw new TypeError("material edit state is invalid");
    const current = ownValues(input.current), proposed = ownValues(input.proposed), currentDependencies = ids(input.currentDependencies,
    "current dependencies"), availableTextures = ids(input.availableTextures, "available textures"), usedBy = ids(input.usedBy, "Used By references");
    if (currentDependencies.includes(input.assetId) || Object.values(proposed.textures).includes(input.assetId))
        throw new RangeError("material cannot depend on itself");
    const problems: Problem[] = [], proposedIds = Object.values(proposed.textures).filter((id): id is string => id !== null);
    for (const channel of CHANNELS) {
        const id = proposed.textures[channel];
        if (id !== null && !availableTextures.includes(id))
            problems.push(Object.freeze({ severity:
            "blocker", code: "texture-unavailable", field: `textures.${channel}`, message: `${channel} texture Asset ${id} is unavailable.` }));
    }
    const channelById = new Map<string, MaterialTextureChannel>();
    for (const channel of CHANNELS) {
        const id = proposed.textures[channel];
        if (id === null)
            continue;
        const prior = channelById.get(id);
        if (prior !== undefined && linear.has(prior) !== linear.has(channel))
            problems.push(Object.freeze({ severity: "blocker", code: "texture-color-space-conflict",
                field: `textures.${channel}`, message: `Texture Asset ${id} cannot be both sRGB and linear in one Material.` }));
        else
            channelById.set(id, channel);
    }
    if (Math.max(...proposed.emissive) > 10)
        problems.push(Object.freeze({ severity:
        "warning", code: "high-emissive", field: "emissive", message: "High emissive intensity can bloom or clip on lower quality tiers." }));
    if (proposed.alphaMode === "BLEND")
        problems.push(Object
            .freeze({ severity: "warning", code: "blend-cost", field: "alphaMode", message: "Blend materials require sorted transparent rendering." }));
    if (proposed.doubleSided)
        problems.push(Object.freeze({ severity:
        "warning", code: "double-sided-cost", field: "doubleSided", message: "Double-sided rendering increases fragment and overdraw cost." }));
    if (proposed.normalScale > 4)
        problems.push(Object
            .freeze({ severity: "warning", code: "normal-scale", field: "normalScale", message: "Extreme normal scale can produce unstable shading." }));
    if (!input.slotPresentAfterReimport)
        problems.unshift(Object.freeze({ severity: "blocker", code: "reimport-slot-missing",
            field: "slotKey", message: "Reimport no longer contains this slot; review a slot remap while the prior generation remains active." }));
    const nextDependencies
    = Object.freeze([...new Set([...currentDependencies.filter(id => !Object.values(current.textures).includes(id)), ...proposedIds])].sort());
    const added = Object.freeze(nextDependencies
        .filter(id => !currentDependencies.includes(id))), removed = Object.freeze(currentDependencies.filter(id => !nextDependencies.includes(id)));
    const prefix = `${displayName}, slot ${slotKey}`;
    return Object.freeze({ format: "AXMATEDITPLAN1" as const, assetId: input.assetId, copyAssetIdText: input.assetId, displayName, slotKey,
        expectedAssetRevision: input.expectedAssetRevision, expectedDependencyRevision: input.expectedDependencyRevision, current, proposed,
        changed: !valuesEqual(current, proposed),
        validation: Object.freeze({ commitEligible: problems.every(item => item.severity !== "blocker"), problems: Object.freeze(problems) }),
        dependencies: Object.freeze({ before: currentDependencies, after: nextDependencies, added, removed }), usedBy,
        preview: Object.freeze({ isolated: true, shapes: Object
                .freeze(["sphere", "cube", "selected-model"]), environments: Object.freeze(["studio", "outdoor", "neutral"]), mutationAuthority: false }),
        undo: Object.freeze({ oneTransaction: true, inverseValues: current }), reimport: Object.freeze({ preserveAssetId: true,
            preserveBySlotKey: input.slotPresentAfterReimport, silentIndexRemap: false, priorGenerationRemainsActive: !input.slotPresentAfterReimport }),
        blender: Object.freeze({ available: input.blenderAvailable, actions: Object.freeze(input.blenderAvailable ? ["open-source",
                "pull-through-staged-reimport"] :
                ["edit-factors", "assign-textures", "preview", "replace-gltf", "pack-orm", "export-handoff"]), limitation:
                input.blenderAvailable ? null : "UV editing, baking, node graphs, sculpting and source animation require Blender or another DCC." }),
        keyboardOrder: Object.freeze(["copy-asset-id", "slot", ...CHANNELS.map(channel => `texture-${channel}`),
            "base-color", "metallic", "roughness", "normal-scale", "occlusion-strength", "emissive", "alpha-mode",
            "alpha-cutoff", "double-sided", "preview", "review-changes"]),
        accessibleNames: Object.freeze({
            assetId: `Copy Asset ID for ${prefix}`, slot: `Material slot for ${displayName}`,
            preview: `Preview ${prefix}`, review: `Review changes for ${prefix}`
        }), commitAuthority: false
    });
}
