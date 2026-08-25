export type AssetEditorRouteKind = "model" | "material" | "rig" | "animation" | "physics" | "vfx" | "audio" | "prefab" | "other";
export type AssetEditorSectionState = "ready" | "read-only" | "unavailable";

export interface AssetEditorRouteInput {
    readonly assetId: string;
    readonly displayName: string;
    readonly kind: string;
    readonly validation: "validated" | "warning" | "invalid" | "not-validated";
    readonly sourceAvailable: boolean;
    readonly runtimeReady: boolean;
}
export interface AssetEditorSection {
    readonly id: string;
    readonly label: string;
    readonly state: AssetEditorSectionState;
    readonly reason: string | null;
}
export interface AssetEditorRoute {
    readonly format: "AXASSETEDITORROUTE1";
    readonly assetId: string;
    readonly displayName: string;
    readonly kind: AssetEditorRouteKind;
    readonly editorLabel: string;
    readonly identityActions: readonly ["copy-asset-id"];
    readonly sections: readonly AssetEditorSection[];
    readonly placement: Readonly<{ eligible: boolean; target: "scene" | "typed-assignment" | "none"; reason: string | null }>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const TEXT = /^[^\u0000-\u001f\u007f]+$/u;
const ROUTES = new Set<AssetEditorRouteKind>(["model", "material", "rig", "animation", "physics", "vfx", "audio", "prefab"]);
const LABELS: Readonly<Record<AssetEditorRouteKind, string>> = Object.freeze({ model: "Model", material: "Material", rig: "Rig",
    animation: "Animation", physics: "Physics", vfx: "VFX", audio: "Audio", prefab: "Prefab", other: "Asset" });

function section(id: string, label: string, state: AssetEditorSectionState = "ready", reason: string | null = null): AssetEditorSection {
    return Object.freeze({ id, label, state, reason });
}
function sourceSection(id: string, label: string, available: boolean): AssetEditorSection {
    return available ? section(id, label) : section(id, label, "unavailable", "Source bytes are unavailable; restore or replace the source first.");
}
function sections(kind: AssetEditorRouteKind, source: boolean, runtime: boolean): readonly AssetEditorSection[] {
    const identity = section("identity", "Identity and validation"), metadata = section("metadata", "Metadata and provenance");
    let value: readonly AssetEditorSection[];
    switch (kind) {
        case "model": value = [identity, sourceSection("preview", "Model preview", source), sourceSection("geometry", "Geometry, nodes and LOD", source),
            sourceSection("materials", "Material assignments", source), sourceSection("skeleton", "Skeleton", source),
            section("collision", "Collision")]; break;
        case "material": value = [identity, section("preview", "Material preview"), section("surface", "Surface properties"),
            section("textures", "Texture slots"), section("inheritance", "Inheritance and cost"), metadata]; break;
        case "rig": value = [identity, sourceSection("skeleton", "Skeleton tree and signature", source), section("humanoid", "Humanoid mapping"),
            section("limits", "Joint limits"), section("retarget", "Retarget profile"), metadata]; break;
        case "animation": value = [identity, sourceSection("preview", "Clip preview and timeline", source), section("clip", "Loop, speed and trim"),
            section("root-motion", "Root motion"), section("events", "Events and masks"), section("compatibility", "Compatible rigs")]; break;
        case "physics": value = [identity, sourceSection("preview", "Collision preview", source), section("shape", "Shape generation policy"),
            section("material", "Physical material"), section("test", "Test-drop preview"), metadata]; break;
        case "vfx": value = [identity, section("preview", "Emitter preview and scrub"), section("emitter", "Spawn, lifetime and shape"),
            section("motion", "Motion and curves"), section("render", "Material, bounds and sorting"), section("quality", "Budget and quality tiers"),
            runtime ? section("runtime", "Runtime projection") : section("runtime", "Runtime projection", "unavailable",
                "VFX runtime materialization and standalone packaging are not approved.")]; break;
        case "audio": value = [identity, sourceSection("waveform", "Waveform and trim", source), section("playback", "Loop, gain and spatial defaults"),
            section("policy", "Loudness and streaming"), section("captions", "Captions and localization"),
            runtime ? section("runtime", "Runtime projection") : section("runtime", "Runtime projection", "unavailable",
                "Audio runtime materialization and standalone packaging are not approved.")]; break;
        case "prefab": value = [identity, section("hierarchy", "Mini hierarchy", "read-only", "Isolated Prefab edit and commit is not yet governed."),
            section("properties", "Exposed properties", "read-only", "Isolated Prefab edit and commit is not yet governed."),
            section("dependencies", "Nested dependencies and variants"), metadata]; break;
        default: value = [identity, sourceSection("source", "Source", source), section("dependencies", "Dependencies and usages"), metadata];
    }
    return Object.freeze(value);
}
function placement(kind: AssetEditorRouteKind, validated: boolean, runtime: boolean): AssetEditorRoute["placement"] {
    if (kind === "material" || kind === "rig" || kind === "animation" || kind === "physics")
        return Object.freeze({ eligible: validated, target: "typed-assignment", reason: validated ? null : "Validate the Asset before assigning it." });
    if (kind === "model" || kind === "prefab")
        return Object.freeze({ eligible: validated, target: "scene", reason: validated ? null : "Validate the Asset before placing it in a Scene." });
    if (kind === "audio" || kind === "vfx")
        return Object.freeze({ eligible: validated && runtime, target: "scene", reason: !validated ? "Validate the Asset before placing it in a Scene."
            : runtime ? null : `${kind === "audio" ? "Audio" : "VFX"} placement waits for approved runtime materialization and standalone packaging.` });
    return Object.freeze({ eligible: false, target: "none", reason: "This Asset kind has no implicit placement target." });
}

/** Isolated candidate for provisional asset.project-editor-route@1. */
export function projectAssetEditorRoute(input: AssetEditorRouteInput): AssetEditorRoute {
    if (typeof input !== "object" || input === null || Array.isArray(input) || Object.getPrototypeOf(input) !== Object.prototype)
        throw new TypeError("Asset editor descriptor is invalid");
    const keys = Object.keys(input).sort().join(",");
    if (keys !== "assetId,displayName,kind,runtimeReady,sourceAvailable,validation")
        throw new TypeError("Asset editor descriptor fields are invalid");
    if (!UUID.test(input.assetId)) throw new RangeError("Asset ID is invalid");
    if (input.displayName.length < 1 || input.displayName.length > 160 || input.displayName.trim() !== input.displayName || !TEXT.test(input.displayName))
        throw new RangeError("Asset display name is invalid");
    if (input.kind.length < 1 || input.kind.length > 64 || input.kind.trim() !== input.kind || !/^[a-z][a-z0-9.-]*$/u.test(input.kind))
        throw new RangeError("Asset kind is invalid");
    if (!["validated", "warning", "invalid", "not-validated"].includes(input.validation)
        || typeof input.sourceAvailable !== "boolean" || typeof input.runtimeReady !== "boolean")
        throw new TypeError("Asset editor descriptor state is invalid");
    const kind = ROUTES.has(input.kind as AssetEditorRouteKind) ? input.kind as AssetEditorRouteKind : "other";
    const validated = input.validation === "validated" || input.validation === "warning";
    return Object.freeze({ format: "AXASSETEDITORROUTE1", assetId: input.assetId, displayName: input.displayName, kind,
        editorLabel: `${LABELS[kind]} Editor`, identityActions: Object.freeze(["copy-asset-id"] as const),
        sections: sections(kind, input.sourceAvailable, input.runtimeReady), placement: placement(kind, validated, input.runtimeReady) });
}
