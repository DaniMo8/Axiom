import { generateProjectUuidV7, type ProjectEntropySource, type ProjectIdGenerator } from "./project-identity.ts";
import { createNewProjectEnvelope, decodeProjectFile, encodeProjectFile } from "./project-document.ts";
import { validateProjectEnvelope, type ProjectBlobDescriptor, type ProjectEnvelopeV1 } from "./project-envelope.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
import { sha256ProjectBytes } from "./project-digest.ts";
import { appendProjectCommand, createProjectJournal, type ProjectCommandRecord } from "./project-journal.ts";
import { checkpointProjectSession, checkpointProjectSessionV2,
closeProjectSession, createProjectSession, createProjectSessionV2, stageProjectSessionBlob, type ProjectSession } from "./project-session.ts";
import type { ProjectCheckpointReceipt } from "./project-checkpoint-commit.ts";
import { restoreProjectBlobStore, restoreProjectWorkspaceFromStore } from "./project-store-restore.ts";
import type { IndexedDbProjectStore } from "../platform/indexeddb-project-store.ts";
import type { AssetCatalogRecord } from "../assets/asset-catalog.ts";
import { copyProjectBlob, createProjectBlobStore, destroyProjectBlobStore, publishProjectBlob, type ProjectBlobStore } from "./project-blob-store.ts";
import { decodeProjectBundle, encodeProjectBundle } from "./project-bundle.ts";
import { decodeProjectBundleV2, encodeProjectBundleV2, hasProjectBundleV2Magic } from "./project-bundle-v2.ts";
import { finalizeProjectPackageV2 } from "./project-package-v2.ts";
import { createProjectV1MigrationPlan, reconstructProjectEnvelopeV1 } from "./project-v1-migration-plan.ts";
import type { ProjectManifestBuildSettingsV2 } from "./project-manifest-v2.ts";
import type { ProjectReferenceClosure } from "./project-reference-closure.ts";
import type { ProjectReferenceEdge } from "./project-reference-closure.ts";
import type { ProjectStableId } from "./project-domain-identity.ts";
import { createProjectV2PersistenceContext, prepareProjectV2PersistenceSnapshot, type ProjectV2PersistenceContext } from "./project-v2-persistence-snapshot.ts";
import { createProjectDomainMutationReceipt, type ProjectDomainMutationCommand, type ProjectDomainMutationReceipt } from "./project-domain-command.ts";
import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { validateGameAuthoringDocument, type GameAuthoringDocument } from "./game-document-authoring.ts";
import { composeMultiSceneProjectCandidate, type MultiSceneProjectRequest } from "./multi-scene-authority.ts";
import { decodeAuthoredDataSection,
decodeAuthoredEventSection, encodeAuthoredDataSection, encodeAuthoredEventSection, decodeAuthoredNarrativeSection, encodeAuthoredNarrativeSection,
decodeEventNodeRuntimeSection, encodeEventNodeRuntimeSection, type AuthoredNarrativeSection } from "./authored-project-sections.ts";
import type { DataAuthoringSnapshot } from "../app/data-authoring-ui.ts";
import type { AuthoredEventNode } from "../gameplay/authored-event-program.ts";
import type { EventNodeRuntimeRecord } from "../gameplay/event-node-runtime-authority.ts";
import { compileNarrativeDetails, type NarrativeDetailRecord } from "../gameplay/narrative-detail-authority.ts";
import { decodeAnimationAssetArtifact, encodeAnimationAssetArtifact, type AnimationAssetDefinition } from "../animation/animation-asset-authority.ts";
import { decodeAuthoredMediaAssets, encodeAuthoredMediaAssets, type AuthoredMediaAsset } from "../assets/authored-media-asset.ts";
import { decodeAssetDerivedCache, destroyAssetDerivedCache } from "../assets/asset-derived-cache.ts";
import { decodeAnimationStateGraph, encodeAnimationStateGraph } from "../animation/state-graph-persistence.ts";
import { decodeTerrainDocument, encodeTerrainDocument, type TerrainDocument } from "../terrain/terrain-document-authority.ts";
import type { AnimationStateGraphDefinition } from "../animation/state-graph.ts";
import { decodeDerivedValueDefinitions, encodeDerivedValueDefinitions } from "../game-data/derived-value-persistence.ts";
import type { DerivedValueDefinition } from "../game-data/derived-value-graph.ts";
import { createDataTableFromBytes, destroyDataTable, exportDataTable, type DataTable } from "../game-data/data-table.ts";
import { decodeGenericSchemaDefinition, encodeGenericSchemaDefinition } from "../game-data/generic-schema-persistence.ts";
import type { GenericSchemaDefinition } from "../game-data/generic-schema.ts";
import { compileDeclaredScopes, copyDeclaredScopes,
decodeDeclaredScopes, destroyDeclaredScopes, encodeDeclaredScopes, type DeclaredScopeDefinition } from "../game-data/declared-scope.ts";
import { compileLocalizationCatalog, copyLocalizationCatalog, decodeLocalizationCatalog,
destroyLocalizationCatalog, encodeLocalizationCatalog, type LocalizationCatalogDefinition } from "../game-data/localization-catalog.ts";
import { decodeEnvironmentProfileDefinition,
encodeEnvironmentProfileDefinition, type EnvironmentProfileDefinition } from "../environment/environment-authoring-profile.ts";
import { decodeSceneLightDefinitions, encodeSceneLightDefinitions, type SceneLightDefinition } from "../render/scene-light-authority.ts";
import { compileLocalizedCaptionTrack, copyLocalizedCaptionCues, decodeLocalizedCaptionTrack,
destroyLocalizedCaptionTrack, encodeLocalizedCaptionTrack, type LocalizedCaptionCue } from "../audio/localized-caption-track.ts";
import { applyProjectAssetImportEdit, createProjectAssetImportEdit,
destroyProjectAssetImportEdit, readProjectAssetImportCommand, type ProjectAssetImportEdit } from "./project-asset-edit.ts";
import { decodeAssetEditorMetadata, encodeAssetEditorMetadata, type AssetEditorMetadata } from "./asset-editor-metadata.ts";
import { decodeAssetSupplementalMetadata, encodeAssetSupplementalMetadata,
type AssetSupplementalMetadata } from "../assets/asset-supplemental-metadata.ts";
import { decodeAdvancedAssetRecipes, encodeAdvancedAssetRecipes,
type AdvancedAssetRecipe } from "../assets/advanced-asset-recipes.ts";
import { decodeAssetSmartCollections, encodeAssetSmartCollections, type AssetSmartCollectionSnapshot } from "../assets/asset-smart-collections.ts";
import { decodeAssetValidationEvidence, encodeAssetValidationEvidence, type AssetValidationEvidenceSnapshot } from "../assets/asset-validation-evidence.ts";
import { decodePrefabTemplate, encodePrefabTemplate } from "../entity/prefab-persistence.ts";
import { destroyPrefabTemplate, type PrefabTemplate } from "../entity/prefab-template.ts";
import { decodeAssetPackageImportReceipt, encodeAssetPackageImportReceipt, type AssetPackageImportReceipt } from "../assets/asset-package-import-receipt.ts";
import { compileProceduralTerrainGraph, copyProceduralTerrainGraphDefinition,
destroyProceduralTerrainGraph, type ProceduralTerrainGraphDefinition } from "../terrain/procedural-terrain-graph.ts";
import { compileProceduralBiomeGraph,
copyProceduralBiomeGraphDefinition, destroyProceduralBiomeGraph, type ProceduralBiomeGraphDefinition } from "../terrain/procedural-biome-graph.ts";
import { compileProceduralTerrainMaterial, copyProceduralTerrainMaterialDefinition,
destroyProceduralTerrainMaterial, type ProceduralTerrainMaterialDefinition } from "../terrain/procedural-terrain-material.ts";
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const assetIdPattern = /^[0-9a-f]{32}$/u, hashPattern = /^[0-9a-f]{64}$/u, capabilityIdPattern = /^AX-(?:[A-Z0-9]+-)+\d+$/u,
capabilityRequestIdPattern = /^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u, semverPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;
export interface ProjectCapabilityAdoptionAuthorization {
    readonly format: "AXPROJECTCAPADOPT1";
    readonly projectId: string;
    readonly requestId: string;
    readonly contractId: string;
    readonly version: string;
    readonly publicationHash: string;
    readonly artifactHash: string;
    readonly evidenceHash: string;
    readonly externalLockHash: string;
}
export interface ProjectCapabilityAdoptionReceipt {
    readonly format: "AXPROJECTCAPRECEIPT1";
    readonly receiptHash: string;
    readonly projectId: string;
    readonly commandId: string;
    readonly requestId: string;
    readonly contractId: string;
    readonly version: string;
    readonly publicationHash: string;
    readonly artifactHash: string;
    readonly evidenceHash: string;
    readonly externalLockHash: string;
    readonly priorProjectRevision: number;
    readonly resultProjectRevision: number;
    readonly changed: boolean;
}
export type ProjectAutosaveState = "saved" | "read-only" | "unavailable";
export interface ProjectWorkspace {
    readonly project: ProjectEnvelopeV1;
    readonly projectId: string;
    readonly projectName: string;
    readonly autosaveState: ProjectAutosaveState;
    readonly lastCheckpoint: ProjectSession["lastCheckpoint"];
    readonly v2PersistenceReady: boolean;
    readonly closed: boolean;
}
interface WorkspaceState {
    store: IndexedDbProjectStore | null;
    session: ProjectSession | null;
    project: ProjectEnvelopeV1;
    blobs: ProjectBlobStore;
    idGenerator: ProjectIdGenerator | null;
    entropy: ProjectEntropySource | null;
    sha256Adapter: ProjectSha256Adapter | null;
    ownerToken: string;
    leaseDurationMs: number;
    busy: boolean;
    v2Context: ProjectV2PersistenceContext | null;
    closed: boolean;
}
const workspaces = new WeakMap<ProjectWorkspace, WorkspaceState>();
function workspaceProjectName(value: ProjectEnvelopeV1 | string): string {
    let name: unknown = value;
    if (typeof value !== "string") {
        const extension = value.extensions["axiom.project"];
        name = typeof extension === "object" && extension !== null && !Array.isArray(extension)
            ? (extension as Record<string, unknown>)["name"] : value.scenes[0]?.name ?? "Project";
    }
    if (typeof name !== "string" || name.length < 1 || name.length > 256)
        throw new RangeError("workspace project name is invalid");
    for (let index = 0; index < name.length; index += 1) {
        const unit = name.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = name.charCodeAt(index + 1);
            if (low < 0xdc00 || low > 0xdfff)
                throw new RangeError("workspace name Unicode is invalid");
            index += 1;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            throw new RangeError("workspace name Unicode is invalid");
    }
    return name;
}
function requireProjectWorkspace(workspace: ProjectWorkspace): WorkspaceState {
    const state = workspaces.get(workspace);
    if (state === undefined || state.closed || !Object.isFrozen(workspace) || state.idGenerator === null
        || state.entropy === null || state.sha256Adapter === null || (state.store === null) !== (state.session === null))
        throw new TypeError("project workspace is closed or foreign");
    return state;
}
function beginWorkspaceOperation(state: WorkspaceState): void {
    if (state.busy)
        throw new Error("project workspace operation is already in progress");
    state.busy = true;
}
function workspaceFileName(name: string): string {
    let base = name.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/gu, "-").replace(/[. -]+$/gu, "").replace(/^[. -]+/gu, "");
    if (base.length > 122) {
        base = base.slice(0, 122);
        const last = base.charCodeAt(base.length - 1);
        if (last >= 0xd800 && last <= 0xdbff)
            base = base.slice(0, -1);
    }
    return `${base || "project"}.axiom`;
}
const GAME_DATA_MIME = "application/vnd.axiom.game-data+json";
function validateWorkspaceGameDataBytes(value: Uint8Array): Uint8Array {
    if (!(value instanceof Uint8Array) || value.byteLength < 1 || value.byteLength > 67108864)
        throw new RangeError("workspace game-data bytes are invalid");
    const owned = value.slice(), text = new TextDecoder("utf-8", { fatal: true }).decode(owned), parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed) || JSON.stringify(parsed) !== text)
        throw new TypeError("workspace game data is not canonical");
    const record = parsed as Record<string, unknown>, keys = Object.keys(record).sort();
    if (JSON.stringify(keys) !== '["format","owners","schema"]' || record["format"] !== "AXDAT1"
        || !Array.isArray(record["schema"]) || !Array.isArray(record["owners"]))
        throw new TypeError("workspace game-data document is invalid");
    return owned;
}
function workspaceGameDataEntry(project: ProjectEnvelopeV1): ProjectEnvelopeV1["data"][number] | null {
    let result: ProjectEnvelopeV1["data"][number] | null = null;
    for (const entry of project.data)
        if (entry.kind === "axiom.game-data") {
            if (result !== null)
                throw new Error("workspace game-data entry is ambiguous");
            result = entry;
        }
    return result;
}
function validateWorkspaceTriggerStateBytes(value: Uint8Array): Readonly<Record<string, unknown>> {
    if (!(value instanceof Uint8Array) || value.byteLength < 1 || value.byteLength > 4194304)
        throw new RangeError("workspace trigger-state bytes are invalid");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(value), parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed) || JSON.stringify(parsed) !== text)
        throw new TypeError("workspace trigger state is not canonical");
    const record = parsed as Record<string, unknown>;
    if (JSON.stringify(Object.keys(record).sort()) !== '["format","generation","intents","lastTick","objectives","triggers"]'
        || record["format"] !== "AXTRG1" || !Number.isSafeInteger(record["generation"]) || (record["generation"] as number) < 0
        || !Number.isSafeInteger(record["lastTick"]) || (record["lastTick"] as number) < -1
        || !Array.isArray(record["intents"]) || !Array.isArray(record["objectives"]) || !Array.isArray(record["triggers"]))
        throw new TypeError("workspace trigger-state document is invalid");
    return record;
}
function workspaceTriggerStateEntry(project: ProjectEnvelopeV1): ProjectEnvelopeV1["gameplay"][number] | null {
    let result: ProjectEnvelopeV1["gameplay"][number] | null = null;
    for (const entry of project.gameplay)
        if (entry.kind === "axiom.trigger-state") {
            if (result !== null)
                throw new Error("workspace trigger-state entry is ambiguous");
            result = entry;
        }
    return result;
}
function projectReferencesBlob(project: ProjectEnvelopeV1, sha256: string, excludedEntryId: string): boolean {
    for (const section of [project.worlds, project.assets, project.scenes, project.gameplay, project.data])
        for (const entry of section)
            if (entry.id !== excludedEntryId && typeof entry.payload === "object" && entry.payload !== null
                && !Array.isArray(entry.payload) && (entry.payload as Record<string, unknown>)["blobSha256"] === sha256)
                return true;
    return false;
}
async function createWorkspaceSession(state: WorkspaceState, project: ProjectEnvelopeV1,
nowMs: number, signal?: AbortSignal, context?: ProjectV2PersistenceContext, blobGeneration?: number): Promise<ProjectSession | null> {
    if (state.store !== null && context !== undefined) {
        if (blobGeneration === undefined)
            throw new TypeError("workspace v2 session blob generation is missing");
        const snapshot = await prepareProjectV2PersistenceSnapshot(project, blobGeneration, context, state.sha256Adapter!);
        return createProjectSessionV2(project, snapshot, state.store, state.ownerToken, nowMs, state.leaseDurationMs, state.sha256Adapter!, signal);
    }
    return state
        .store === null ? null : createProjectSession(project, state.store, state.ownerToken, nowMs, state.leaseDurationMs, state.sha256Adapter!, signal);
}
async function createPristineWorkspaceV2Context(project:
ProjectEnvelopeV1, blobGeneration: number, adapter: ProjectSha256Adapter): Promise<ProjectV2PersistenceContext> {
    if (project.revision !== 0 || project.scenes.length !== 1 || project.gameplay.length !== 1
        || project.assets.length !== 1 || project.data.length !== 1)
        throw new Error("project v2 persistence requires reviewed build and reference settings");
    const expected = createNewProjectEnvelope(project.projectId,
    project.scenes[0]!.id, workspaceProjectName(project)), actualBytes = encodeProjectFile(project), expectedBytes = encodeProjectFile(expected);
    if (actualBytes.byteLength !== expectedBytes.byteLength || actualBytes.some((byte, index) => byte !== expectedBytes[index]))
        throw new Error("project v2 persistence requires reviewed build and reference settings");
    const plan = await createProjectV1MigrationPlan(project, adapter);
    const gameId = project.gameplay[0]!.id, sceneId = project.scenes[0]!.id;
    const gameRoot = plan.documents.find(document => document.id.kind === "game-document")!.id;
    const sceneRoot = plan.documents.find(document => document.id.kind === "scene")!.id;
    const edges = Object.freeze([Object.freeze({ source: gameRoot, target: sceneRoot, fieldPath: "/startSceneId" })]);
    return createProjectV2PersistenceContext(project, blobGeneration, Object.freeze(plan.documents.map(document =>
    document.id)), edges, Object.freeze({ target: "web", entryGameId: gameId, startSceneId: sceneId, capabilityLock: Object.freeze([]),
        quality: "balanced", offline: true }), adapter);
}
async function commitWorkspaceCommandState(state: WorkspaceState, current: ProjectEnvelopeV1, session:
ProjectSession | null, next: ProjectEnvelopeV1, command: ProjectCommandRecord, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    if (state.v2Context !== null || session?.v2Context !== null && session?.v2Context !== undefined)
        throw new Error("v2-backed project command requires refreshed reference authority");
    const sha256Adapter = state.sha256Adapter!, project = decodeProjectFile(encodeProjectFile(next));
    if (project.projectId !== current.projectId || project.revision !== current.revision + 1)
        throw new RangeError("workspace command project identity or revision is invalid");
    const previousHash = await sha256ProjectBytes(encodeProjectFile(current), sha256Adapter);
    const resultHash = await sha256ProjectBytes(encodeProjectFile(project), sha256Adapter);
    if (state.closed || state.project !== current || state.session !== session)
        throw new Error("project workspace changed during command validation");
    const journal = createProjectJournal(current.projectId, current.revision, previousHash, 1, 67108864);
    appendProjectCommand(journal, command);
    if (journal.currentRevision !== project.revision || journal.currentHash !== resultHash)
        throw new RangeError("workspace command result diverges from project");
    if (session === null) {
        state.project = project;
        return null;
    }
    if (!session.writable)
        throw new TypeError("project workspace is read-only");
    const receipt = await checkpointProjectSession(session, project, signal);
    if (state.closed || state.project !== current || state.session !== session)
        throw new Error("project workspace changed during checkpoint");
    state.project = project;
    return receipt;
}
async function commitWorkspaceCommandStateV2(state: WorkspaceState, current: ProjectEnvelopeV1,
session: ProjectSession | null, next: ProjectEnvelopeV1, command: ProjectCommandRecord, resourceIds: readonly ProjectStableId[], edges:
readonly ProjectReferenceEdge[], buildSettings: ProjectManifestBuildSettingsV2, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const adapter = state.sha256Adapter!, project = decodeProjectFile(encodeProjectFile(next)), blobGeneration = state.blobs.generation;
    if (project.projectId !== current.projectId || project.revision !== current.revision + 1)
        throw new RangeError("workspace v2 command project identity or revision is invalid");
    const context = await createProjectV2PersistenceContext(project, blobGeneration, resourceIds,
    edges, buildSettings, adapter), snapshot = await prepareProjectV2PersistenceSnapshot(project, blobGeneration, context, adapter), previousHash
    = await sha256ProjectBytes(encodeProjectFile(current), adapter), resultHash = await sha256ProjectBytes(encodeProjectFile(project), adapter);
    if (state.closed || state.project !== current || state.session !== session || state.blobs.generation !== blobGeneration)
        throw new Error("project workspace changed during v2 command validation");
    const journal = createProjectJournal(current.projectId, current.revision, previousHash, 1, 67108864);
    appendProjectCommand(journal, command);
    if (journal.currentRevision !== project.revision || journal.currentHash !== resultHash)
        throw new RangeError("workspace v2 command result diverges from project");
    if (session === null) {
        state.project = project;
        state.v2Context = context;
        return null;
    }
    if (!session.writable)
        throw new TypeError("project workspace is read-only");
    const receipt = await checkpointProjectSessionV2(session, project, snapshot, signal);
    if (state.closed || state.project !== current || state.session !== session || state.blobs.generation !== blobGeneration)
        throw new Error("project workspace changed during v2 checkpoint");
    state.project = project;
    state.v2Context = context;
    return receipt;
}
/** AX-PRJ-026 */
export async function createProjectWorkspace(store: IndexedDbProjectStore
| null, activeProjectId: string | null, ownerToken: string, nowMs: number, leaseDurationMs: number, sha256Adapter: ProjectSha256Adapter,
idGenerator: ProjectIdGenerator, entropy: ProjectEntropySource, defaultName: string, signal?: AbortSignal): Promise<ProjectWorkspace> {
    const name = workspaceProjectName(defaultName);
    if (store?.closed || (activeProjectId !== null && !uuidV7.test(activeProjectId)))
        throw new TypeError("workspace storage input is invalid");
    let project: ProjectEnvelopeV1 | null = null;
    let restoredBlobs: ProjectBlobStore | null = null;
    let restoredV2Context: ProjectV2PersistenceContext | null = null;
    if (store !== null && activeProjectId !== null) {
        const recovered = await restoreProjectWorkspaceFromStore(store, activeProjectId, sha256Adapter, signal);
        if (recovered !== null) {
            project = recovered.project;
            restoredV2Context = recovered.context;
        }
        if (project !== null)
            restoredBlobs = await restoreProjectBlobStore(store, project, sha256Adapter, signal);
    }
    if (project === null) {
        const projectId = generateProjectUuidV7(idGenerator, nowMs, entropy);
        const sceneId = generateProjectUuidV7(idGenerator, nowMs, entropy);
        project = createNewProjectEnvelope(projectId, sceneId, name);
    }
    const state: WorkspaceState = { store, session: null, project,
        blobs: restoredBlobs ?? createProjectBlobStore(262144, 1073741824),
        idGenerator, entropy, sha256Adapter, ownerToken,
        leaseDurationMs, busy: false, v2Context: restoredV2Context, closed: false };
    try {
        state.session = await createWorkspaceSession(state, project, nowMs, signal, state.v2Context ?? undefined, state.blobs.generation);
    }
    catch (error) {
        destroyProjectBlobStore(state.blobs);
        throw error;
    }
    const facade = Object.freeze(Object.defineProperties({}, {
        project: { enumerable: true, get: () => state.project }, projectId: { enumerable: true, get: () => state.project.projectId },
        projectName: { enumerable: true, get: () => workspaceProjectName(state.project) },
        autosaveState: { enumerable: true, get: (): ProjectAutosaveState => state.session === null ? "unavailable"
                : state.session.writable ? "saved" : "read-only" },
        lastCheckpoint: { enumerable: true, get: () => state.session?.lastCheckpoint ?? null },
        v2PersistenceReady: { enumerable: true, get: () => state.v2Context !== null
                && state.v2Context.projectRevision === state.project.revision
                && state.v2Context.blobGeneration === state.blobs.generation },
        closed: { enumerable: true, get: () => state.closed },
    })) as ProjectWorkspace;
    workspaces.set(facade, state);
    return facade;
}
/** AX-PRJ-027 */
export async function newWorkspaceProject(workspace: ProjectWorkspace, projectName: string, nowMs: number, signal?: AbortSignal): Promise<ProjectEnvelopeV1> {
    const state = requireProjectWorkspace(workspace);
    beginWorkspaceOperation(state);
    try {
        const name = workspaceProjectName(projectName), projectId = generateProjectUuidV7(state.idGenerator!, nowMs, state.entropy!);
        const sceneId = generateProjectUuidV7(state.idGenerator!, nowMs, state.entropy!);
        const project = createNewProjectEnvelope(projectId, sceneId, name);
        const replacement = await createWorkspaceSession(state, project, nowMs, signal);
        if (state.closed) {
            if (replacement !== null)
                closeProjectSession(replacement);
            throw new Error("project workspace closed during operation");
        }
        if (state.session !== null)
            closeProjectSession(state.session);
        const priorBlobs = state.blobs;
        state.blobs = createProjectBlobStore(262144, 1073741824);
        state.project = project;
        state.v2Context = null;
        state.session = replacement;
        destroyProjectBlobStore(priorBlobs);
        return project;
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-028 */
export async function openWorkspaceProject(workspace: ProjectWorkspace, bytes: Uint8Array, nowMs: number, signal?: AbortSignal): Promise<ProjectEnvelopeV1> {
    const state = requireProjectWorkspace(workspace);
    beginWorkspaceOperation(state);
    try {
        let openedContext: ProjectV2PersistenceContext | null = null;
        const decoded = hasProjectBundleV2Magic(bytes) ? await (async () => {
            const value = await decodeProjectBundleV2(bytes, state.sha256Adapter!, signal);
            try {
                const envelope = await reconstructProjectEnvelopeV1(value.packageV2.migrationPlan, state.sha256Adapter!);
                openedContext = Object.freeze({ format: "AXIOMV2CONTEXT1", projectId: envelope.projectId,
                    projectRevision: envelope.revision, blobGeneration: value.blobs.generation,
                    buildSettings: value.packageV2.manifest.buildSettings,
                    referenceClosure: value.packageV2.referenceClosure });
                return Object.freeze({ envelope, blobs: value.blobs });
            }
            catch (error) {
                destroyProjectBlobStore(value.blobs);
                throw error;
            }
        })() : await decodeProjectBundle(bytes, state.sha256Adapter!, signal), project = decoded.envelope;
        let replacement: ProjectSession | null = null;
        try {
            replacement = await createWorkspaceSession(state, project, nowMs, signal, openedContext ?? undefined, decoded.blobs.generation);
        }
        catch (error) {
            destroyProjectBlobStore(decoded.blobs);
            throw error;
        }
        if (state.closed) {
            if (replacement !== null)
                closeProjectSession(replacement);
            destroyProjectBlobStore(decoded.blobs);
            throw new Error("project workspace closed during operation");
        }
        if (state.session !== null)
            closeProjectSession(state.session);
        const priorBlobs = state.blobs;
        state.project = project;
        state.blobs = decoded.blobs;
        state.v2Context = openedContext;
        state.session = replacement;
        destroyProjectBlobStore(priorBlobs);
        return project;
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-031 */
export async function commitWorkspaceProjectCommand(workspace:
ProjectWorkspace, next: ProjectEnvelopeV1, command: ProjectCommandRecord, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-172 */
export async function commitWorkspaceProjectCommandV2(workspace:
ProjectWorkspace, next: ProjectEnvelopeV1, command: ProjectCommandRecord, resourceIds: readonly ProjectStableId[], edges:
readonly ProjectReferenceEdge[], buildSettings: ProjectManifestBuildSettingsV2, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        return await commitWorkspaceCommandStateV2(state, current, session, next, command, resourceIds, edges, buildSettings, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-173 */
export async function commitWorkspaceProjectCommandV2UnchangedReferences(workspace:
ProjectWorkspace, next: ProjectEnvelopeV1, command: ProjectCommandRecord, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace), context = state.v2Context;
    if (context === null || context.projectRevision !== state.project.revision
        || context.blobGeneration !== state.blobs.generation)
        throw new Error("unchanged-reference v2 command requires current reviewed authority");
    const plan = await createProjectV1MigrationPlan(next, state.sha256Adapter!), oldKeys = context.referenceClosure.resources
        .map(resource => `${resource.id.kind}:${resource.id.value}`).sort(), newIds = Object.freeze(plan.documents.map(document => document.id)), newKeys = newIds.map(id => `${id.kind}:${id.value}`).sort();
    if (oldKeys.length !== newKeys.length || oldKeys.some((key, index) => key !== newKeys[index]))
        throw new Error("unchanged-reference v2 command changed the resource identity set");
    return commitWorkspaceProjectCommandV2(workspace, next, command, newIds, context.referenceClosure.edges, context.buildSettings, signal);
}
function assertCapabilityAdoptionAuthorization(value: ProjectCapabilityAdoptionAuthorization, projectId: string): void {
    const keys = ["artifactHash", "contractId", "evidenceHash", "externalLockHash", "format", "projectId",
        "publicationHash", "requestId", "version"];
    if (!Object.isFrozen(value) || Object.keys(value).sort().join("|") !== keys.join("|")
        || value.format !== "AXPROJECTCAPADOPT1" || value.projectId !== projectId || !capabilityRequestIdPattern.test(value.requestId)
        || !capabilityIdPattern.test(value.contractId) || !semverPattern.test(value.version)
        || ![value.publicationHash, value.artifactHash, value.evidenceHash, value.externalLockHash].every(hash => hashPattern.test(hash)))
        throw new TypeError("portable capability adoption authorization is invalid or belongs to another project");
}
async function createCapabilityAdoptionReceipt(authorization: ProjectCapabilityAdoptionAuthorization, commandId: string, priorProjectRevision:
number, resultProjectRevision: number, changed: boolean, adapter: ProjectSha256Adapter): Promise<ProjectCapabilityAdoptionReceipt> {
    const body = Object.freeze({ format: "AXPROJECTCAPRECEIPT1" as const, projectId: authorization.projectId,
        commandId, requestId: authorization.requestId, contractId: authorization.contractId, version: authorization.version,
        publicationHash: authorization.publicationHash, artifactHash: authorization.artifactHash,
        evidenceHash: authorization.evidenceHash, externalLockHash: authorization.externalLockHash,
        priorProjectRevision, resultProjectRevision,
        changed }), receiptHash = await sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue(body, { maximumDepth: 8, maximumNodes: 64,
        maximumStringCodeUnits: 4096, maximumOutputBytes: 65536 })), adapter);
    return Object.freeze({ ...body, receiptHash });
}
/** AX-PRJ-190 */
export async function adoptWorkspaceCapabilityV2(workspace: ProjectWorkspace,
authorization: ProjectCapabilityAdoptionAuthorization, commandId: string, signal?: AbortSignal): Promise<ProjectCapabilityAdoptionReceipt> {
    const state = requireProjectWorkspace(workspace), current = state.project, context = state.v2Context;
    assertCapabilityAdoptionAuthorization(authorization, current.projectId);
    if (!uuidV7.test(commandId) || commandId === current.projectId)
        throw new RangeError("portable capability adoption command identity is invalid");
    if (context === null || context.projectRevision !== current.revision || context.blobGeneration !== state.blobs.generation)
        throw new Error("portable capability adoption requires current reviewed v2 authority");
    const existing = context.buildSettings.capabilityLock.find(entry => entry.contractId === authorization.contractId);
    if (existing !== undefined) {
        if (existing.version !== authorization.version || existing.evidenceHash !== authorization.evidenceHash)
            throw new Error("portable capability adoption conflicts with the project's exact approved capability lock");
        return createCapabilityAdoptionReceipt(authorization, commandId, current.revision, current.revision, false, state.sha256Adapter!);
    }
    if (current.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("project revision is exhausted");
    const capabilityLock = Object.freeze([...context.buildSettings.capabilityLock,
        Object.freeze({ contractId: authorization.contractId, version: authorization.version,
            evidenceHash: authorization
                .evidenceHash })].sort((left, right) => left.contractId.localeCompare(right.contractId, "en"))), buildSettings = Object.freeze({
        ...context.buildSettings, capabilityLock
    }), next = validateProjectEnvelope({ ...current, revision: current.revision + 1 }), previousHash
    = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next),
    state.sha256Adapter!), command: ProjectCommandRecord = Object.freeze({ id: commandId, baseRevision: current.revision,
        resultRevision: next.revision, previousHash, resultHash,
        payload: Object.freeze({ operation: "adopt-capability", authorization }), inverse: null, checkpointBarrier: true,
        readIds: Object.freeze([current.projectId]), writeIds: Object.freeze([current.projectId]) });
    await commitWorkspaceProjectCommandV2(workspace, next,
    command, Object.freeze(context.referenceClosure.resources.map(resource => resource.id)), context.referenceClosure.edges, buildSettings, signal);
    return createCapabilityAdoptionReceipt(authorization, commandId, current.revision, next.revision, true, state.sha256Adapter!);
}
/** AX-PRJ-174 */
export async function renameWorkspaceProjectV2(workspace:
ProjectWorkspace, projectName: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace), current = state.project, name = workspaceProjectName(projectName);
    if (!uuidV7.test(commandId) || commandId === current.projectId || current.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("workspace project rename identity or revision is invalid");
    const prior = current.extensions["axiom.project"] as Readonly<Record<string,
    unknown>>, extension = Object.freeze({ ...prior, name }), next = validateProjectEnvelope({ ...current,
        revision: current.revision + 1, extensions: { ...current
                .extensions, "axiom.project": extension } }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
                resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = Object.freeze({
        id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
        payload: Object.freeze({ operation: "rename-project", name }),
        inverse: Object.freeze({ operation: "rename-project", name: workspaceProjectName(current) }),
        checkpointBarrier: false, readIds: Object.freeze([current.projectId]), writeIds: Object.freeze([current.projectId])
    });
    return commitWorkspaceProjectCommandV2UnchangedReferences(workspace, next, command, signal);
}
/** AX-PRJ-185 */
export async function renameWorkspaceGameDocumentV2(workspace: ProjectWorkspace, domainCommand: ProjectDomainMutationCommand,
receiptId: ProjectStableId, gameDocumentId: string, nameValue: string, signal?: AbortSignal): Promise<ProjectDomainMutationReceipt> {
    const state = requireProjectWorkspace(workspace),
    current = state.project, name = workspaceProjectName(nameValue), entry = current.gameplay.find(value => value.id === gameDocumentId);
    if (domainCommand.domain !== "game" || domainCommand.expectedRevision !== current.revision
        || domainCommand.operation !== "game.document.rename" || entry === undefined
        || domainCommand.affectedIds.length !== 1 || domainCommand.affectedIds[0]!.kind !== "game-document"
        || domainCommand.affectedIds[0]!.value !== gameDocumentId
        || canonicalizeProjectValue(domainCommand.payload, { maximumDepth: 8, maximumNodes: 128,
            maximumStringCodeUnits: 4096,
            maximumOutputBytes: 65536 }) !== canonicalizeProjectValue(Object.freeze({ gameDocumentId, name }), { maximumDepth: 8, maximumNodes: 128,
            maximumStringCodeUnits: 4096, maximumOutputBytes: 65536 }))
        throw new Error("Game document rename command is stale or mismatched");
    const receipt
    = await createProjectDomainMutationReceipt(domainCommand, receiptId, current.revision + 1, domainCommand.affectedIds, Object.freeze([]),
    state.sha256Adapter!), nextEntry = Object.freeze({ ...entry, name }), next = validateProjectEnvelope({ ...current, revision: current.revision + 1,
        gameplay: current.gameplay.map(value =>
        value.id === gameDocumentId ? nextEntry : value) }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
        resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), projectCommand: ProjectCommandRecord = Object.freeze({
        id: domainCommand.commandId.value, baseRevision: current.revision, resultRevision: next.revision,
        previousHash, resultHash, payload: Object.freeze({ operation: "rename-game-document", gameDocumentId, name,
            domainCommandDigest: domainCommand.commandDigest }), inverse: Object.freeze({ operation: "rename-game-document",
            gameDocumentId, name: entry.name }), checkpointBarrier: false,
        readIds: Object.freeze([gameDocumentId]), writeIds: Object.freeze([gameDocumentId])
    });
    await commitWorkspaceProjectCommandV2UnchangedReferences(workspace, next, projectCommand, signal);
    return receipt;
}
/** AX-PRJ-220 */
export async function upsertWorkspaceGameDocumentV2(workspace: ProjectWorkspace, domainCommand: ProjectDomainMutationCommand,
receiptId: ProjectStableId, gameDocumentId: string, nameValue: string, documentValue: GameAuthoringDocument,
signal?: AbortSignal): Promise<ProjectDomainMutationReceipt> {
    const state = requireProjectWorkspace(workspace), current = state.project, name = workspaceProjectName(nameValue),
    document = validateGameAuthoringDocument(documentValue), scene = current.scenes.find(entry => entry.id === document.startSceneId);
    if (scene === undefined || domainCommand.domain !== "game" || domainCommand.expectedRevision !== current.revision
        || domainCommand.operation !== "game.document.upsert" || domainCommand.affectedIds.length !== 1
        || domainCommand.affectedIds[0]!.kind !== "game-document" || domainCommand.affectedIds[0]!.value !== gameDocumentId
        || canonicalizeProjectValue(domainCommand.payload, { maximumDepth: 32, maximumNodes: 300000, maximumStringCodeUnits: 1048576,
            maximumOutputBytes: 16777216 }) !== canonicalizeProjectValue(Object.freeze({ gameDocumentId, name, document }),
            { maximumDepth: 32, maximumNodes: 300000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 }))
        throw new Error("Game document command is stale, mismatched, or references a missing start Scene");
    const receipt = await createProjectDomainMutationReceipt(domainCommand, receiptId, current.revision + 1,
        domainCommand.affectedIds, Object.freeze([]), state.sha256Adapter!), existing = current.gameplay.find(entry => entry.id === gameDocumentId),
        nextEntry = Object.freeze({ id: gameDocumentId, name, kind: "axiom.game-document", payload: document }), next
        = validateProjectEnvelope({ ...current, revision: current.revision + 1, gameplay: existing === undefined
            ? [...current.gameplay, nextEntry] : current.gameplay.map(entry => entry.id === gameDocumentId ? nextEntry : entry) }), plan
        = await createProjectV1MigrationPlan(next, state.sha256Adapter!), gameDocuments = plan.documents.filter(item => item.id.kind === "game-document"),
        sceneDocuments = new Map(plan.documents.filter(item => item.id.kind === "scene").map(item => [item.id.value, item.id])), edges
        = Object.freeze(gameDocuments.map(item => Object.freeze({ source: item.id,
            target: sceneDocuments.get((item.payload as { startSceneId?: string }).startSceneId ?? "")!, fieldPath: "/startSceneId" }))),
        entryId = state.v2Context?.buildSettings.entryGameId ?? current.gameplay[0]?.id ?? gameDocumentId,
        entry = next.gameplay.find(item => item.id === entryId)!;
    if (edges.some(edge => edge.target === undefined) || entry === undefined)
        throw new Error("Game document start Scene topology is invalid");
    const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
        resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), projectCommand: ProjectCommandRecord = Object.freeze({
            id: domainCommand.commandId.value, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: Object.freeze({ operation: "upsert-game-document", gameDocumentId, domainCommandDigest: domainCommand.commandDigest }),
            inverse: existing === undefined ? Object.freeze({ operation: "delete-game-document", gameDocumentId })
                : Object.freeze({ operation: "restore-game-document", entry: existing }), checkpointBarrier: false,
            readIds: Object.freeze([document.startSceneId]), writeIds: Object.freeze([gameDocumentId]) });
    await commitWorkspaceProjectCommandV2(workspace, next, projectCommand, Object.freeze(plan.documents.map(item => item.id)), edges,
        Object.freeze({ ...(state.v2Context?.buildSettings ?? { target: "web" as const, capabilityLock: Object.freeze([]),
            quality: "balanced" as const, offline: true }), entryGameId: entryId,
            startSceneId: (entry.payload as { startSceneId: string }).startSceneId }), signal);
    return receipt;
}
/** AX-PRJ-053 */
export async function commitWorkspaceWorldScene(workspace:
ProjectWorkspace, sceneEntryId: string, scenePayload: unknown, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(sceneEntryId) || !uuidV7.test(commandId) || sceneEntryId === commandId)
        throw new RangeError("workspace World scene identity is invalid");
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        if (current.revision === Number.MAX_SAFE_INTEGER)
            throw new RangeError("workspace World scene revision is exhausted");
        const existing = current.scenes.find(entry => entry.id === sceneEntryId);
        if (existing === undefined)
            throw new RangeError("workspace World scene is missing");
        const entry = Object.freeze({ id: existing.id, name: existing.name, kind: "axiom.scene-document", payload: scenePayload });
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1,
            scenes: current.scenes.map(value => value.id === sceneEntryId ? entry : value) });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current),
        state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!),
        command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-world-scene", entry }, inverse: { operation: "restore-world-scene", entry: existing },
            checkpointBarrier: false, readIds: [sceneEntryId], writeIds: [sceneEntryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-066 */
export function copyWorkspaceWorldScene(workspace: ProjectWorkspace, sceneEntryId?: string): Readonly<{
    id: string;
    name: string;
    payload: unknown;
}> {
    const state = requireProjectWorkspace(workspace);
    if (sceneEntryId !== undefined && !uuidV7.test(sceneEntryId))
        throw new RangeError("workspace World scene identity is invalid");
    const matches = state.project.scenes.filter(entry => (sceneEntryId === undefined || entry.id === sceneEntryId)
        && entry.kind === "axiom.scene-document");
    if (matches.length !== 1)
        throw new RangeError("workspace World scene is missing or ambiguous");
    const entry = matches[0]!, bytes = new TextEncoder().encode(JSON.stringify(entry.payload));
    const payload
    = decodeCanonicalProjectValue(bytes, { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 });
    return Object.freeze({ id: entry.id, name: entry.name, payload });
}
/** AX-PRJ-068 */
export async function commitWorkspaceMultiSceneEdit(workspace:
ProjectWorkspace, request: MultiSceneProjectRequest, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(commandId))
        throw new RangeError("workspace multi-scene command identity is invalid");
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const next = composeMultiSceneProjectCandidate(current, request);
        if ([...current.scenes, ...next.scenes].some(scene => scene.id === commandId))
            throw new RangeError("workspace multi-scene command identity collides");
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const ids = [...new Set([...current.scenes, ...next.scenes].map(scene => scene.id))].sort();
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: "replace-scene-catalog", scenes: next.scenes, extensions: next.extensions },
            inverse: { operation: "restore-scene-catalog", scenes: current.scenes, extensions: current.extensions }, checkpointBarrier: false,
            readIds: ids, writeIds: ids };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-043 */
export async function commitWorkspaceProjectAssetImport(workspace: ProjectWorkspace, catalogRecord: AssetCatalogRecord,
sourceBytes: Uint8Array, mime: string, projectAssetId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session, candidate = createProjectBlobStore(262144, 1073741824);
    let edit: ProjectAssetImportEdit | null = null;
    try {
        const digest = await publishProjectBlob(candidate, candidate.generation, sourceBytes, mime, state.sha256Adapter!);
        const blobRecord = Object.freeze({ sha256: digest, byteLength: sourceBytes.byteLength, mime });
        edit = await createProjectAssetImportEdit(current, catalogRecord, blobRecord, projectAssetId, commandId, state.sha256Adapter!);
        const next = applyProjectAssetImportEdit(edit, "forward");
        for (const descriptor of next.blobs) {
            if (descriptor.sha256 === digest)
                continue;
            const bytes = copyProjectBlob(state.blobs, descriptor.sha256);
            await publishProjectBlob(candidate, candidate.generation, bytes, descriptor.mime, state.sha256Adapter!);
        }
        if (session !== null)
            await stageProjectSessionBlob(session, blobRecord, copyProjectBlob(candidate, digest), signal);
        const receipt = await commitWorkspaceCommandState(state, current, session, next, readProjectAssetImportCommand(edit), signal);
        if (state.closed || state.project.revision !== next.revision)
            throw new Error("project workspace changed during asset publication");
        const prior = state.blobs;
        state.blobs = candidate;
        destroyProjectBlobStore(prior);
        return receipt;
    }
    catch (error) {
        destroyProjectBlobStore(candidate);
        throw error;
    }
    finally {
        if (edit !== null)
            destroyProjectAssetImportEdit(edit);
        state.busy = false;
    }
}
/** AX-PRJ-044 */
export function copyWorkspaceProjectBlob(workspace: ProjectWorkspace, sha256: string): Uint8Array {
    return copyProjectBlob(requireProjectWorkspace(workspace).blobs, sha256);
}
/** AX-PRJ-047 */
export function resolveWorkspaceProjectAssetId(workspace: ProjectWorkspace, sourceKey: string): string | null {
    const state = requireProjectWorkspace(workspace);
    if (typeof sourceKey !== "string" || !/^[0-9a-f]{32}$/u.test(sourceKey))
        throw new RangeError("workspace asset source key is invalid");
    let result: string | null = null;
    for (const asset of state.project.assets) {
        const payload = asset.payload;
        if (typeof payload !== "object" || payload === null || Array.isArray(payload)
            || (payload as Record<string, unknown>)["sourceKey"] !== sourceKey)
            continue;
        if (result !== null)
            throw new Error("workspace asset source key is ambiguous");
        result = asset.id;
    }
    return result;
}
/** AX-PRJ-048 */
export function generateWorkspaceProjectId(workspace: ProjectWorkspace, nowMs: number): string {
    const state = requireProjectWorkspace(workspace);
    return generateProjectUuidV7(state.idGenerator!, nowMs, state.entropy!);
}
/** AX-PRJ-049 */
export async function commitWorkspaceGameData(workspace:
ProjectWorkspace, gameDataBytes: Uint8Array, dataEntryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace), bytes = validateWorkspaceGameDataBytes(gameDataBytes);
    if (!uuidV7.test(dataEntryId) || !uuidV7.test(commandId) || dataEntryId === commandId)
        throw new RangeError("workspace game-data identity is invalid");
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session, candidate = createProjectBlobStore(262144, 1073741824);
    try {
        if (current.revision === Number.MAX_SAFE_INTEGER)
            throw new RangeError("workspace game-data revision is exhausted");
        const existing = workspaceGameDataEntry(current);
        if (existing !== null && existing.id !== dataEntryId)
            throw new RangeError("workspace game-data identity changed");
        for (const section of [current.worlds, current.assets, current.scenes, current.gameplay, current.data])
            for (const entry of section)
                if (entry.id === dataEntryId && entry !== existing)
                    throw new RangeError("workspace game-data identity collides");
        const digest = await publishProjectBlob(candidate,
        candidate.generation, bytes, GAME_DATA_MIME, state.sha256Adapter!), descriptor = Object.freeze({ sha256: digest, byteLength: bytes
                .byteLength, mime: GAME_DATA_MIME }), payload = Object.freeze({ format: "AXDAT1", blobSha256: digest, mime: GAME_DATA_MIME }), entry = Object
            .freeze({ id: dataEntryId, name: "Game Data", kind: "axiom.game-data", payload }), data = existing === null ? [...current.data, entry] : current
            .data.map(value => value.id === dataEntryId ? entry : value), blobs = new Map(current.blobs.map(value => [value.sha256, value] as const));
        blobs.set(digest, descriptor);
        if (existing !== null && typeof existing.payload === "object" && existing.payload !== null && !Array.isArray(existing.payload)) {
            const oldDigest = (existing.payload as Record<string, unknown>)["blobSha256"];
            if (typeof oldDigest === "string" && oldDigest !== digest && !projectReferencesBlob(current, oldDigest, existing.id))
                blobs.delete(oldDigest);
        }
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data,
            blobs: [...blobs.values()].sort((left, right) => left.sha256 < right.sha256 ? -1 : 1) });
        for (const blob of next.blobs)
            if (blob.sha256 !== digest)
                await publishProjectBlob(candidate, candidate.generation, copyProjectBlob(state.blobs, blob.sha256), blob.mime, state.sha256Adapter!);
        if (session !== null)
            await stageProjectSessionBlob(session, descriptor, copyProjectBlob(candidate, digest), signal);
        const previousHash
        = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next),
        state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: existing === null ? "add-game-data" : "replace-game-data", entry, blob: descriptor },
            inverse: existing === null ? { operation: "remove-game-data", dataEntryId }
                : { operation: "restore-game-data", entry: existing, blobs: current.blobs }, checkpointBarrier: false,
            readIds: existing === null ? [] : [dataEntryId], writeIds: [dataEntryId] };
        const receipt = await commitWorkspaceCommandState(state, current, session, next, command, signal);
        if (state.closed || state.project.revision !== next.revision)
            throw new Error("workspace changed during game-data publication");
        const prior = state.blobs;
        state.blobs = candidate;
        destroyProjectBlobStore(prior);
        return receipt;
    }
    catch (error) {
        destroyProjectBlobStore(candidate);
        throw error;
    }
    finally {
        state.busy = false;
    }
}
export interface WorkspaceGameDataCopy {
    readonly entryId: string;
    readonly bytes: Uint8Array;
}
/** AX-PRJ-050 */
export function copyWorkspaceGameData(workspace: ProjectWorkspace): WorkspaceGameDataCopy | null {
    const state = requireProjectWorkspace(workspace), entry = workspaceGameDataEntry(state.project);
    if (entry === null)
        return null;
    if (typeof entry.payload !== "object" || entry.payload === null || Array.isArray(entry.payload)
        || JSON.stringify(Object.keys(entry.payload).sort()) !== '["blobSha256","format","mime"]')
        throw new TypeError("workspace game-data payload is invalid");
    const payload = entry.payload as Record<string, unknown>, digest = payload["blobSha256"];
    if (payload["format"] !== "AXDAT1" || payload["mime"] !== GAME_DATA_MIME || typeof digest !== "string")
        throw new TypeError("workspace game-data payload is invalid");
    const descriptor = state.project.blobs.find(value => value.sha256 === digest);
    if (descriptor === undefined || descriptor.mime !== GAME_DATA_MIME || descriptor.byteLength < 1 || descriptor.byteLength > 67108864)
        throw new Error("workspace game-data manifest is inconsistent");
    const bytes = copyProjectBlob(state.blobs, digest);
    if (bytes.byteLength !== descriptor.byteLength)
        throw new Error("workspace game-data blob length is inconsistent");
    validateWorkspaceGameDataBytes(bytes);
    return Object.freeze({ entryId: entry.id, bytes });
}
/** AX-PRJ-051 */
export async function commitWorkspaceTriggerState(workspace: ProjectWorkspace,
triggerStateBytes: Uint8Array, gameplayEntryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace), payload = validateWorkspaceTriggerStateBytes(triggerStateBytes);
    if (!uuidV7.test(gameplayEntryId) || !uuidV7.test(commandId) || gameplayEntryId === commandId)
        throw new RangeError("workspace trigger-state identity is invalid");
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        if (current.revision === Number.MAX_SAFE_INTEGER)
            throw new RangeError("workspace trigger-state revision is exhausted");
        const existing = workspaceTriggerStateEntry(current);
        if (existing !== null && existing.id !== gameplayEntryId)
            throw new RangeError("workspace trigger-state identity changed");
        for (const section of [current.worlds, current.assets, current.scenes, current.gameplay, current.data])
            for (const entry of section)
                if (entry.id === gameplayEntryId && entry !== existing)
                    throw new RangeError("workspace trigger-state identity collides");
        const entry = Object.freeze({ id:
        gameplayEntryId, name: "Trigger State", kind: "axiom.trigger-state", payload }), gameplay = existing === null ? [...current.gameplay, entry]
            : current.gameplay.map(value =>
            value.id === gameplayEntryId ? entry : value), next = validateProjectEnvelope({ ...current, revision: current.revision + 1, gameplay });
        const previousHash
        = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next),
        state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: existing === null ? "add-trigger-state" : "replace-trigger-state", entry },
            inverse: existing === null ? { operation: "remove-trigger-state", gameplayEntryId }
                : { operation: "restore-trigger-state", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [gameplayEntryId], writeIds: [gameplayEntryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
export interface WorkspaceTriggerStateCopy {
    readonly entryId: string;
    readonly bytes: Uint8Array;
}
/** AX-PRJ-052 */
export function copyWorkspaceTriggerState(workspace: ProjectWorkspace): WorkspaceTriggerStateCopy | null {
    const state = requireProjectWorkspace(workspace), entry = workspaceTriggerStateEntry(state.project);
    if (entry === null)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry.payload, {
        maximumDepth: 32, maximumNodes: 3000000,
        maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432,
    }));
    validateWorkspaceTriggerStateBytes(bytes);
    return Object.freeze({ entryId: entry.id, bytes });
}
/** AX-PRJ-058 */
export async function commitWorkspaceAuthoredAuthorities(workspace:
ProjectWorkspace, dataSnapshot: DataAuthoringSnapshot, eventNodes: readonly AuthoredEventNode[],
dataEntryId: string, eventEntryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (![dataEntryId, eventEntryId, commandId].every(value => uuidV7.test(value)) || new Set([dataEntryId, eventEntryId, commandId]).size !== 3)
        throw new RangeError("workspace authored authority identities are invalid");
    const dataPayload = decodeAuthoredDataSection(encodeAuthoredDataSection(dataSnapshot));
    const eventPayload = decodeAuthoredEventSection(encodeAuthoredEventSection(eventNodes));
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const oldData = current.data.find(entry => entry.kind === "axiom.authored-data") ?? null;
        const oldEvent = current.gameplay.find(entry => entry.kind === "axiom.authored-events") ?? null;
        if (oldData !== null && oldData.id !== dataEntryId || oldEvent !== null && oldEvent.id !== eventEntryId)
            throw new RangeError("workspace authored authority identity changed");
        const dataEntry = Object.freeze({ id: dataEntryId, name: "Authored Data", kind: "axiom.authored-data", payload: dataPayload });
        const eventEntry = Object.freeze({ id: eventEntryId, name: "Authored Events", kind: "axiom.authored-events", payload: eventPayload });
        const data = oldData === null ? [...current.data, dataEntry] : current.data.map(value => value.id === oldData.id ? dataEntry : value);
        const gameplay = oldEvent === null ? [...current.gameplay, eventEntry]
            : current.gameplay.map(value => value.id === oldEvent.id ? eventEntry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data, gameplay });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-authored-authorities", dataEntry, eventEntry }, inverse: { operation: "restore-authored-authorities",
                dataEntry: oldData, eventEntry: oldEvent }, checkpointBarrier: false,
            readIds: [oldData?.id, oldEvent?.id].filter((value): value is string => value !== undefined), writeIds: [dataEntryId, eventEntryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-059 */
export function copyWorkspaceAuthoredAuthorities(workspace: ProjectWorkspace): Readonly<{
    dataEntryId: string;
    eventEntryId: string;
    data: DataAuthoringSnapshot;
    events: readonly AuthoredEventNode[];
}> | null {
    const project = requireProjectWorkspace(workspace).project, data
    = project.data.find(entry => entry.kind === "axiom.authored-data"), events = project.gameplay.find(entry => entry.kind === "axiom.authored-events");
    if (data === undefined && events === undefined)
        return null;
    if (data === undefined || events === undefined)
        throw new Error("workspace authored authority pair is incomplete");
    return Object.freeze({ dataEntryId: data.id, eventEntryId: events.id,
        data: decodeAuthoredDataSection(encodeAuthoredDataSection(data.payload as DataAuthoringSnapshot)),
        events: decodeAuthoredEventSection(encodeAuthoredEventSection(events.payload as readonly AuthoredEventNode[])) });
}
/** AX-PRJ-099 */
export async function commitWorkspaceEventNodeRuntime(workspace: ProjectWorkspace,
records: readonly EventNodeRuntimeRecord[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace Event runtime identity is invalid");
    const payload = decodeEventNodeRuntimeSection(encodeEventNodeRuntimeSection(records));
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.gameplay.find(value => value.kind === "axiom.event-node-runtime") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace Event runtime identity changed");
        const entry = Object.freeze({ id: entryId, name: "Event Runtime Authority", kind: "axiom.event-node-runtime", payload });
        const gameplay = existing === null ? [...current.gameplay, entry]
            : current.gameplay.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, gameplay });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-event-node-runtime", entry }, inverse: { operation: "restore-event-node-runtime", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-100 */
export function copyWorkspaceEventNodeRuntime(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    records: readonly EventNodeRuntimeRecord[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.gameplay.find(value => value.kind === "axiom.event-node-runtime");
    if (entry === undefined)
        return null;
    return Object.freeze({ entryId: entry.id,
        records: decodeEventNodeRuntimeSection(encodeEventNodeRuntimeSection(entry.payload as readonly EventNodeRuntimeRecord[])) });
}
/** AX-PRJ-062 */
export async function commitWorkspaceAuthoredNarrative(workspace: ProjectWorkspace,
narrative: AuthoredNarrativeSection, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace Narrative identity is invalid");
    const payload = decodeAuthoredNarrativeSection(encodeAuthoredNarrativeSection(narrative));
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.gameplay.find(value => value.kind === "axiom.authored-narrative") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace Narrative identity changed");
        const entry = Object.freeze({ id: entryId, name: "Authored Narrative", kind: "axiom.authored-narrative", payload });
        const gameplay = existing === null ? [...current.gameplay, entry]
            : current.gameplay.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, gameplay });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-authored-narrative", entry }, inverse: { operation: "restore-authored-narrative", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-063 */
export function copyWorkspaceAuthoredNarrative(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    narrative: AuthoredNarrativeSection;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.gameplay.find(value => value.kind === "axiom.authored-narrative");
    if (entry === undefined)
        return null;
    return Object.freeze({ entryId: entry.id,
        narrative: decodeAuthoredNarrativeSection(encodeAuthoredNarrativeSection(entry.payload as AuthoredNarrativeSection)) });
}
/** AX-PRJ-101 */
export async function commitWorkspaceNarrativeDetails(workspace: ProjectWorkspace, records: readonly NarrativeDetailRecord[],
nodeIds: readonly string[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace Narrative detail identity is invalid");
    const payload = compileNarrativeDetails(records, nodeIds);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.gameplay.find(value => value.kind === "axiom.narrative-details") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace Narrative detail identity changed");
        const entry = Object.freeze({ id: entryId, name: "Narrative Details", kind: "axiom.narrative-details", payload });
        const gameplay = existing === null ? [...current.gameplay, entry] : current.gameplay.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current,
            revision:
            current.revision + 1, gameplay }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId,
            baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-narrative-details", entry }, inverse: { operation: "restore-narrative-details", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-102 */
export function copyWorkspaceNarrativeDetails(workspace: ProjectWorkspace, nodeIds: readonly string[]): Readonly<{
    entryId: string;
    records: readonly NarrativeDetailRecord[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.gameplay
        .find(value => value.kind === "axiom.narrative-details");
    if (entry === undefined)
        return null;
    return Object.freeze({ entryId: entry.id, records: compileNarrativeDetails(entry.payload as readonly NarrativeDetailRecord[], nodeIds) });
}
/** AX-PRJ-103 */
export async function commitWorkspaceAnimationAsset(workspace: ProjectWorkspace,
asset: AnimationAssetDefinition, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace Animation Asset identity is invalid");
    const payload = decodeAnimationAssetArtifact(encodeAnimationAssetArtifact(asset));
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.animation-asset") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace Animation Asset identity changed");
        const entry = Object.freeze({ id: entryId, name: "Animation Asset", kind: "axiom.animation-asset", payload });
        const assets = existing === null ? [...current.assets, entry] : current.assets.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current,
            revision:
            current.revision + 1, assets }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId,
            baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-animation-asset", entry }, inverse: { operation: "restore-animation-asset", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-104 */
export function copyWorkspaceAnimationAsset(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    asset: AnimationAssetDefinition;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.assets.find(value => value.kind === "axiom.animation-asset");
    if (entry === undefined)
        return null;
    return Object.freeze({ entryId: entry.id, asset: decodeAnimationAssetArtifact(encodeAnimationAssetArtifact(entry.payload as AnimationAssetDefinition)) });
}
/** AX-PRJ-105 */
export async function commitWorkspaceAuthoredMediaAssets(workspace: ProjectWorkspace,
assets: readonly AuthoredMediaAsset[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace media identity is invalid");
    const payload = decodeAuthoredMediaAssets(encodeAuthoredMediaAssets(assets));
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.authored-media") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace media identity changed");
        const entry = Object
            .freeze({ id: entryId, name: "Authored Media Assets", kind: "axiom.authored-media", payload }), nextAssets = existing === null ? [...current
                .assets,
            entry] :
            current.assets.map(value => value.id === existing.id ? entry : value), next = validateProjectEnvelope({ ...current, revision:
            current.revision + 1, assets: nextAssets }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId,
            baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-authored-media", entry }, inverse: { operation: "restore-authored-media", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-106 */
export function copyWorkspaceAuthoredMediaAssets(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    assets: readonly AuthoredMediaAsset[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.assets
        .find(value => value.kind === "axiom.authored-media");
    if (entry === undefined)
        return null;
    return Object.freeze({ entryId: entry.id, assets: decodeAuthoredMediaAssets(encodeAuthoredMediaAssets(entry.payload as readonly AuthoredMediaAsset[])) });
}
/** AX-PRJ-107 */
export async function commitWorkspaceAssetDerivedCache(workspace:
ProjectWorkspace, bytes: Uint8Array, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace derived cache identity is invalid");
    const verified = decodeAssetDerivedCache(bytes, 268435456);
    destroyAssetDerivedCache(verified);
    const payload = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.asset-derived-cache") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace derived cache identity changed");
        const entry = Object
            .freeze({ id: entryId, name: "Asset Derived Cache", kind: "axiom.asset-derived-cache", payload }), assets = existing === null ? [...current
                .assets, entry] : current.assets.map(value => value.id === existing.id ? entry : value), next = validateProjectEnvelope({ ...current,
            revision:
            current.revision + 1, assets }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId,
            baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-asset-derived-cache", entry }, inverse: { operation: "restore-asset-derived-cache", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-108 */
export function copyWorkspaceAssetDerivedCache(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    bytes: Uint8Array;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.assets.find(value => value.kind === "axiom.asset-derived-cache");
    if (entry === undefined)
        return null;
    if (typeof entry.payload !== "string")
        throw new TypeError("workspace derived cache payload is invalid");
    const bytes = new TextEncoder().encode(entry.payload), verified = decodeAssetDerivedCache(bytes, 268435456);
    destroyAssetDerivedCache(verified);
    return Object.freeze({ entryId: entry.id, bytes });
}
/** AX-PRJ-109 */
export async function commitWorkspaceAssetOperations(workspace:
ProjectWorkspace, bytes: Uint8Array, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 16777216
        || !uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace Asset operations input is invalid");
    const payload = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    JSON.parse(payload);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.asset-operations") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace Asset operations identity changed");
        const entry
        = Object.freeze({ id: entryId, name: "Asset Operations", kind: "axiom.asset-operations", payload }), assets = existing === null ? [...current
                .assets, entry] : current.assets.map(value => value.id === existing.id ? entry : value), next = validateProjectEnvelope({ ...current,
            revision:
            current.revision + 1, assets }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId,
            baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-asset-operations", entry }, inverse: { operation: "restore-asset-operations", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-110 */
export function copyWorkspaceAssetOperations(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    bytes: Uint8Array;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.assets.find(value => value.kind === "axiom.asset-operations");
    if (entry === undefined)
        return null;
    if (typeof entry.payload !== "string")
        throw new TypeError("workspace Asset operations payload is invalid");
    return Object.freeze({ entryId: entry.id, bytes: new TextEncoder().encode(entry.payload) });
}
export interface WorkspaceAssetPackageImportEntry {
    readonly record: AssetCatalogRecord;
    readonly sourceBytes: Uint8Array;
    readonly mime: string;
    readonly projectAssetId: string;
}
export interface WorkspaceAssetPackageImportRequest {
    readonly expectedProjectRevision: number;
    readonly entries: readonly WorkspaceAssetPackageImportEntry[];
    readonly receipt: AssetPackageImportReceipt;
    readonly receiptEntryId: string;
    readonly commandId: string;
    readonly rollbackCommandId: string;
    readonly commitToken: string;
}
export interface PreparedWorkspaceAssetPackageImport {
    readonly name: "catalog";
    readonly commit: () => Promise<string>;
    readonly rollback: (token: string) => Promise<void>;
    readonly abort: () => void;
}
type WorkspaceAssetEntry = ProjectEnvelopeV1["assets"][number];
interface WorkspacePackageCandidate {
    phase: "prepared" | "committing" | "committed" | "rolled-back" | "aborted";
    readonly state: WorkspaceState;
    readonly before: ProjectEnvelopeV1;
    readonly after: ProjectEnvelopeV1;
    candidateBlobs: ProjectBlobStore | null;
    readonly command: ProjectCommandRecord;
    readonly rollbackCommandId: string;
    readonly commitToken: string;
    readonly newBlobs: readonly ProjectBlobDescriptor[];
}
const workspacePackageCandidates = new WeakMap<PreparedWorkspaceAssetPackageImport, WorkspacePackageCandidate>();
function workspaceAssetKind(record: AssetCatalogRecord): string {
    return record.kind === "model" ? "model.gltf" : record.kind === "image" ? "texture.axiom"
        : record.kind === "animation" ? "animation.axiom" : record.kind === "material" ? "material.axiom"
            : record.kind === "audio" ? "audio.axiom" : "scene.axiom";
}
function ownWorkspacePackageRecord(record: AssetCatalogRecord): AssetCatalogRecord {
    if (!Object.isFrozen(record) || !assetIdPattern.test(record.assetId) || !hashPattern.test(record.sourceHash)
        || !hashPattern.test(record.recipeHash) || !hashPattern.test(record.artifactKey)
        || !Array.isArray(record.dependencyIds) || !Object.isFrozen(record.dependencyIds)
        || record.dependencyIds.some(value => !assetIdPattern.test(value)))
        throw new RangeError("workspace package catalog record is invalid");
    return Object.freeze({ assetId: record.assetId, displayName: record.displayName, kind: record.kind,
        sourceHash: record.sourceHash, recipeHash: record.recipeHash, artifactKey: record.artifactKey,
        dependencyIds: Object.freeze([...record.dependencyIds]) });
}
function ownStoredPackageReceipt(value: AssetPackageImportReceipt): AssetPackageImportReceipt {
    if (typeof value !== "object" || value === null || !Array.isArray(value.records))
        throw new RangeError("stored Asset package receipt is invalid");
    return Object.freeze({ format: value.format, receiptId: value.receiptId,
        packagePlanId: value.packagePlanId, packageHash: value.packageHash,
        rightsEvidenceHash: value.rightsEvidenceHash,
        destinationGenerationBefore: value.destinationGenerationBefore,
        destinationGenerationAfter: value.destinationGenerationAfter,
        sourceCommitToken: value.sourceCommitToken, catalogCommitToken: value.catalogCommitToken,
        records: Object.freeze(value.records.map(record => Object.freeze({
            packageAssetId: record.packageAssetId, destinationAssetId: record.destinationAssetId,
            action: record.action
        }))) });
}
function requireWorkspacePackageCandidate(participant: PreparedWorkspaceAssetPackageImport): WorkspacePackageCandidate {
    const value = workspacePackageCandidates.get(participant);
    if (value === undefined || !Object.isFrozen(participant))
        throw new TypeError("prepared workspace package import is foreign");
    return value;
}
/** AX-PRJ-135 */
export async function prepareWorkspaceAssetPackageImport(workspace:
ProjectWorkspace, request: WorkspaceAssetPackageImportRequest): Promise<PreparedWorkspaceAssetPackageImport> {
    const state = requireProjectWorkspace(workspace);
    if (request === null || typeof request !== "object" || !Object.isFrozen(request)
        || Object.keys(request).join(",") !== "expectedProjectRevision,entries,receipt,receiptEntryId,commandId,rollbackCommandId,commitToken"
        || request.expectedProjectRevision !== state.project.revision || !Array.isArray(request.entries)
        || !Object.isFrozen(request.entries) || request.entries.length > 4096
        || !uuidV7.test(request.receiptEntryId) || !uuidV7.test(request.commandId)
        || !uuidV7.test(request.rollbackCommandId)
        || new Set([request.receiptEntryId, request.commandId, request.rollbackCommandId]).size !== 3
        || !/^[A-Za-z0-9._:-]{1,128}$/u.test(request.commitToken))
        throw new RangeError("workspace Asset package import request is invalid");
    const receipt = await decodeAssetPackageImportReceipt(encodeAssetPackageImportReceipt(request.receipt), state.sha256Adapter!);
    beginWorkspaceOperation(state);
    const before = state.project, session = state.session, candidate = createProjectBlobStore(262144, 1073741824);
    try {
        for (const descriptor of before.blobs)
            await publishProjectBlob(candidate, candidate.generation, copyProjectBlob(state.blobs, descriptor.sha256), descriptor.mime, state.sha256Adapter!);
        const durableIds = new Set<string>();
        for (const section of [before.worlds, before.assets, before.scenes, before.gameplay, before.data])
            for (const item of section)
                durableIds.add(item.id);
        const sourceKeys = new Set(before.assets.flatMap(value => typeof value.payload === "object" && value.payload !== null
            && !Array.isArray(value.payload) && typeof (value.payload as Record<string, unknown>)["sourceKey"] === "string"
            ? [(value.payload as Record<string, unknown>)["sourceKey"] as string] : []));
        const packageIds = new Set(request.entries.map(value => value.record.assetId));
        const entries: WorkspaceAssetEntry[] = [];
        const newBlobs: ProjectBlobDescriptor[] = [];
        for (const value of request.entries) {
            if (!Object.isFrozen(value) || Object.keys(value).join(",") !== "record,sourceBytes,mime,projectAssetId"
                || !(value.sourceBytes instanceof Uint8Array) || value.sourceBytes.byteLength < 1
                || value.sourceBytes.byteLength > 268435456 || !uuidV7.test(value.projectAssetId)
                || durableIds.has(value.projectAssetId) || typeof value.mime !== "string"
                || !/^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}$/u.test(value.mime))
                throw new RangeError("workspace Asset package entry is invalid");
            const record = ownWorkspacePackageRecord(value.record);
            if (sourceKeys.has(record.assetId) || record.dependencyIds.some(id => !sourceKeys.has(id) && !packageIds.has(id)))
                throw new RangeError("workspace Asset package identity or dependency is unavailable");
            const digest = await publishProjectBlob(candidate, candidate.generation, value.sourceBytes.slice(), value.mime, state.sha256Adapter!);
            if (digest !== record.sourceHash)
                throw new RangeError("workspace Asset package source hash differs from catalog record");
            durableIds.add(value.projectAssetId);
            sourceKeys.add(record.assetId);
            newBlobs.push(Object.freeze({ sha256: digest, byteLength: value.sourceBytes.byteLength, mime: value.mime }));
            entries.push(Object.freeze({ id: value.projectAssetId, name: record.displayName, kind: workspaceAssetKind(record),
                payload: Object.freeze({ sourceKey: record.assetId, sourceHash: record.sourceHash,
                    recipeHash: record.recipeHash, artifactKey: record.artifactKey, blobSha256: digest, mime: value.mime,
                    dependencyIds: record.dependencyIds }) }));
        }
        const existingReceipts = before.assets.filter(value => value.kind === "axiom.asset-package-import-receipts");
        if (existingReceipts.length > 1 || existingReceipts.length === 1 && existingReceipts[0]!.id !== request.receiptEntryId
            || existingReceipts.length === 0 && durableIds.has(request.receiptEntryId))
            throw new RangeError("workspace Asset package receipt identity is ambiguous");
        let priorReceipts: readonly AssetPackageImportReceipt[] = Object.freeze([]);
        if (existingReceipts.length === 1) {
            const payload = existingReceipts[0]!.payload as Record<string, unknown>;
            if (typeof payload !== "object" || payload === null || payload["format"] !== "AXASSETPACKAGEIMPORTRECEIPTS1"
                || !Array.isArray(payload["records"]) || payload["records"].length > 4095)
                throw new RangeError("workspace Asset package receipt collection is invalid");
            priorReceipts = Object.freeze(await Promise.all((payload["records"] as AssetPackageImportReceipt[])
                .map(value => decodeAssetPackageImportReceipt(encodeAssetPackageImportReceipt(ownStoredPackageReceipt(value)), state.sha256Adapter!))));
        }
        if (priorReceipts.some(value => value.receiptId === receipt.receiptId))
            throw new RangeError("workspace Asset package receipt is duplicated");
        const receiptEntry = Object.freeze({ id: request.receiptEntryId, name: "Asset Package Import Receipts",
            kind: "axiom.asset-package-import-receipts", payload: Object.freeze({ format: "AXASSETPACKAGEIMPORTRECEIPTS1",
                records: Object.freeze([...priorReceipts, receipt].sort((a, b) => a.receiptId.localeCompare(b.receiptId))) }) });
        const assets = existingReceipts.length === 0 ? [...before.assets, ...entries, receiptEntry]
            : [...before.assets.filter(value => value.id !== request.receiptEntryId), ...entries, receiptEntry];
        const after = validateProjectEnvelope({ ...before, revision: before.revision + 1, assets,
            blobs: [...new Map([...before.blobs, ...newBlobs].map(value => [value.sha256, value] as const)).values()]
                .sort((a, b) => a.sha256.localeCompare(b.sha256)) });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(before), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(after), state.sha256Adapter!);
        const command = Object.freeze({ id: request.commandId, baseRevision: before.revision, resultRevision: after.revision,
            previousHash, resultHash, payload: Object.freeze({ operation: "import-asset-package", assets: entries,
                receipt: receiptEntry }), inverse: Object.freeze({ operation: "restore-before-asset-package-import",
                assets: before.assets, blobs: before.blobs }), checkpointBarrier: false,
            readIds: Object.freeze(existingReceipts.map(value => value.id)),
            writeIds: Object.freeze([...entries.map(value => value.id), request.receiptEntryId].sort()) }) as ProjectCommandRecord;
        let participant: PreparedWorkspaceAssetPackageImport;
        const commit = async (): Promise<string> => {
            const prepared = requireWorkspacePackageCandidate(participant);
            if (prepared.phase !== "prepared" || prepared.state.project !== prepared.before || prepared.candidateBlobs === null)
                throw new Error("workspace Asset package import is stale or not prepared");
            prepared.phase = "committing";
            try {
                if (session !== null)
                    for (const descriptor of prepared.newBlobs)
                        await stageProjectSessionBlob(session, descriptor, copyProjectBlob(prepared.candidateBlobs, descriptor.sha256));
                await commitWorkspaceCommandState(state, prepared.before, session, prepared.after, prepared.command);
                const prior = state.blobs;
                state.blobs = prepared.candidateBlobs;
                prepared.candidateBlobs = null;
                destroyProjectBlobStore(prior);
                prepared.phase = "committed";
                state.busy = false;
                return prepared.commitToken;
            }
            catch (error) {
                if (prepared.candidateBlobs !== null)
                    destroyProjectBlobStore(prepared.candidateBlobs);
                prepared.candidateBlobs = null;
                prepared.phase = "aborted";
                state.busy = false;
                throw error;
            }
        };
        const rollback = async (token: string): Promise<void> => {
            const prepared = requireWorkspacePackageCandidate(participant);
            if (prepared.phase !== "committed" || token !== prepared.commitToken
                || state.project.revision !== prepared.after.revision)
                throw new Error("workspace Asset package rollback token or state is invalid");
            beginWorkspaceOperation(state);
            const current = state.project, rollbackBlobs = createProjectBlobStore(262144, 1073741824);
            try {
                for (const descriptor of prepared.before.blobs)
                    await publishProjectBlob(rollbackBlobs,
                    rollbackBlobs.generation, copyProjectBlob(state.blobs, descriptor.sha256), descriptor.mime, state.sha256Adapter!);
                const restored = validateProjectEnvelope({ ...prepared.before, revision: current.revision + 1 });
                const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
                const resultHash = await sha256ProjectBytes(encodeProjectFile(restored), state.sha256Adapter!);
                const inverse = Object.freeze({ id: prepared.rollbackCommandId, baseRevision: current.revision,
                    resultRevision: restored.revision, previousHash, resultHash,
                    payload: prepared.command.inverse, inverse: prepared.command.payload, checkpointBarrier: false,
                    readIds: prepared.command.writeIds, writeIds: prepared.command.writeIds }) as ProjectCommandRecord;
                await commitWorkspaceCommandState(state, current, state.session, restored, inverse);
                const prior = state.blobs;
                state.blobs = rollbackBlobs;
                destroyProjectBlobStore(prior);
                prepared.phase = "rolled-back";
            }
            catch (error) {
                destroyProjectBlobStore(rollbackBlobs);
                throw error;
            }
            finally {
                state.busy = false;
            }
        };
        const abort = (): void => {
            const prepared = requireWorkspacePackageCandidate(participant);
            if (prepared.phase === "aborted")
                return;
            if (prepared.phase !== "prepared")
                throw new Error("workspace Asset package import cannot be aborted");
            if (prepared.candidateBlobs !== null)
                destroyProjectBlobStore(prepared.candidateBlobs);
            prepared.candidateBlobs = null;
            prepared.phase = "aborted";
            state.busy = false;
        };
        participant = Object.freeze({ name: "catalog" as const, commit, rollback, abort });
        workspacePackageCandidates.set(participant, { phase: "prepared", state, before, after, candidateBlobs: candidate,
            command, rollbackCommandId: request.rollbackCommandId, commitToken: request.commitToken,
            newBlobs: Object.freeze(newBlobs) });
        return participant;
    }
    catch (error) {
        destroyProjectBlobStore(candidate);
        state.busy = false;
        throw error;
    }
}
/** AX-PRJ-064 */
export async function commitWorkspaceAnimationStateGraph(workspace: ProjectWorkspace,
definition: AnimationStateGraphDefinition, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace animation graph identity is invalid");
    const payload = decodeAnimationStateGraph(encodeAnimationStateGraph(definition));
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.gameplay.find(value => value.kind === "axiom.animation-state-graph") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace animation graph identity changed");
        const entry = Object.freeze({ id: entryId, name: "Animation State Graph", kind: "axiom.animation-state-graph", payload });
        const gameplay = existing === null ? [...current.gameplay, entry] : current.gameplay.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, gameplay });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-animation-state-graph", entry }, inverse: { operation: "restore-animation-state-graph", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-065 */
export function copyWorkspaceAnimationStateGraph(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    definition: AnimationStateGraphDefinition;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.gameplay.find(value => value.kind === "axiom.animation-state-graph");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(JSON.stringify(entry.payload));
    return Object.freeze({ entryId: entry.id, definition: decodeAnimationStateGraph(bytes) });
}
/** AX-PRJ-069 */
export async function commitWorkspaceDerivedValues(workspace: ProjectWorkspace,
definitions: readonly DerivedValueDefinition[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace derived-value identity is invalid");
    const payload = decodeDerivedValueDefinitions(encodeDerivedValueDefinitions(definitions));
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.derived-values") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace derived-value identity changed");
        const entry = Object.freeze({ id: entryId, name: "Derived Values", kind: "axiom.derived-values", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-derived-values", entry }, inverse: { operation: "restore-derived-values", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-070 */
export function copyWorkspaceDerivedValues(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    definitions: readonly DerivedValueDefinition[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.derived-values");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(JSON.stringify(entry.payload));
    return Object.freeze({ entryId: entry.id, definitions: decodeDerivedValueDefinitions(bytes) });
}
/** AX-PRJ-071 */
export async function commitWorkspaceDataTable(workspace:
ProjectWorkspace, table: DataTable, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace data-table identity is invalid");
    const bytes = exportDataTable(table), verified = createDataTableFromBytes(bytes);
    destroyDataTable(verified);
    const payload = decodeCanonicalProjectValue(bytes, { maximumDepth: 32, maximumNodes: 3000000,
        maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.data-table") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace data-table identity changed");
        const entry = Object.freeze({ id: entryId, name: "Data Table", kind: "axiom.data-table", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-data-table", entry }, inverse: { operation: "restore-data-table", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-072 */
export function copyWorkspaceDataTable(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    table: DataTable;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.data-table");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry.payload, {
        maximumDepth: 32, maximumNodes: 3000000,
        maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432,
    }));
    return Object.freeze({ entryId: entry.id, table: createDataTableFromBytes(bytes) });
}
/** AX-PRJ-073 */
export async function commitWorkspaceGenericSchema(workspace: ProjectWorkspace,
definition: GenericSchemaDefinition, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace generic-schema identity is invalid");
    const bytes = encodeGenericSchemaDefinition(definition), payload = decodeCanonicalProjectValue(bytes, {
        maximumDepth: 64, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216
    });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.generic-schema") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace generic-schema identity changed");
        const entry = Object.freeze({ id: entryId, name: "Generic Schema", kind: "axiom.generic-schema", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-generic-schema", entry }, inverse: { operation: "restore-generic-schema", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-074 */
export function copyWorkspaceGenericSchema(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    definition: GenericSchemaDefinition;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.generic-schema");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry.payload, {
        maximumDepth: 64, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216
    }));
    return Object.freeze({ entryId: entry.id, definition: decodeGenericSchemaDefinition(bytes) });
}
/** AX-PRJ-075 */
export async function commitWorkspaceDeclaredScopes(workspace: ProjectWorkspace,
definitions: readonly DeclaredScopeDefinition[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace declared-scope identity is invalid");
    const authority = compileDeclaredScopes(definitions), bytes = encodeDeclaredScopes(authority);
    destroyDeclaredScopes(authority);
    const payload = decodeCanonicalProjectValue(bytes, { maximumDepth: 32, maximumNodes: 1000000,
        maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.declared-scopes") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace declared-scope identity changed");
        const entry = Object.freeze({ id: entryId, name: "Declared Scopes", kind: "axiom.declared-scopes", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-declared-scopes", entry }, inverse: { operation: "restore-declared-scopes", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-076 */
export function copyWorkspaceDeclaredScopes(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    definitions: readonly DeclaredScopeDefinition[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.declared-scopes");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry.payload, {
        maximumDepth: 32, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216
    }));
    const authority = decodeDeclaredScopes(bytes);
    try {
        return Object.freeze({ entryId: entry.id, definitions: copyDeclaredScopes(authority) });
    }
    finally {
        destroyDeclaredScopes(authority);
    }
}
/** AX-PRJ-079 */
export async function commitWorkspaceEnvironmentProfile(workspace: ProjectWorkspace,
definition: EnvironmentProfileDefinition, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace environment profile identity is invalid");
    const bytes = encodeEnvironmentProfileDefinition(definition),
    payload = decodeCanonicalProjectValue(bytes, { maximumDepth: 16, maximumNodes: 256, maximumStringCodeUnits: 4096, maximumOutputBytes: 65536 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.worlds.find(value => value.kind === "axiom.environment-profile") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace environment profile identity changed");
        const entry = Object.freeze({ id: entryId, name: "Environment Profile", kind: "axiom.environment-profile", payload });
        const worlds = existing === null ? [...current.worlds, entry] : current.worlds.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, worlds });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: "replace-environment-profile", entry },
            inverse: { operation: "restore-environment-profile", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-080 */
export function copyWorkspaceEnvironmentProfile(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    definition: EnvironmentProfileDefinition;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.worlds.find(value => value.kind === "axiom.environment-profile");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder()
        .encode(canonicalizeProjectValue(entry.payload, { maximumDepth: 16, maximumNodes: 256, maximumStringCodeUnits: 4096, maximumOutputBytes: 65536 }));
    return Object.freeze({ entryId: entry.id, definition: decodeEnvironmentProfileDefinition(bytes) });
}
/** AX-PRJ-081 */
export async function commitWorkspaceLocalizationCatalog(workspace: ProjectWorkspace,
definition: LocalizationCatalogDefinition, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace localization identity is invalid");
    const catalog = compileLocalizationCatalog(definition), bytes = encodeLocalizationCatalog(catalog);
    destroyLocalizationCatalog(catalog);
    const payload = decodeCanonicalProjectValue(bytes, { maximumDepth: 16, maximumNodes: 1000000,
        maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.localization-catalog") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace localization identity changed");
        const entry = Object.freeze({ id: entryId, name: "Localization Catalog", kind: "axiom.localization-catalog", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-localization-catalog", entry }, inverse: { operation: "restore-localization-catalog", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-082 */
export function copyWorkspaceLocalizationCatalog(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    definition: LocalizationCatalogDefinition;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.localization-catalog");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry.payload, {
        maximumDepth: 16, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 33554432
    }));
    const catalog = decodeLocalizationCatalog(bytes);
    try {
        return Object.freeze({ entryId: entry.id, definition: copyLocalizationCatalog(catalog) });
    }
    finally {
        destroyLocalizationCatalog(catalog);
    }
}
/** AX-PRJ-083 */
export async function commitWorkspaceSceneLights(workspace: ProjectWorkspace,
definitions: readonly SceneLightDefinition[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace scene-light identity is invalid");
    const bytes = encodeSceneLightDefinitions(definitions),
    payload = decodeCanonicalProjectValue(bytes, { maximumDepth: 16, maximumNodes: 4096, maximumStringCodeUnits: 65536, maximumOutputBytes: 1048576 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.worlds.find(value => value.kind === "axiom.scene-lights") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace scene-light identity changed");
        const entry = Object.freeze({ id: entryId, name: "Scene Lights", kind: "axiom.scene-lights", payload });
        const worlds = existing === null ? [...current.worlds, entry] : current.worlds.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, worlds });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: "replace-scene-lights", entry },
            inverse: { operation: "restore-scene-lights", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-084 */
export function copyWorkspaceSceneLights(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    definitions: readonly SceneLightDefinition[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.worlds.find(value => value.kind === "axiom.scene-lights");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry
        .payload, { maximumDepth: 16, maximumNodes: 4096, maximumStringCodeUnits: 65536, maximumOutputBytes: 1048576 }));
    return Object.freeze({ entryId: entry.id, definitions: decodeSceneLightDefinitions(bytes) });
}
/** AX-PRJ-089 */
export async function commitWorkspaceAssetEditorMetadata(workspace: ProjectWorkspace,
values: readonly AssetEditorMetadata[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace asset metadata identity is invalid");
    const bytes = encodeAssetEditorMetadata(values), payload
    = decodeCanonicalProjectValue(bytes, { maximumDepth: 8, maximumNodes: 262144, maximumStringCodeUnits: 1048576, maximumOutputBytes: 2097152 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.asset-editor-metadata") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace asset metadata identity changed");
        const entry = Object.freeze({ id: entryId, name: "Asset Editor Metadata", kind: "axiom.asset-editor-metadata", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current),
        state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: "replace-asset-editor-metadata", entry },
            inverse: { operation: "restore-asset-editor-metadata", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-090 */
export function copyWorkspaceAssetEditorMetadata(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    values: readonly AssetEditorMetadata[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.asset-editor-metadata");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry
        .payload, { maximumDepth: 8, maximumNodes: 262144, maximumStringCodeUnits: 1048576, maximumOutputBytes: 2097152 }));
    return Object.freeze({ entryId: entry.id, values: decodeAssetEditorMetadata(bytes) });
}
/** AX-PRJ-222 */
export async function commitWorkspaceAssetSupplementalMetadata(workspace: ProjectWorkspace,
values: readonly AssetSupplementalMetadata[], entryId: string, commandId: string,
signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace Asset supplemental identity is invalid");
    const encoded = encodeAssetSupplementalMetadata(values), payload = new TextDecoder("utf-8", { fatal: true }).decode(encoded);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.asset-supplemental-metadata") ?? null;
        if (existing !== null && existing.id !== entryId) throw new RangeError("workspace Asset supplemental identity changed");
        const entry = Object.freeze({ id: entryId, name: "Asset Supplemental Metadata",
            kind: "axiom.asset-supplemental-metadata", payload });
        const assets = existing === null ? [...current.assets, entry]
            : current.assets.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, assets });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: "replace-asset-supplemental-metadata", entry },
            inverse: { operation: "restore-asset-supplemental-metadata", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally { state.busy = false; }
}
/** AX-PRJ-223 */
export function copyWorkspaceAssetSupplementalMetadata(workspace: ProjectWorkspace): Readonly<{
    entryId: string; values: readonly AssetSupplementalMetadata[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.assets
        .find(value => value.kind === "axiom.asset-supplemental-metadata");
    if (entry === undefined || typeof entry.payload !== "string") return null;
    return Object.freeze({ entryId: entry.id,
        values: decodeAssetSupplementalMetadata(new TextEncoder().encode(entry.payload)) });
}
/** AX-PRJ-224 */
export async function commitWorkspaceAdvancedAssetRecipes(workspace: ProjectWorkspace, values: readonly AdvancedAssetRecipe[],
entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId) throw new RangeError("advanced Asset identity is invalid");
    const payload = new TextDecoder("utf-8", { fatal: true }).decode(encodeAdvancedAssetRecipes(values));
    beginWorkspaceOperation(state); const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.advanced-asset-recipes") ?? null;
        if (existing !== null && existing.id !== entryId) throw new RangeError("advanced Asset entry identity changed");
        const entry = Object.freeze({ id: entryId, name: "Advanced Asset Recipes", kind: "axiom.advanced-asset-recipes", payload }),
            assets = existing === null ? [...current.assets, entry] : current.assets.map(value => value.id === existing.id ? entry : value),
            next = validateProjectEnvelope({ ...current, revision: current.revision + 1, assets }),
            previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = {
                id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
                payload: { operation: "replace-advanced-asset-recipes", entry },
                inverse: { operation: "restore-advanced-asset-recipes", entry: existing }, checkpointBarrier: false,
                readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally { state.busy = false; }
}
/** AX-PRJ-225 */
export function copyWorkspaceAdvancedAssetRecipes(workspace: ProjectWorkspace): Readonly<{
    entryId: string; values: readonly AdvancedAssetRecipe[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.assets.find(value => value.kind === "axiom.advanced-asset-recipes");
    if (entry === undefined || typeof entry.payload !== "string") return null;
    return Object.freeze({ entryId: entry.id, values: decodeAdvancedAssetRecipes(new TextEncoder().encode(entry.payload)) });
}
/** AX-PRJ-115 */
export async function commitWorkspaceAssetSmartCollections(workspace: ProjectWorkspace,
snapshot: AssetSmartCollectionSnapshot, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace smart collection identity is invalid");
    const encoded = encodeAssetSmartCollections(snapshot),
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(encoded)), bytes = new TextEncoder().encode(canonicalizeProjectValue(raw,
    { maximumDepth: 12, maximumNodes: 131072, maximumStringCodeUnits: 1048576, maximumOutputBytes: 1048576 })), payload
    = decodeCanonicalProjectValue(bytes, { maximumDepth: 12, maximumNodes: 131072, maximumStringCodeUnits: 1048576, maximumOutputBytes: 1048576 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.asset-smart-collections") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace smart collection identity changed");
        const entry = Object.freeze({ id: entryId, name: "Asset Smart Collections", kind: "axiom.asset-smart-collections", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current),
        state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: "replace-asset-smart-collections", entry },
            inverse: { operation: "restore-asset-smart-collections", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-116 */
export function copyWorkspaceAssetSmartCollections(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    snapshot: AssetSmartCollectionSnapshot;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.asset-smart-collections");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry
        .payload, { maximumDepth: 12, maximumNodes: 131072, maximumStringCodeUnits: 1048576, maximumOutputBytes: 1048576 }));
    return Object.freeze({ entryId: entry.id, snapshot: decodeAssetSmartCollections(bytes) });
}
/** AX-PRJ-117 */
export async function commitWorkspaceAssetValidationEvidence(workspace: ProjectWorkspace,
snapshot: AssetValidationEvidenceSnapshot, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace Asset validation identity is invalid");
    const encoded = encodeAssetValidationEvidence(snapshot), payload = new TextDecoder("utf-8", { fatal: true }).decode(encoded);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.asset-validation-evidence") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace Asset validation identity changed");
        const entry = Object.freeze({ id: entryId, name: "Asset Validation Evidence", kind: "axiom.asset-validation-evidence", payload }), assets = existing
            === null ? [...current.assets, entry] : current.assets.map(value => value.id === existing.id ? entry : value), next = validateProjectEnvelope({
            ...current, revision: current.revision + 1, assets
        }), previousHash = await sha256ProjectBytes(encodeProjectFile(current),
        state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = {
            id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-asset-validation-evidence", entry },
            inverse: { operation: "restore-asset-validation-evidence", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId]
        };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-118 */
export function copyWorkspaceAssetValidationEvidence(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    snapshot: AssetValidationEvidenceSnapshot;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.assets.find(value => value.kind === "axiom.asset-validation-evidence");
    if (entry === undefined)
        return null;
    if (typeof entry.payload !== "string")
        throw new TypeError("workspace Asset validation payload is invalid");
    const bytes = new TextEncoder().encode(entry.payload);
    return Object.freeze({ entryId: entry.id, snapshot: decodeAssetValidationEvidence(bytes) });
}
/** AX-PRJ-091 */
export async function commitWorkspacePrefabTemplate(workspace: ProjectWorkspace,
template: PrefabTemplate, entryId: string, name: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId
        || typeof name !== "string" || name.trim().length < 1 || name.length > 256)
        throw new RangeError("workspace prefab identity is invalid");
    const bytes = encodePrefabTemplate(template), payload
    = decodeCanonicalProjectValue(bytes, { maximumDepth: 16, maximumNodes: 100000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.assets.find(value => value.kind === "axiom.prefab"
            && typeof value.payload === "object" && value.payload !== null
            && (value.payload as Record<string, unknown>)["prefabId"] === template.prefabId) ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace prefab identity changed");
        const entry = Object.freeze({ id: entryId, name: name.trim(), kind: "axiom.prefab", payload });
        const assets = existing === null ? [...current.assets, entry]
            : current.assets.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, assets });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current),
        state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision,
            resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-prefab", entry }, inverse: { operation: "restore-prefab", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-092 */
export function copyWorkspacePrefabTemplate(workspace: ProjectWorkspace, entryId: string): Readonly<{
    entryId: string;
    name: string;
    template: PrefabTemplate;
}> {
    if (!uuidV7.test(entryId))
        throw new RangeError("workspace prefab identity is invalid");
    const entry = requireProjectWorkspace(workspace).project.assets.find(value => value.id === entryId
        && value.kind === "axiom.prefab");
    if (entry === undefined)
        throw new RangeError("workspace prefab is missing");
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry
        .payload, { maximumDepth: 16, maximumNodes: 100000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 }));
    const template = decodePrefabTemplate(bytes);
    try {
        return Object.freeze({ entryId: entry.id, name: entry.name, template });
    }
    catch (error) {
        destroyPrefabTemplate(template);
        throw error;
    }
}
/** AX-PRJ-095 */
export async function commitWorkspaceProceduralTerrain(workspace: ProjectWorkspace, terrain: ProceduralTerrainGraphDefinition,
biome: ProceduralBiomeGraphDefinition, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace procedural terrain identity is invalid");
    const terrainOwner = compileProceduralTerrainGraph(terrain), biomeOwner = compileProceduralBiomeGraph(biome);
    let payload: unknown;
    try {
        payload = decodeCanonicalProjectValue(new TextEncoder().encode(canonicalizeProjectValue(Object.freeze({
            biome: copyProceduralBiomeGraphDefinition(biomeOwner), format: "AXTER1",
            terrain: copyProceduralTerrainGraphDefinition(terrainOwner)
        }), { maximumDepth: 32, maximumNodes: 100000, maximumStringCodeUnits: 1048576,
            maximumOutputBytes: 16777216 })), { maximumDepth: 32, maximumNodes: 100000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
    }
    finally {
        destroyProceduralBiomeGraph(biomeOwner);
        destroyProceduralTerrainGraph(terrainOwner);
    }
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.worlds.find(value => value.kind === "axiom.procedural-terrain") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace procedural terrain identity changed");
        const entry = Object.freeze({ id: entryId, name: "Procedural Terrain", kind: "axiom.procedural-terrain", payload });
        const worlds = existing === null ? [...current.worlds, entry] : current.worlds.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, worlds });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current),
        state.sha256Adapter!), resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision,
            previousHash, resultHash, payload: { operation: "replace-procedural-terrain", entry },
            inverse: { operation: "restore-procedural-terrain", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-096 */
export function copyWorkspaceProceduralTerrain(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    terrain: ProceduralTerrainGraphDefinition;
    biome: ProceduralBiomeGraphDefinition;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.worlds.find(value => value.kind === "axiom.procedural-terrain");
    if (entry === undefined)
        return null;
    if (typeof entry.payload !== "object" || entry.payload === null || Array.isArray(entry.payload))
        throw new TypeError("workspace procedural terrain payload is invalid");
    const payload = entry.payload as Record<string, unknown>;
    if (Object.keys(payload).sort().join("\0") !== "biome\0format\0terrain" || payload["format"] !== "AXTER1")
        throw new TypeError("workspace procedural terrain fields are invalid");
    const terrainOwner = compileProceduralTerrainGraph(payload["terrain"] as ProceduralTerrainGraphDefinition),
    biomeOwner = compileProceduralBiomeGraph(payload["biome"] as ProceduralBiomeGraphDefinition);
    try {
        return Object.freeze({ entryId: entry.id, terrain: copyProceduralTerrainGraphDefinition(terrainOwner),
            biome: copyProceduralBiomeGraphDefinition(biomeOwner) });
    }
    finally {
        destroyProceduralBiomeGraph(biomeOwner);
        destroyProceduralTerrainGraph(terrainOwner);
    }
}
/** AX-PRJ-111 */
export async function commitWorkspaceTerrainMaterial(workspace: ProjectWorkspace,
material: ProceduralTerrainMaterialDefinition, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace), owner = compileProceduralTerrainMaterial(material);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId) {
        destroyProceduralTerrainMaterial(owner);
        throw new RangeError("workspace terrain material identity is invalid");
    }
    const entry = Object.freeze({ id: entryId, name: "Terrain Material", kind: "axiom.terrain-material",
        payload: Object.freeze({ format: "AXTERMAT1", material: copyProceduralTerrainMaterialDefinition(owner) }) });
    destroyProceduralTerrainMaterial(owner);
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.worlds.find(value => value.kind === "axiom.terrain-material") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace terrain material identity changed");
        const worlds = existing === null ? [...current
                .worlds, entry] : current.worlds.map(value => value.id === existing.id ? entry : value), next = validateProjectEnvelope({ ...current,
            revision:
            current.revision + 1, worlds }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId,
            baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-terrain-material", entry }, inverse: { operation: "restore-terrain-material", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-112 */
export function copyWorkspaceTerrainMaterial(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    material: ProceduralTerrainMaterialDefinition;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.worlds.find(value => value.kind === "axiom.terrain-material");
    if (entry === undefined || typeof entry.payload !== "object" || entry.payload === null || Array.isArray(entry.payload))
        return null;
    const payload = entry.payload as Record<string, unknown>;
    if (payload["format"] !== "AXTERMAT1")
        throw new TypeError("workspace terrain material format is invalid");
    const owner = compileProceduralTerrainMaterial(payload["material"] as ProceduralTerrainMaterialDefinition);
    try {
        return Object.freeze({ entryId: entry.id, material: copyProceduralTerrainMaterialDefinition(owner) });
    }
    finally {
        destroyProceduralTerrainMaterial(owner);
    }
}
/** AX-PRJ-113 */
export async function commitWorkspaceTerrainDocument(workspace:
ProjectWorkspace, document: TerrainDocument, entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace terrain document identity is invalid");
    const payload = decodeTerrainDocument(encodeTerrainDocument(document)), current = state.project;
    beginWorkspaceOperation(state);
    try {
        const existing = current.worlds.find(value => value.kind === "axiom.terrain-document") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace terrain document identity changed");
        const entry
        = Object.freeze({ id: entryId, name: "Terrain Document", kind: "axiom.terrain-document", payload }), worlds = existing === null ? [...current
                .worlds, entry] : current.worlds.map(value => value.id === existing.id ? entry : value), next = validateProjectEnvelope({ ...current,
            revision:
            current.revision + 1, worlds }), previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!),
            resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!), command: ProjectCommandRecord = { id: commandId,
            baseRevision: current.revision, resultRevision: next.revision, previousHash, resultHash,
            payload: { operation: "replace-terrain-document", entry }, inverse: { operation: "restore-terrain-document", entry: existing },
            checkpointBarrier: false, readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, state.session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-114 */
export function copyWorkspaceTerrainDocument(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    document: TerrainDocument;
}> | null {
    const entry = requireProjectWorkspace(workspace).project.worlds.find(value => value.kind === "axiom.terrain-document");
    return entry === undefined ? null : Object.freeze({ entryId: entry.id,
        document: decodeTerrainDocument(encodeTerrainDocument(entry.payload as TerrainDocument)) });
}
/** AX-PRJ-085 */
export async function commitWorkspaceLocalizedCaptions(workspace: ProjectWorkspace,
cues: readonly LocalizedCaptionCue[], entryId: string, commandId: string, signal?: AbortSignal): Promise<ProjectCheckpointReceipt | null> {
    const state = requireProjectWorkspace(workspace);
    if (!uuidV7.test(entryId) || !uuidV7.test(commandId) || entryId === commandId)
        throw new RangeError("workspace caption identity is invalid");
    const track = compileLocalizedCaptionTrack(cues), bytes = encodeLocalizedCaptionTrack(track);
    destroyLocalizedCaptionTrack(track);
    const payload = decodeCanonicalProjectValue(bytes, { maximumDepth: 8, maximumNodes: 1000000,
        maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
    beginWorkspaceOperation(state);
    const current = state.project, session = state.session;
    try {
        const existing = current.data.find(value => value.kind === "axiom.localized-captions") ?? null;
        if (existing !== null && existing.id !== entryId)
            throw new RangeError("workspace caption identity changed");
        const entry = Object.freeze({ id: entryId, name: "Localized Captions", kind: "axiom.localized-captions", payload });
        const data = existing === null ? [...current.data, entry] : current.data.map(value => value.id === existing.id ? entry : value);
        const next = validateProjectEnvelope({ ...current, revision: current.revision + 1, data });
        const previousHash = await sha256ProjectBytes(encodeProjectFile(current), state.sha256Adapter!);
        const resultHash = await sha256ProjectBytes(encodeProjectFile(next), state.sha256Adapter!);
        const command: ProjectCommandRecord = { id: commandId, baseRevision: current.revision, resultRevision: next.revision, previousHash,
            resultHash, payload: { operation: "replace-localized-captions", entry },
            inverse: { operation: "restore-localized-captions", entry: existing }, checkpointBarrier: false,
            readIds: existing === null ? [] : [existing.id], writeIds: [entryId] };
        return await commitWorkspaceCommandState(state, current, session, next, command, signal);
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-086 */
export function copyWorkspaceLocalizedCaptions(workspace: ProjectWorkspace): Readonly<{
    entryId: string;
    cues: readonly LocalizedCaptionCue[];
}> | null {
    const entry = requireProjectWorkspace(workspace).project.data.find(value => value.kind === "axiom.localized-captions");
    if (entry === undefined)
        return null;
    const bytes = new TextEncoder().encode(canonicalizeProjectValue(entry
        .payload, { maximumDepth: 8, maximumNodes: 1000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 }));
    const track = decodeLocalizedCaptionTrack(bytes);
    try {
        return Object.freeze({ entryId: entry.id, cues: copyLocalizedCaptionCues(track) });
    }
    finally {
        destroyLocalizedCaptionTrack(track);
    }
}
/** AX-PRJ-029 */
export function exportWorkspaceProject(workspace: ProjectWorkspace): Readonly<{
    bytes: Uint8Array;
    fileName: string;
}> {
    const state = requireProjectWorkspace(workspace), project = state.project;
    const bytes = project.blobs.length === 0 ? encodeProjectFile(project)
        : encodeProjectBundle(project, state.blobs, state.blobs.generation);
    return Object.freeze({ bytes, fileName: workspaceFileName(workspaceProjectName(project)) });
}
/** AX-PRJ-154 */
export async function exportWorkspaceProjectV2Candidate(workspace:
ProjectWorkspace, closure: ProjectReferenceClosure, buildSettings: ProjectManifestBuildSettingsV2): Promise<Readonly<{
    bytes: Uint8Array;
    fileName: string;
}>> {
    const state = requireProjectWorkspace(workspace), project = state.project, blobGeneration = state.blobs.generation, adapter = state.sha256Adapter!;
    const plan = await createProjectV1MigrationPlan(project, adapter), packageV2 = await finalizeProjectPackageV2(plan,
    closure, buildSettings, adapter), bytes = await encodeProjectBundleV2(packageV2, state.blobs, blobGeneration, adapter);
    if (state.project !== project || state.blobs.generation !== blobGeneration)
        throw new Error("project workspace changed during v2 candidate export");
    return Object.freeze({ bytes, fileName: workspaceFileName(workspaceProjectName(project)).replace(/\.axiom$/u, ".axiom2") });
}
/** AX-PRJ-165 */
export async function configureWorkspaceProjectV2Persistence(workspace: ProjectWorkspace, resourceIds: readonly ProjectStableId[],
edges: readonly ProjectReferenceEdge[], buildSettings: ProjectManifestBuildSettingsV2): Promise<ProjectV2PersistenceContext> {
    const state = requireProjectWorkspace(workspace);
    beginWorkspaceOperation(state);
    const project = state.project, blobGeneration = state.blobs.generation;
    try {
        const context = await createProjectV2PersistenceContext(project, blobGeneration, resourceIds, edges, buildSettings, state.sha256Adapter!);
        if (state.project !== project || state.blobs.generation !== blobGeneration)
            throw new Error("project workspace changed during v2 persistence configuration");
        state.v2Context = context;
        return context;
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-166 */
export async function saveWorkspaceProjectV2(workspace: ProjectWorkspace): Promise<Readonly<{
    bytes: Uint8Array;
    fileName: string;
    checkpointHash: string;
}>> {
    const state = requireProjectWorkspace(workspace);
    beginWorkspaceOperation(state);
    const project = state.project, blobGeneration = state.blobs.generation;
    let context = state.v2Context;
    try {
        if (context === null)
            context = await createPristineWorkspaceV2Context(project, blobGeneration, state.sha256Adapter!);
        const snapshot = await prepareProjectV2PersistenceSnapshot(project, blobGeneration,
        context, state.sha256Adapter!), bytes = await encodeProjectBundleV2(snapshot.packageV2, state.blobs, blobGeneration, state.sha256Adapter!);
        if (state.project !== project || state.blobs.generation !== blobGeneration
            || state.v2Context !== null && state.v2Context !== context)
            throw new Error("project workspace changed during v2 Save");
        if (state.v2Context === null)
            state.v2Context = context;
        return Object.freeze({ bytes, checkpointHash: snapshot.checkpointHash,
            fileName: workspaceFileName(workspaceProjectName(project)).replace(/\.axiom$/u, ".axiom2") });
    }
    finally {
        state.busy = false;
    }
}
/** AX-PRJ-030 */
export function closeProjectWorkspace(workspace: ProjectWorkspace): void {
    const state = workspaces.get(workspace);
    if (state === undefined || !Object.isFrozen(workspace))
        throw new TypeError("project workspace is foreign");
    if (!state.closed) {
        if (state.session !== null)
            closeProjectSession(state.session);
        destroyProjectBlobStore(state.blobs);
        state.closed = true;
        state.session = null;
        state.store = null;
        state.idGenerator = null;
        state.entropy = null;
        state.sha256Adapter = null;
        state.v2Context = null;
    }
}
