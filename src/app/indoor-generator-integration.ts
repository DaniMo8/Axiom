import {
applyIndoorSceneProjectEdit, assignEditedIndoorScenePlan, assignIndoorSceneEntityIds, createIndoorBlockoutProjectEdit, createIndoorBlockoutScene,
createIndoorGenerationRecipe, createIndoorScenePlan, destroyIndoorBlockoutScene, createIndoorPrefabDecodedSourcePlan, createIndoorPrefabEntityMappings,
createIndoorPrefabProjectEdit, createIndoorPrefabResidentScene, createIndoorPrefabSceneInstantiation, destroyIndoorPrefabDecodedSourcePlan,
createIndoorPrefabSceneInstantiationWithOverrides, destroyIndoorPrefabResidentScene, destroyIndoorPrefabSceneInstantiation,
destroyIndoorScenePlan, destroyIndoorSceneProjectEdit, generateIndoorLayout, readIndoorPrefabInstanceOverrides, readIndoorPrefabSceneSnapshot,
readIndoorScenePlanSnapshot, readIndoorSceneProjectCommand, takeIndoorPrefabResidentScene, type IndoorAssignedScenePlan, type IndoorBlockoutScene,
type IndoorPrefabSceneInstantiation, type IndoorScenePlan, type IndoorScenePlanSnapshot } from "../generation/indoor-generation.ts";
import { composeIndoorAuthoringProducts } from "../generation/indoor-authoring-products.ts";
import { composeIndoorLightingProbes } from "../generation/indoor-lighting-probes.ts";
import { composeIndoorRoomTranslationEdit } from "../generation/indoor-result-edit.ts";
import { createProjectIdGenerator, generateProjectUuidV7 } from "../project/project-identity.ts";
import { commitWorkspaceProjectCommand, type ProjectWorkspace } from "../project/project-workspace.ts";
import type { DecodedGltfScene } from "../assets/gltf-types.ts";
import { destroyIndoorGeneratorUi, initializeIndoorGeneratorUi,
invalidateIndoorGeneratorUiPreview, type IndoorGeneratorSettings, type IndoorGeneratorUi } from "./indoor-generator-ui.ts";
export type IndoorGeneratorPreviewPublisher = (scene: DecodedGltfScene, sceneId: string) => Promise<void>;
export type IndoorPrefabSourceProvider = () => Promise<Readonly<{
    sourceKey: string;
    displayName: string;
    scene: DecodedGltfScene;
}> | null>;
export interface IndoorGeneratorIntegration {
    readonly ui: IndoorGeneratorUi;
    readonly hasPreview: boolean;
    readonly roomCount: number;
    readonly closed: boolean;
}
interface IntegrationState {
    readonly workspace: ProjectWorkspace;
    readonly publishPreview: IndoorGeneratorPreviewPublisher;
    readonly sourceProvider: IndoorPrefabSourceProvider | null;
    readonly generator: ReturnType<typeof createProjectIdGenerator>;
    ui: IndoorGeneratorUi | null;
    plan: IndoorScenePlan | null;
    assigned: IndoorAssignedScenePlan | null;
    blockout: IndoorBlockoutScene | null;
    prefab: IndoorPrefabSceneInstantiation | null;
    settings: IndoorGeneratorSettings | null;
    editedSnapshot: IndoorScenePlanSnapshot | null;
    closed: boolean;
}
const integrations = new WeakMap<IndoorGeneratorIntegration, IntegrationState>();
const prefabSourceKey = "00000000000000000000000000000001";
function indoorIntegrationNow(): number {
    const now = Math.floor(performance.timeOrigin + performance.now());
    if (!Number.isSafeInteger(now) || now < 0 || now > 281474976710655)
        throw new RangeError("indoor generator clock is invalid");
    return now;
}
function sameSettings(left: IndoorGeneratorSettings | null, right: IndoorGeneratorSettings): boolean {
    return left !== null && left.seed === right.seed && left.roomCount === right.roomCount
        && left.sceneName === right.sceneName && left.topology === right.topology;
}
function entropy(output: Uint8Array): void { crypto.getRandomValues(output); }
function nextId(state: IntegrationState): string {
    return generateProjectUuidV7(state.generator, indoorIntegrationNow(), entropy);
}
function closeTransferredPrefabSource(value: unknown): void {
    if (typeof value !== "object" || value === null)
        return;
    const scene = (value as {
        scene?: unknown;
    }).scene;
    if (typeof scene !== "object" || scene === null || !Array.isArray((scene as {
        decodedImages?: unknown;
    }).decodedImages))
        return;
    for (const image of (scene as DecodedGltfScene).decodedImages)
        image.close?.();
}
function result(roomCount: number, started: number, message: string) {
    return Object.freeze({ roomCount, elapsedMilliseconds: Math.min(60000, Math.max(0, performance.now() - started)), message });
}
function releasePreview(state: IntegrationState): void {
    if (state.blockout !== null)
        destroyIndoorBlockoutScene(state.blockout);
    if (state.prefab !== null)
        destroyIndoorPrefabSceneInstantiation(state.prefab);
    if (state.plan !== null)
        destroyIndoorScenePlan(state.plan);
    state.blockout = null;
    state.prefab = null;
    state.plan = null;
    state.assigned = null;
    state.settings = null;
    state.editedSnapshot = null;
}
function createLinearMission(settings: IndoorGeneratorSettings) {
    const nodes = Object.freeze(Array.from({ length: settings.roomCount }, (_value, index) => Object.freeze({
        id: `room.${index}`, requiredCapabilities: 0, acquiredKey: -1, requiredKey: -1,
    })));
    const edges = Object.freeze(Array.from({ length: settings.roomCount - 1 }, (_value, index) => Object.freeze({
        from: settings.topology === "linear" ? index : Math.floor(index / 2), to: index + 1
    })));
    return createIndoorGenerationRecipe(nodes, edges,
    Object.freeze([Object.freeze({ id: "room.standard", capabilities: 0xffffffff, socketMask: 63 })]), Object.freeze([]), 0, settings.roomCount - 1);
}
async function createLinearIndoorPreview(state: IntegrationState, settings: IndoorGeneratorSettings) {
    if (state.closed)
        throw new Error("indoor generator integration is closed");
    const started = performance.now(), source = state.sourceProvider === null ? null : await state.sourceProvider();
    if (source !== null && (!Object.isFrozen(source) || !/^[0-9a-f]{32}$/u.test(source.sourceKey)
        || typeof source.displayName !== "string" || source.displayName.length < 1 || source.displayName.length > 128
        || typeof source.scene !== "object" || source.scene === null)) {
        closeTransferredPrefabSource(source);
        throw new TypeError("indoor prefab source provider returned invalid ownership");
    }
    const sourceKey = source?.sourceKey ?? prefabSourceKey;
    const recipe = createLinearMission(settings), layout = generateIndoorLayout(recipe, settings.seed);
    if (layout.status !== "solved")
        throw new Error("indoor layout was exhausted");
    let candidatePlan: IndoorScenePlan | null = null, candidateBlockout: IndoorBlockoutScene | null = null;
    let candidatePrefab: IndoorPrefabSceneInstantiation | null = null, sourcePlan: ReturnType<typeof createIndoorPrefabDecodedSourcePlan> | null = null;
    let resident: ReturnType<typeof createIndoorPrefabResidentScene> | null = null, rawSceneOwned = source !== null;
    try {
        candidatePlan = createIndoorScenePlan(recipe, layout, Object.freeze([Object.freeze({ archetypeId: "room.standard", prefabId: sourceKey })]));
        const snapshot = readIndoorScenePlanSnapshot(candidatePlan);
        const assignments = Object.freeze(snapshot.rooms.map(room => Object.freeze({ provenance: room.provenance, entityId: nextId(state) })));
        const assigned = assignIndoorSceneEntityIds(candidatePlan, assignments);
        let scene: DecodedGltfScene | null;
        if (source === null) {
            candidateBlockout = createIndoorBlockoutScene(assigned);
            scene = candidateBlockout.scene;
        }
        else {
            sourcePlan = createIndoorPrefabDecodedSourcePlan(source.sourceKey, source.scene);
            rawSceneOwned = false;
            const bindings = Object.freeze([Object.freeze({ prefabId: source.sourceKey, plan: sourcePlan.plan! })]);
            const mappings = createIndoorPrefabEntityMappings(assigned, bindings, () => nextId(state));
            candidatePrefab = createIndoorPrefabSceneInstantiation(assigned, bindings, mappings);
            resident = createIndoorPrefabResidentScene(candidatePrefab, Object.freeze([sourcePlan]));
            scene = takeIndoorPrefabResidentScene(resident);
        }
        const sceneId = nextId(state);
        if (scene === null || state.closed)
            throw new Error("indoor generator integration closed before publication");
        await state.publishPreview(scene, sceneId);
        if (state.closed)
            throw new Error("indoor generator integration closed during publication");
        const previousBlockout = state.blockout, previousPrefab = state.prefab, previousPlan = state.plan;
        state.blockout = candidateBlockout;
        state.prefab = candidatePrefab;
        state.plan = candidatePlan;
        state.assigned = assigned;
        state.settings = settings;
        state.editedSnapshot = snapshot;
        candidateBlockout = null;
        candidatePrefab = null;
        candidatePlan = null;
        if (previousBlockout !== null)
            destroyIndoorBlockoutScene(previousBlockout);
        if (previousPrefab !== null)
            destroyIndoorPrefabSceneInstantiation(previousPrefab);
        if (previousPlan !== null)
            destroyIndoorScenePlan(previousPlan);
        const products = composeIndoorAuthoringProducts(snapshot);
        const probes = composeIndoorLightingProbes(snapshot);
        const kind = source === null ? "Blockout preview ready" : `${source.displayName} prefab preview ready`;
        return result(settings.roomCount, started, `${kind} · ${products.doorCount} doors · ${products.stairCount} stairs · `
            + `${products.navigationLinkCount} navigation links · ${products.floorCount} floors · ${probes.length} lighting probes`);
    }
    finally {
        if (resident !== null)
            destroyIndoorPrefabResidentScene(resident);
        if (sourcePlan !== null)
            destroyIndoorPrefabDecodedSourcePlan(sourcePlan);
        if (rawSceneOwned && source !== null)
            for (const image of source.scene.decodedImages)
                image.close?.();
        if (candidatePrefab !== null)
            destroyIndoorPrefabSceneInstantiation(candidatePrefab);
        if (candidateBlockout !== null)
            destroyIndoorBlockoutScene(candidateBlockout);
        if (candidatePlan !== null)
            destroyIndoorScenePlan(candidatePlan);
    }
}
async function saveIndoorPreview(state: IntegrationState, settings: IndoorGeneratorSettings) {
    if (state.closed || state.assigned === null || !sameSettings(state.settings, settings))
        throw new Error("generate a matching preview before saving");
    const started = performance.now(), sceneId = nextId(state), commandId = nextId(state);
    const sha = async (bytes: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
    const edit = state.prefab === null
        ? await createIndoorBlockoutProjectEdit(state.workspace.project, state.assigned, sceneId, settings.sceneName, commandId, sha)
        : await createIndoorPrefabProjectEdit(state.workspace.project, state.assigned, state.prefab, sceneId, settings.sceneName, commandId, sha);
    try {
        await commitWorkspaceProjectCommand(state.workspace, applyIndoorSceneProjectEdit(edit, "forward"), readIndoorSceneProjectCommand(edit));
        return result(settings.roomCount, started, "Scene saved");
    }
    finally {
        destroyIndoorSceneProjectEdit(edit);
    }
}
/** AX-APP-066 */
export function initializeIndoorGeneratorIntegration(root: Document, workspace: ProjectWorkspace,
publishPreview: IndoorGeneratorPreviewPublisher, sourceProvider: IndoorPrefabSourceProvider | null = null): IndoorGeneratorIntegration {
    if (typeof workspace !== "object" || workspace === null || workspace.closed || typeof publishPreview !== "function"
        || sourceProvider !== null && typeof sourceProvider !== "function")
        throw new TypeError("indoor generator integration input is invalid");
    const state: IntegrationState = { workspace, publishPreview, sourceProvider, generator: createProjectIdGenerator(), ui: null,
        plan: null, assigned: null, blockout: null, prefab: null, settings: null, editedSnapshot: null, closed: false };
    const ui = initializeIndoorGeneratorUi(root, {
        preview: settings => createLinearIndoorPreview(state, settings),
        save: settings => saveIndoorPreview(state, settings),
    });
    state.ui = ui;
    let facade: IndoorGeneratorIntegration;
    facade = Object.freeze(Object.defineProperties({}, {
        ui: { enumerable: true, get: () => state.ui },
        hasPreview: { enumerable: true, get: () => !state.closed && (state.blockout !== null || state.prefab !== null) },
        roomCount: { enumerable: true, get: () => state.closed ? 0 : state.blockout?.roomCount ?? state.assigned?.rooms.length ?? 0 },
        closed: { enumerable: true, get: () => state.closed },
    })) as IndoorGeneratorIntegration;
    integrations.set(facade, state);
    return facade;
}
/** AX-APP-067 */
export function destroyIndoorGeneratorIntegration(owner: IndoorGeneratorIntegration): void {
    const state = integrations.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("indoor generator integration is foreign");
    if (state.closed)
        return;
    if (state.ui !== null)
        destroyIndoorGeneratorUi(state.ui);
    releasePreview(state);
    state.ui = null;
    state.closed = true;
}
/** AX-APP-068 */
export function clearIndoorGeneratorPreview(owner: IndoorGeneratorIntegration): void {
    const state = integrations.get(owner);
    if (state === undefined || !Object.isFrozen(owner) || state.closed)
        throw new TypeError("indoor generator integration is closed or foreign");
    releasePreview(state);
    invalidateIndoorGeneratorUiPreview(state.ui!, "Preview cleared after scene change.");
}
/** AX-APP-212 */
export async function translateIndoorGeneratorRoom(owner: IndoorGeneratorIntegration, roomIndex: number, delta: readonly [
    number,
    number,
    number
]): Promise<void> {
    const state = integrations.get(owner);
    if (state === undefined || !Object.isFrozen(owner) || state.closed || state.editedSnapshot === null || state.assigned === null)
        throw new TypeError("indoor generator preview is closed, foreign or missing");
    const edited = composeIndoorRoomTranslationEdit(state.editedSnapshot, roomIndex, delta);
    const assigned = assignEditedIndoorScenePlan(state.assigned, edited);
    if (state.prefab !== null) {
        if (state.sourceProvider === null)
            throw new Error("generated prefab room editing requires its source asset provider");
        const source = await state.sourceProvider();
        if (source === null)
            throw new Error("generated prefab room source asset is unavailable");
        let sourcePlan: ReturnType<typeof createIndoorPrefabDecodedSourcePlan> | null = null;
        let candidate: IndoorPrefabSceneInstantiation | null = null;
        let resident: ReturnType<typeof createIndoorPrefabResidentScene> | null = null;
        let rawSceneOwned = true;
        try {
            const snapshot = readIndoorPrefabSceneSnapshot(state.prefab);
            if (snapshot.sources.some(row => row.prefabId !== source.sourceKey))
                throw new Error("generated prefab room source asset changed");
            sourcePlan = createIndoorPrefabDecodedSourcePlan(source.sourceKey, source.scene);
            rawSceneOwned = false;
            const bindings = Object.freeze([Object.freeze({ prefabId: source.sourceKey, plan: sourcePlan.plan! })]);
            const mappings = Object.freeze(snapshot.occurrences.map(row => Object.freeze({ ...row })));
            candidate = createIndoorPrefabSceneInstantiationWithOverrides(assigned, bindings, mappings, readIndoorPrefabInstanceOverrides(state.prefab));
            resident = createIndoorPrefabResidentScene(candidate, Object.freeze([sourcePlan]));
            const scene = takeIndoorPrefabResidentScene(resident);
            await state.publishPreview(scene, nextId(state));
            if (state.closed)
                throw new Error("indoor generator closed during edited prefab publication");
            const prior = state.prefab;
            state.prefab = candidate;
            state.assigned = assigned;
            state.editedSnapshot = edited;
            candidate = null;
            destroyIndoorPrefabSceneInstantiation(prior);
            return;
        }
        finally {
            if (resident !== null)
                destroyIndoorPrefabResidentScene(resident);
            if (sourcePlan !== null)
                destroyIndoorPrefabDecodedSourcePlan(sourcePlan);
            if (candidate !== null)
                destroyIndoorPrefabSceneInstantiation(candidate);
            if (rawSceneOwned)
                for (const image of source.scene.decodedImages)
                    image.close?.();
        }
    }
    const candidate = createIndoorBlockoutScene(assigned);
    try {
        if (candidate.scene === null)
            throw new Error("edited indoor blockout scene is missing");
        await state.publishPreview(candidate.scene, nextId(state));
        if (state.closed)
            throw new Error("indoor generator closed during edited preview publication");
        const prior = state.blockout;
        state.blockout = candidate;
        state.assigned = assigned;
        state.editedSnapshot = edited;
        if (prior !== null)
            destroyIndoorBlockoutScene(prior);
    }
    catch (error) {
        destroyIndoorBlockoutScene(candidate);
        throw error;
    }
}
