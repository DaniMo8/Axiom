/** Axiom-side contract for the Blender pool workbench (not a game/demo). */
export const POOL_WORKBENCH_ASSET = "assets/workbench/axiom_pool_workbench.glb";
export const POOL_MOTION_ROLES = Object.freeze(["Idle", "Walk", "Dive", "Swim", "GetOut"] as const);
export type PoolMotionRole = typeof POOL_MOTION_ROLES[number];
export type PoolSurface = "dry-deck" | "starting-block" | "swim-lane" | "pool-edge";
export type PoolActor = 1 | 2 | 3;
export type PoolNavigationRequest = Readonly<{
    actor: PoolActor;
    from: PoolSurface;
    to: PoolSurface;
}>;
export type PoolPresentationStep = Readonly<{
    surface: PoolSurface;
    clip: PoolMotionRole;
    durationSeconds: number;
    camera: "deck" | "dive" | "underwater" | "edge";
}>;
export const POOL_PRESENTATION = Object.freeze<readonly PoolPresentationStep[]>([
    Object.freeze({ surface: "dry-deck", clip: "Idle", durationSeconds: 2, camera: "deck" }),
    Object.freeze({ surface: "dry-deck", clip: "Walk", durationSeconds: 3.5, camera: "deck" }),
    Object.freeze({ surface: "starting-block", clip: "Dive", durationSeconds: 1.4, camera: "dive" }),
    Object.freeze({ surface: "swim-lane", clip: "Swim", durationSeconds: 7, camera: "underwater" }),
    Object.freeze({ surface: "pool-edge", clip: "GetOut", durationSeconds: 1.8, camera: "edge" }),
    Object.freeze({ surface: "dry-deck", clip: "Idle", durationSeconds: 2, camera: "deck" }),
]);
const surfaces = (...values: PoolSurface[]): readonly PoolSurface[] => Object.freeze(values);
const allowed: Readonly<Record<PoolSurface, readonly PoolSurface[]>> = Object.freeze({
    "dry-deck": surfaces("dry-deck", "starting-block"),
    "starting-block": surfaces("dry-deck", "swim-lane"),
    "swim-lane": surfaces("swim-lane", "pool-edge"),
    "pool-edge": surfaces("dry-deck", "swim-lane"),
});
/** AX-BLD-001 */
export function validatePoolNavigation(request: PoolNavigationRequest): PoolNavigationRequest {
    if (!Object.isFrozen(request) || ![1, 2, 3].includes(request.actor)
        || !allowed[request.from]?.includes(request.to))
        throw new RangeError("pool navigation transition is invalid");
    return request;
}
export type PoolAssetEvidence = Readonly<{
    animationNames: readonly string[];
    skinCount: number;
    nodeNames: readonly string[];
}>;
/** Rejects visually labelled but technically incomplete Blender exports. */
/** AX-BLD-002 */
export function validatePoolAssetEvidence(evidence: PoolAssetEvidence): true {
    if (!Object.isFrozen(evidence) || evidence.skinCount !== 3)
        throw new RangeError("pool workbench requires three skins");
    for (const actor of [1, 2, 3] as const)
        for (const role of POOL_MOTION_ROLES)
            if (!evidence.animationNames.some(name => name.startsWith(`Quaternius_${role}.${String(actor).padStart(3, "0")}`)))
                throw new RangeError(`pool workbench animation is missing: actor ${actor} ${role}`);
    for (const node of ["Pool_Shell", "Water_Surface", "Starting_Block_1", "Nav_Waypoint_Deck_0", "Nav_Waypoint_Water_0"])
        if (!evidence.nodeNames.includes(node))
            throw new RangeError(`pool workbench node is missing: ${node}`);
    return true;
}
export type PoolRacePhase = "selection" | "walk" | "dive" | "swim" | "finish" | "get-out" | "podium";
export type PoolRaceSnapshot = Readonly<{
    actor: PoolActor;
    phase: PoolRacePhase;
    clip: PoolMotionRole;
    surface: PoolSurface;
    progress: number;
    elapsedSeconds: number;
    camera: PoolPresentationStep["camera"];
}>;
const phaseOrder = Object.freeze<readonly PoolRacePhase[]>(["selection", "walk", "dive", "swim", "finish", "get-out", "podium"]);
const phasePresentation: Readonly<Record<PoolRacePhase, Readonly<{
    clip: PoolMotionRole;
    surface: PoolSurface;
    camera: PoolPresentationStep["camera"];
}>>> = Object.freeze({
    selection: Object.freeze({ clip: "Idle", surface: "dry-deck", camera: "deck" }),
    walk: Object.freeze({ clip: "Walk", surface: "dry-deck", camera: "deck" }),
    dive: Object.freeze({ clip: "Dive", surface: "starting-block", camera: "dive" }),
    swim: Object.freeze({ clip: "Swim", surface: "swim-lane", camera: "underwater" }),
    finish: Object.freeze({ clip: "Swim", surface: "pool-edge", camera: "edge" }),
    "get-out": Object.freeze({ clip: "GetOut", surface: "pool-edge", camera: "edge" }),
    podium: Object.freeze({ clip: "Idle", surface: "dry-deck", camera: "deck" }),
});
/** AX-BLD-003 */
export function createPoolRace(actor: PoolActor): PoolRaceSnapshot {
    if (![1, 2, 3].includes(actor))
        throw new RangeError("pool actor is invalid");
    return Object.freeze({ actor, phase: "selection", ...phasePresentation.selection, progress: 0, elapsedSeconds: 0 });
}
/** AX-BLD-004 */
export function advancePoolRace(prior: PoolRaceSnapshot, elapsedSeconds: number): PoolRaceSnapshot {
    if (!Object.isFrozen(prior) || !Number.isFinite(elapsedSeconds) || elapsedSeconds < prior.elapsedSeconds)
        throw new RangeError("pool race advance is invalid");
    const index = phaseOrder.indexOf(prior.phase);
    if (index < 0 || index === phaseOrder.length - 1)
        return prior;
    const phase = phaseOrder[index + 1] as PoolRacePhase;
    return Object.freeze({ actor: prior.actor, phase, ...phasePresentation[phase],
        progress: (index + 1) / (phaseOrder.length - 1), elapsedSeconds });
}
export type PoolCameraBounds = Readonly<{
    target: readonly [
        number,
        number,
        number
    ];
    minDistance: number;
    maxDistance: number;
    minPanX: number;
    maxPanX: number;
    minPanZ: number;
    maxPanZ: number;
}>;
export const POOL_CAMERA_BOUNDS: PoolCameraBounds = Object.freeze({ target: Object.freeze([0, 0, -.35] as const),
    minDistance: 4, maxDistance: 52, minPanX: -16, maxPanX: 16, minPanZ: -3, maxPanZ: 12 });
export type BlenderPatchReceipt = Readonly<{
    schema: "axiom.blender-scene/1";
    blendRevision: number;
    priorDigest: string;
    glbDigest: string;
    changedIds: readonly string[];
    glb: string;
}>;
export type BlenderPatchOwner = {
    revision: number;
    digest: string;
    entityIds: readonly string[];
};
export type BlenderPatchPreview = Readonly<{
    revision: number;
    digest: string;
    addedIds: readonly string[];
    retainedIds: readonly string[];
    removedIds: readonly string[];
}>;
const digestPattern = /^[a-f0-9]{64}$/u, idPattern = /^[a-f0-9]{32}$/u;
/** AX-BLD-005 */
export function previewBlenderPatch(owner: Readonly<BlenderPatchOwner>, receipt: BlenderPatchReceipt): BlenderPatchPreview {
    if (!Object.isFrozen(receipt) || receipt.schema !== "axiom.blender-scene/1" || receipt.blendRevision !== owner.revision + 1
        || receipt.priorDigest !== owner.digest || !digestPattern.test(receipt.glbDigest)
        || !Object.isFrozen(receipt.changedIds) || receipt.changedIds.some(id => !idPattern.test(id)))
        throw new RangeError("Blender patch receipt is stale or malformed");
    const prior = new Set(owner.entityIds), changed = new Set(receipt.changedIds);
    return Object.freeze({ revision: receipt.blendRevision, digest: receipt.glbDigest,
        addedIds: Object.freeze([...changed].filter(id => !prior.has(id)).sort()),
        retainedIds: Object.freeze([...changed].filter(id => prior.has(id)).sort()),
        removedIds: Object.freeze([]) });
}
/** AX-BLD-006 */
export function commitBlenderPatch(owner: BlenderPatchOwner, preview: BlenderPatchPreview): BlenderPatchOwner {
    if (!Object.isFrozen(preview) || preview.revision !== owner.revision + 1)
        throw new RangeError("Blender patch preview is stale");
    const ids = new Set(owner.entityIds);
    for (const id of preview.addedIds)
        ids.add(id);
    for (const id of preview.removedIds)
        ids.delete(id);
    owner.revision = preview.revision;
    owner.digest = preview.digest;
    owner.entityIds = Object.freeze([...ids].sort());
    return owner;
}
export type PoolBudgetTier = "safe" | "balanced" | "showcase";
export type PoolBudgetInput = Readonly<{
    triangles: number;
    textureBytes: number;
    drawCalls: number;
    skinJoints: number;
    animationKeys: number;
    waterPasses: number;
}>;
export type PoolBudgetReceipt = Readonly<PoolBudgetInput & {
    tier: PoolBudgetTier;
    passed: boolean;
    violations: readonly string[];
}>;
const poolBudgets = Object.freeze({ safe: Object.freeze({ triangles: 350000, textureBytes: 96 << 20, drawCalls: 400,
        skinJoints: 256, animationKeys: 8000, waterPasses: 2 }), balanced: Object.freeze({ triangles: 600000,
        textureBytes: 160 << 20, drawCalls: 650, skinJoints: 320, animationKeys: 12000, waterPasses: 3 }),
    showcase: Object.freeze({ triangles: 1000000, textureBytes: 256 << 20, drawCalls: 1000, skinJoints: 512,
        animationKeys: 20000, waterPasses: 4 }) });
/** AX-BLD-007 */
export function assessPoolBudget(tier: PoolBudgetTier, input: PoolBudgetInput): PoolBudgetReceipt {
    if (!Object.isFrozen(input) || Object.values(input).some(value => !Number.isSafeInteger(value) || value < 0))
        throw new RangeError("pool budget input is invalid");
    const limit = poolBudgets[tier], violations = Object.keys(input).filter(key => input[key as keyof PoolBudgetInput]
        > limit[key as keyof PoolBudgetInput]).sort();
    return Object.freeze({ tier, ...input, passed: violations.length === 0, violations: Object.freeze(violations) });
}
export const POOL_EXPORT_PROFILE = Object.freeze({ schema: "axiom.pool-export/1", units: "meters", upAxis: "Z",
    forwardAxis: "-Y", animationSamplingFps: 30, maxTextureSize: 1024, meshCompression: "none",
    requireSkins: 3, requireLod: true, requireCollision: true, publishToAssetLibrary: true });
export type CharacterMotionRole = "idle" | "walk" | "run" | "jump" | "fall" | "land" | "dive" | "swim" | "get-out";
export type CharacterAnimationEvidence = Readonly<{
    assetId: string;
    skeletonSignature: string;
    clipNames: readonly string[];
}>;
export type CharacterRoleBinding = Readonly<{
    role: CharacterMotionRole;
    clipName: string;
}>;
export type CharacterRoleMap = Readonly<{
    assetId: string;
    skeletonSignature: string;
    bindings: readonly CharacterRoleBinding[];
}>;
export type CharacterRoleMapReceipt = Readonly<{
    compatible: boolean;
    complete: boolean;
    maps: readonly CharacterRoleMap[];
    findings: readonly string[];
}>;
const characterRoles = new Set<CharacterMotionRole>(["idle", "walk", "run", "jump", "fall", "land", "dive", "swim", "get-out"]);
const semanticToken = (value: string): string => value.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/gu, "");
/** Maps exporter-specific clip names to reusable motion roles across a character selection. */
/** AX-BLD-008 */
export function compileCharacterAnimationRoleMap(assets: readonly CharacterAnimationEvidence[],
requiredRoles: readonly CharacterMotionRole[], aliases: Readonly<Partial<Record<CharacterMotionRole, readonly string[]>>>): CharacterRoleMapReceipt {
    if (!Object.isFrozen(assets) || assets.length < 1 || assets.length > 64 || !Object.isFrozen(requiredRoles)
        || requiredRoles.length < 1 || requiredRoles.length > characterRoles.size || !Object.isFrozen(aliases))
        throw new RangeError("character animation role-map input is invalid");
    const required = new Set<CharacterMotionRole>();
    for (const role of requiredRoles) {
        if (!characterRoles.has(role) || required.has(role))
            throw new RangeError("character animation role is invalid");
        required.add(role);
    }
    const assetIds = new Set<string>(), findings: string[] = [], maps: CharacterRoleMap[] = [];
    for (const asset of assets) {
        if (!Object.isFrozen(asset) || !idPattern.test(asset.assetId) || assetIds.has(asset.assetId)
            || !digestPattern.test(asset.skeletonSignature) || !Object.isFrozen(asset.clipNames)
            || asset.clipNames.length < 1 || asset.clipNames.length > 4096
            || asset.clipNames.some(clip => typeof clip !== "string" || clip.length < 1 || clip.length > 256))
            throw new TypeError("character animation evidence is invalid");
        assetIds.add(asset.assetId);
        const bindings: CharacterRoleBinding[] = [];
        for (const role of required) {
            const roleAliases = aliases[role] ?? Object.freeze([role]);
            if (!Object.isFrozen(roleAliases) || roleAliases.length < 1 || roleAliases.some(value => typeof value !== "string" || value.length < 1))
                throw new TypeError("character animation aliases are invalid");
            const tokens = new Set(roleAliases.map(semanticToken));
            const matches = asset.clipNames.filter(clip => [...tokens].some(token => semanticToken(clip).includes(token)));
            if (matches.length === 1)
                bindings.push(Object.freeze({ role, clipName: matches[0]! }));
            else
                findings.push(`${asset.assetId}:${role}:${matches.length === 0 ? "missing" : "ambiguous"}`);
        }
        maps.push(Object.freeze({ assetId: asset.assetId, skeletonSignature: asset.skeletonSignature,
            bindings: Object.freeze(bindings.sort((a, b) => a.role.localeCompare(b.role))) }));
    }
    const signatures = new Set(assets.map(asset => asset.skeletonSignature)), compatible = signatures.size === 1;
    if (!compatible)
        findings.push("selection:skeleton-signature:incompatible");
    findings.sort();
    return Object.freeze({ compatible, complete: findings.length === 0, maps: Object.freeze(maps),
        findings: Object.freeze(findings) });
}
export type BlenderScenePurpose = "character" | "environment" | "complete-scene";
export type BlenderSceneEvidence = Readonly<{
    schema: "axiom.blender-scene/1";
    unitScaleMeters: number;
    sourceUpAxis: "Y" | "Z";
    gltfUpAxis: "Y";
    stableEntityIds: readonly string[];
    meshCount: number;
    materialCount: number;
    cameraCount: number;
    lightCount: number;
    skinCount: number;
    animationCount: number;
    decodedImagePixels: number;
    invalidParticleDefinitions: number;
    bounds: readonly [
        number,
        number,
        number,
        number,
        number,
        number
    ];
}>;
export type BlenderSceneFinding = Readonly<{
    severity: "error" | "warning";
    code: string;
    message: string;
    remedy: string;
}>;
export type BlenderSceneReadiness = Readonly<{
    purpose: BlenderScenePurpose;
    publishable: boolean;
    findings: readonly BlenderSceneFinding[];
}>;
const sceneFinding = (severity: BlenderSceneFinding["severity"],
code: string, message: string, remedy: string): BlenderSceneFinding => Object.freeze({ severity, code, message, remedy });
/** Produces actionable pre-publication findings for Blender-authored Axiom scenes. */
/** AX-BLD-009 */
export function assessBlenderSceneReadiness(purpose: BlenderScenePurpose, evidence: BlenderSceneEvidence): BlenderSceneReadiness {
    if (!["character", "environment", "complete-scene"].includes(purpose) || !Object.isFrozen(evidence)
        || evidence.schema !== "axiom.blender-scene/1" || !Object.isFrozen(evidence.stableEntityIds)
        || !Object.isFrozen(evidence.bounds) || evidence.bounds.length !== 6
        || !Number.isFinite(evidence.unitScaleMeters) || evidence.unitScaleMeters <= 0
        || Object.values(evidence).some(value => typeof value === "number" && (!Number.isSafeInteger(value) || value < 0)
            && value !== evidence.unitScaleMeters)
        || evidence.bounds.some(value => !Number.isFinite(value)))
        throw new RangeError("Blender scene readiness evidence is invalid");
    const findings: BlenderSceneFinding[] = [], ids = new Set<string>();
    if (Math.abs(evidence.unitScaleMeters - 1) > 1e-6)
        findings.push(sceneFinding("warning",
        "units.non-meter", "Scene unit scale is not one metre.", "Apply transforms and export with metres before authoring physics or navigation."));
    if (evidence.sourceUpAxis !== "Z" || evidence.gltfUpAxis !== "Y")
        findings.push(sceneFinding("error", "axes.unsupported",
        "The Blender Z-up to glTF Y-up conversion contract is not satisfied.", "Export from Blender as Z-up and preserve glTF Y-up conversion."));
    for (const id of evidence.stableEntityIds) {
        if (!idPattern.test(id) || ids.has(id))
            findings.push(sceneFinding("error", "identity.invalid",
            "Stable entity IDs are missing, malformed, or duplicated.", "Run Assign Stable IDs and resolve duplicates before export."));
        ids.add(id);
    }
    if (evidence.meshCount > 0 && evidence.stableEntityIds.length < evidence.meshCount)
        findings.push(sceneFinding("error",
        "identity.incomplete", "Not every exported mesh has a stable Axiom identity.", "Assign stable IDs to every exported object."));
    if (evidence.decodedImagePixels > 67108864)
        findings.push(sceneFinding("error", "images.decoded-limit",
        "Decoded image pixels exceed Axiom's safe scene limit.", "Resize or reuse textures and inspect the decoded-pixel budget before export."));
    if (evidence.invalidParticleDefinitions > 0)
        findings.push(sceneFinding("error", "particles.invalid",
        "One or more cosmetic particle definitions are invalid.", "Validate particle rates, lifetimes, bounds, materials and finite numeric values."));
    if ((purpose === "character" || purpose === "complete-scene") && evidence.skinCount < 1)
        findings.push(sceneFinding("error",
        "character.skin-missing", "The character export has no skin.", "Create or retarget a humanoid rig and verify vertex weights before export."));
    if ((purpose === "character" || purpose === "complete-scene") && evidence.animationCount < 1)
        findings.push(sceneFinding("error",
        "character.clips-missing", "The character export has no animation clips.", "Map semantic motion roles and export the required actions."));
    if ((purpose === "environment" || purpose === "complete-scene") && evidence.meshCount < 1)
        findings.push(sceneFinding("error", "scene.mesh-missing",
        "The scene contains no visible geometry.", "Add environment geometry or keep the project as an intentional empty-grid scene."));
    if (purpose === "complete-scene" && evidence.cameraCount < 1)
        findings.push(sceneFinding("error",
        "scene.camera-missing", "The complete scene has no authored camera.", "Add a camera that frames the playable subject and course bounds."));
    if (purpose === "complete-scene" && evidence.lightCount < 1)
        findings.push(sceneFinding("warning",
        "scene.light-missing", "The scene relies only on fallback lighting.", "Add an authored key light or environment-light profile."));
    const extent = Math.max(evidence.bounds[3]! - evidence.bounds[0]!, evidence.bounds[4]! - evidence.bounds[1]!, evidence.bounds[5]! - evidence.bounds[2]!);
    if (evidence.meshCount > 0 && extent <= 1e-6)
        findings.push(sceneFinding("error",
        "scene.bounds-degenerate", "Visible scene bounds are degenerate.", "Apply object transforms and verify exported mesh bounds."));
    findings.sort((a, b) => a.code.localeCompare(b.code));
    return Object.freeze({ purpose, publishable: !findings.some(finding => finding.severity === "error"),
        findings: Object.freeze(findings) });
}
