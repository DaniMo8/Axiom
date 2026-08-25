import { copyImportedAssetSource, findDuplicateAssetSources, importAssetSource, readAssetImportSnapshot,
type AssetImportManager, type AssetImportRequest, type AssetImportResult, type AssetImportValidator } from "../assets/asset-import-manager.ts";
import { deleteImportedAsset, previewImportedAssetDeletion, repairImportedAssetDependency, type AssetDeletionPreview } from "../assets/asset-import-manager.ts";
import type { AssetSha256Adapter } from "../assets/asset-source-store.ts";
import type { AssetCatalogRecord } from "../assets/asset-catalog.ts";
import { readEmbeddedAxiomAssetId, validateGlbAssetBytes } from "../assets/glb-validation.ts";
import { matchAssetReimportFiles } from "../assets/asset-reimport-matching.ts";
import { describeAssetSourceImport } from "../assets/asset-source-import.ts";
import { createAssetSupplementalMetadata, type AssetSupplementalMetadata } from "../assets/asset-supplemental-metadata.ts";
import { commitAssetValidationEvidence,
copyAssetValidationEvidence, createAssetValidationEvidenceAuthority, decodeAssetValidationEvidence, destroyAssetValidationEvidenceAuthority,
encodeAssetValidationEvidence, replaceAssetValidationEvidence, resolveCurrentAssetValidationEvidence, type AssetValidationEvidenceAuthority,
type AssetValidationEvidenceRecord, type AssetValidationEvidenceSnapshot } from "../assets/asset-validation-evidence.ts";
import { composeAssetExportPlan, prepareAssetExportPackage, verifyAssetExportPackage, type AssetExportPlan } from "../assets/asset-export-package.ts";
import { adoptAssetResident, createAssetResidencyManager, destroyAssetResidencyManager,
releaseAssetResident, sweepAssetResidency, touchAssetResident, type AssetResidencyManager } from "../assets/asset-residency.ts";
import { copyAssetThumbnailPixels, createAssetThumbnail, destroyAssetThumbnail, type AssetThumbnail } from "../assets/asset-thumbnail.ts";
import type { AssetEditorMetadata } from "../project/asset-editor-metadata.ts";
import { copyAssetSmartCollectionSnapshot,
createAssetSmartCollectionAuthority, destroyAssetSmartCollectionAuthority, replaceAssetSmartCollections, requestAssetSmartCollectionCommand,
resolveAssetSmartCollection, type AssetSmartCollection, type AssetSmartCollectionAuthority, type AssetSmartCollectionQuery,
type AssetSmartCollectionReceipt, type AssetSmartCollectionResult, type AssetSmartCollectionSnapshot } from "../assets/asset-smart-collections.ts";
import { compileAssetVariantRecipe, copyAssetDerivedCacheReceipts, createAssetDerivedCache, decodeAssetDerivedCache, destroyAssetDerivedCache,
encodeAssetDerivedCache, putAssetDerivedCache, type AssetDerivedCache, type AssetDerivedCacheReceipt } from "../assets/asset-derived-cache.ts";
export type AssetIdProvider = () => string;
export type AssetActivationCallback = (bytes: Uint8Array, displayName: string, assetId: string) => Promise<void>;
export type AssetLibraryImportCallback
= (expectedGeneration: number, request: AssetImportRequest, sourceBytes: Uint8Array, validator: AssetImportValidator) => Promise<AssetImportResult>;
export interface AssetLibraryUi {
    readonly selectedAssetId: string;
    readonly selectedAssetIds: readonly string[];
    readonly busy: boolean;
    readonly closed: boolean;
}
export interface AssetLibraryImportReceipt {
    readonly operation: number;
    readonly assetId: string;
    readonly displayName: string;
    readonly sourceByteLength: number;
    readonly reimported: boolean;
}
export interface AssetLibraryMetadataReceipt {
    readonly assetId: string;
    readonly tags: readonly string[];
    readonly folder: string | null;
    readonly favorite: boolean;
    readonly trashed: boolean;
}
export interface AssetLibraryDeletionReceipt {
    readonly assetId: string;
    readonly generation: number;
}
export interface AssetLibraryRepairReceipt {
    readonly operation: number;
    readonly assetId: string;
    readonly replacedDependencyId: string;
    readonly replacementDependencyId: string;
    readonly generation: number;
}
export interface AssetLibraryBulkReceipt {
    readonly operation: number;
    readonly assetIds: readonly string[];
    readonly renamePrefix: string;
    readonly folder: string | null;
    readonly sourceStatus: "clean" | "modified" | "conflict";
}
export interface AssetLibrarySelectionPreview {
    readonly format: "AXASSETBULKPREVIEW1";
    readonly previewId: string;
    readonly selectionDigest: string;
    readonly catalogGeneration: number;
    readonly organizationRevision: number;
    readonly action: "move" | "favorite" | "trash" | "tag";
    readonly requestedIds: readonly string[];
    readonly readyIds: readonly string[];
    readonly unchangedIds: readonly string[];
    readonly skipped: readonly never[];
    readonly blocked: readonly never[];
    readonly requiresReview: readonly never[];
    readonly folder: string | null;
    readonly enabled: boolean | null;
    readonly tags: readonly string[] | null;
    readonly atomic: true;
}
export interface AssetLibrarySelectionReceipt {
    readonly operation: number;
    readonly previewId: string;
    readonly action: "move" | "favorite" | "trash" | "tag";
    readonly requestedIds: readonly string[];
    readonly changedIds: readonly string[];
    readonly unchangedIds: readonly string[];
    readonly organizationRevision: number;
    readonly folder: string | null;
    readonly enabled: boolean | null;
    readonly tags: readonly string[] | null;
}
export interface AssetLibraryApplicabilityReason {
    readonly assetId: string;
    readonly reasonCode: string;
    readonly message: string;
}
export interface AssetLibraryContentPreview {
    readonly format: "AXASSETCONTENTPREVIEW1";
    readonly previewId: string;
    readonly selectionDigest: string;
    readonly catalogGeneration: number;
    readonly action: "validate" | "export" | "reimport";
    readonly requestedIds: readonly string[];
    readonly readyIds: readonly string[];
    readonly unchangedIds: readonly string[];
    readonly skipped: readonly AssetLibraryApplicabilityReason[];
    readonly blocked: readonly AssetLibraryApplicabilityReason[];
    readonly requiresReview: readonly AssetLibraryApplicabilityReason[];
    readonly atomic: false;
}
export interface AssetLibraryValidationReceipt {
    readonly operation: number;
    readonly previewId: string;
    readonly validatedIds: readonly string[];
    readonly excluded: readonly AssetLibraryApplicabilityReason[];
    readonly catalogGeneration: number;
}
export interface AssetLibraryExportProduct {
    readonly assetId: string;
    readonly displayName: string;
    readonly sourceHash: string;
    readonly bytes: Uint8Array;
}
export interface AssetLibraryExportReceipt {
    readonly operation: number;
    readonly previewId: string;
    readonly products: readonly AssetLibraryExportProduct[];
    readonly excluded: readonly AssetLibraryApplicabilityReason[];
    readonly catalogGeneration: number;
}
export interface AssetLibraryReimportCandidate {
    readonly assetId: string;
    readonly sourceBytes: Uint8Array;
}
export interface AssetLibraryReimportReceipt {
    readonly operation: number;
    readonly previewId: string;
    readonly changedIds: readonly string[];
    readonly failed: readonly AssetLibraryApplicabilityReason[];
    readonly excluded: readonly AssetLibraryApplicabilityReason[];
    readonly catalogGeneration: number;
}
export interface AssetLibraryReimportDifference {
    readonly assetId: string;
    readonly displayName: string;
    readonly sourceBytesBefore: number;
    readonly sourceBytesAfter: number;
    readonly meshCountBefore: number;
    readonly meshCountAfter: number;
    readonly materialCountBefore: number;
    readonly materialCountAfter: number;
    readonly skeletonCountBefore: number;
    readonly skeletonCountAfter: number;
    readonly animationCountBefore: number;
    readonly animationCountAfter: number;
    readonly dependencyIds: readonly string[];
    readonly identityPreserved: true;
    readonly unavailableComparisons: readonly [
        "collision",
        "metadata",
        "usages",
        "overrides"
    ];
}
export interface AssetLibraryPackageExportReceipt {
    readonly operation: number;
    readonly planId: string;
    readonly selectedAssetIds: readonly string[];
    readonly packagedAssetIds: readonly string[];
    readonly byteLength: number;
    readonly selfContained: boolean;
    readonly bytes: Uint8Array;
}
interface AssetLibraryState {
    manager: AssetImportManager;
    readonly input: HTMLInputElement;
    readonly select: HTMLSelectElement;
    readonly browser: HTMLDivElement;
    readonly search: HTMLInputElement;
    readonly collection: HTMLSelectElement;
    readonly folderScope: HTMLSelectElement;
    readonly typeFilter: HTMLSelectElement;
    readonly sourceFilter: HTMLSelectElement;
    readonly sort: HTMLSelectElement;
    readonly view: HTMLSelectElement;
    readonly columnInputs: ReadonlyMap<string, HTMLInputElement>;
    readonly smartCollection: HTMLSelectElement;
    readonly smartCollectionName: HTMLInputElement;
    readonly smartCollectionSave: HTMLButtonElement;
    readonly smartCollectionUpdate: HTMLButtonElement;
    readonly smartCollectionRename: HTMLButtonElement;
    readonly smartCollectionDuplicate: HTMLButtonElement;
    readonly smartCollectionDelete: HTMLButtonElement;
    readonly smartCollectionReset: HTMLButtonElement;
    readonly smartCollectionStatus: HTMLOutputElement;
    readonly selectionBar: HTMLDivElement;
    readonly selectionCount: HTMLOutputElement;
    readonly selectionMove: HTMLButtonElement;
    readonly selectionTag: HTMLButtonElement;
    readonly selectionFavorite: HTMLButtonElement;
    readonly selectionTrash: HTMLButtonElement;
    readonly selectionValidate: HTMLButtonElement;
    readonly selectionReimport: HTMLButtonElement;
    readonly selectionExport: HTMLButtonElement;
    readonly selectionPackage: HTMLButtonElement;
    readonly reimportFiles: HTMLInputElement;
    readonly selectionCopy: HTMLButtonElement;
    readonly selectionClear: HTMLButtonElement;
    readonly selectionAllMatching: HTMLButtonElement;
    readonly selectionVisible: HTMLButtonElement;
    readonly bulkReview: HTMLDivElement;
    readonly bulkReviewTitle: HTMLElement;
    readonly bulkReviewSummary: HTMLOutputElement;
    readonly bulkReviewDetails: HTMLUListElement;
    readonly bulkReviewApply: HTMLButtonElement;
    readonly bulkReviewCancel: HTMLButtonElement;
    readonly tagInput: HTMLInputElement;
    readonly tagButton: HTMLButtonElement;
    readonly folderInput: HTMLInputElement;
    readonly folderButton: HTMLButtonElement;
    readonly favoriteButton: HTMLButtonElement;
    readonly trashButton: HTMLButtonElement;
    readonly showTrash: HTMLInputElement;
    readonly dependencies: HTMLOutputElement;
    readonly importStatus: HTMLOutputElement;
    readonly recipe: HTMLOutputElement;
    readonly provenance: HTMLOutputElement;
    readonly usages: HTMLOutputElement;
    readonly problems: HTMLOutputElement;
    readonly metadataSummary: HTMLOutputElement;
    readonly identityName: HTMLElement;
    readonly identityType: HTMLElement;
    readonly identityValidation: HTMLElement;
    readonly identityId: HTMLElement;
    readonly identitySource: HTMLOutputElement;
    readonly copyIdButton: HTMLButtonElement;
    readonly dependencyOld: HTMLInputElement;
    readonly dependencyNew: HTMLInputElement;
    readonly dependencyRepairButton: HTMLButtonElement;
    readonly progress: HTMLProgressElement;
    readonly cancelButton: HTMLButtonElement;
    readonly allowDuplicate: HTMLInputElement;
    readonly loadButton: HTMLButtonElement;
    readonly reimportButton: HTMLButtonElement;
    readonly deletePreviewButton: HTMLButtonElement;
    readonly deleteCommitButton: HTMLButtonElement;
    readonly status: HTMLOutputElement;
    readonly thumbnailCanvas: HTMLCanvasElement;
    readonly thumbnailContext: CanvasRenderingContext2D;
    readonly imagePreview: HTMLImageElement;
    readonly audioPreview: HTMLAudioElement;
    mediaPreviewAssetId: string;
    mediaPreviewUrl: string;
    residency: AssetResidencyManager;
    readonly thumbnails: Map<string, AssetThumbnail>;
    readonly idProvider: AssetIdProvider;
    readonly digest: AssetSha256Adapter;
    readonly activate: AssetActivationCallback;
    readonly importer: AssetLibraryImportCallback | null;
    readonly listeners: readonly (readonly [
        EventTarget,
        string,
        EventListener
    ])[];
    selectedAssetId: string;
    readonly selectedAssetIds: Set<string>;
    selectionAnchor: string;
    selectionMode: "explicit" | "all-visible" | "all-matching";
    selectionQueryDigest: string;
    selectionCatalogGeneration: number;
    reimportIntent: boolean;
    operation: number;
    busy: boolean;
    closed: boolean;
    selectionPublisher: ((assetId: string, displayName: string) => void) | null;
    readonly tags: Map<string, readonly string[]>;
    readonly sourceNames: Map<string, string>;
    readonly folders: Map<string, string>;
    readonly favorites: Set<string>;
    readonly trashed: Set<string>;
    batchCanceled: boolean;
    deletionPreview: AssetDeletionPreview | null;
    cache: AssetDerivedCache;
    validationEvidence: AssetValidationEvidenceAuthority;
    readonly platform: HTMLSelectElement;
    readonly compression: HTMLSelectElement;
    aliases: Map<string, string>;
    readonly sourceStatuses: Map<string, "clean" | "modified" | "conflict">;
    readonly supplemental: Map<string, AssetSupplementalMetadata>;
    readonly smartCollections: AssetSmartCollectionAuthority;
    organizationRevision: number;
    previewOperation: number;
    activePreviewId: string;
    activePreviewKind: "metadata" | "validate" | "export" | "package" | "reimport" | "";
    readonly selectionPreviews: Map<string, AssetLibrarySelectionPreview>;
    readonly contentPreviews: Map<string, AssetLibraryContentPreview>;
    readonly reimportCandidates: Map<string, ReadonlyMap<string, Uint8Array>>;
    readonly exportPlans: Map<string, AssetExportPlan>;
}
const libraryStates = new WeakMap<AssetLibraryUi, AssetLibraryState>();
const ASSET_ID_PATTERN = /^[0-9a-f]{32}$/u;
function requireAssetLibraryUi(ui: AssetLibraryUi): AssetLibraryState {
    const state = libraryStates.get(ui);
    if (state === undefined || !Object.isFrozen(ui) || state.closed)
        throw new TypeError("asset library UI is closed or foreign");
    return state;
}
function drawAssetLibraryThumbnail(state: AssetLibraryState): void {
    const thumbnail = state.thumbnails.get(state.selectedAssetId);
    if (thumbnail === undefined || thumbnail.closed) {
        state.thumbnailContext.clearRect(0, 0, state.thumbnailCanvas.width, state.thumbnailCanvas.height);
        return;
    }
    state.thumbnailCanvas.width = thumbnail.width;
    state.thumbnailCanvas.height = thumbnail.height;
    const image = state.thumbnailContext.createImageData(thumbnail.width, thumbnail.height);
    image.data.set(copyAssetThumbnailPixels(thumbnail));
    state.thumbnailContext.putImageData(image, 0, 0);
}
function updateNativeMediaPreview(state: AssetLibraryState, selected: AssetCatalogRecord | undefined): void {
    if (selected?.assetId === state.mediaPreviewAssetId) return;
    if (state.mediaPreviewUrl !== "") URL.revokeObjectURL(state.mediaPreviewUrl);
    state.mediaPreviewAssetId = selected?.assetId ?? ""; state.mediaPreviewUrl = "";
    state.imagePreview.hidden = true; state.audioPreview.hidden = true;
    state.imagePreview.src = ""; state.audioPreview.src = "";
    if (selected === undefined || selected.kind !== "image" && selected.kind !== "audio") return;
    const sourceName = state.sourceNames.get(selected.assetId) ?? "", extension = sourceName.split(".").pop()?.toLowerCase(), mime = selected.kind
        === "image" ? extension === "png" ? "image/png" : extension === "webp" ? "image/webp" : "image/jpeg"
            : extension === "ogg" ? "audio/ogg" : extension === "wav" ? "audio/wav" : "audio/mpeg";
    state.mediaPreviewUrl = URL.createObjectURL(new Blob([copyImportedAssetSource(state.manager, selected.assetId).slice().buffer], { type: mime }));
    if (selected.kind === "image") { state.imagePreview.src = state.mediaPreviewUrl; state.imagePreview.hidden = false; }
    else { state.audioPreview.src = state.mediaPreviewUrl; state.audioPreview.hidden = false; }
}
function currentAssetSmartCollectionQuery(state: AssetLibraryState): AssetSmartCollectionQuery {
    return Object.freeze({ search: state.search.value.trim().toLocaleLowerCase(),
        builtInScope: state.collection.value as AssetSmartCollectionQuery["builtInScope"],
        folderScope: state.folderScope.value === "all" ? null : state.folderScope.value,
        type: state.typeFilter.value === "all" ? null : state.typeFilter.value,
        sourceStatus: state.sourceFilter.value === "all" ? null : state.sourceFilter.value,
        includeTrash: state.showTrash.checked });
}
function applyAssetSmartCollectionQuery(state: AssetLibraryState, query: AssetSmartCollectionQuery): void {
    state.search.value = query.search;
    state.collection.value = query.builtInScope;
    state.folderScope.value = query.folderScope ?? "all";
    state.typeFilter.value = query.type ?? "all";
    state.sourceFilter.value = query.sourceStatus ?? "all";
    state.showTrash.checked = query.includeTrash;
}
function refreshAssetSmartCollectionControls(state: AssetLibraryState): void {
    const prior = state.smartCollection.value, snapshot = copyAssetSmartCollectionSnapshot(state.smartCollections);
    state.smartCollection.replaceChildren();
    const empty = state.smartCollection.ownerDocument.createElement("option");
    empty.value = "";
    empty.textContent = "Choose saved search";
    state.smartCollection.append(empty);
    for (const collection of snapshot.collections) {
        const option = state.smartCollection.ownerDocument.createElement("option");
        option.value = collection.collectionId;
        option.textContent = collection.name;
        state.smartCollection.append(option);
    }
    state.smartCollection.value = snapshot.collections.some(value => value.collectionId === prior) ? prior : "";
    const selected = state.smartCollection.value.length > 0;
    for (const button of [state.smartCollectionUpdate, state.smartCollectionRename, state.smartCollectionDuplicate,
        state.smartCollectionDelete, state.smartCollectionReset])
        button.disabled = !selected;
    state.smartCollectionStatus.textContent = snapshot.collections.length === 0 ? "No saved searches."
        : `${snapshot.collections.length} saved search${snapshot.collections.length === 1 ? "" : "es"}.`;
}
function createAssetSmartCollectionId(state: AssetLibraryState): string {
    const existing = new Set(copyAssetSmartCollectionSnapshot(state.smartCollections).collections.map(value => value.collectionId));
    for (let attempt = 0; attempt < 16; attempt++) {
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);
        const id = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
        if (!existing.has(id))
            return id;
    }
    throw new RangeError("Could not allocate a saved-search identity.");
}
function resolveCurrentAssetLibraryQuery(state: AssetLibraryState, snapshot: ReturnType<typeof readAssetImportSnapshot>): AssetSmartCollectionResult {
    const usedBy = new Map<string, number>();
    for (const record of snapshot.records)
        for (const dependencyId of record.dependencyIds)
            usedBy.set(dependencyId, (usedBy.get(dependencyId) ?? 0) + 1);
    const queryCollection = Object.freeze({ collectionId: "0".repeat(32), name: "Current Asset query",
        query: currentAssetSmartCollectionQuery(state) });
    const queryRecords = Object.freeze(snapshot.records.map((record, importedOrder) => Object.freeze({
        assetId: record.assetId, name: state.aliases.get(record.assetId) ?? record.displayName, kind: record.kind,
        folder: state.folders.get(record.assetId) ?? null, tags: state.tags.get(record.assetId) ?? Object.freeze([]),
        sourceName: state.sourceNames.get(record.assetId) ?? null,
        sourceStatus: state.sourceStatuses.get(record.assetId) ?? "clean", favorite: state.favorites.has(record.assetId),
        trashed: state.trashed.has(record.assetId), importedOrder, usedByCount: usedBy.get(record.assetId) ?? 0,
        searchText: `${record.dependencyIds.join(" ")} ${state.favorites.has(record.assetId) ? "favorite" : ""}`.trim()
    })));
    return resolveAssetSmartCollection(queryCollection, queryRecords, snapshot.generation);
}
function digestAssetSelection(assetIds: readonly string[]): string {
    let hash = 14695981039346656037n;
    for (const value of assetIds)
        for (let index = 0; index < value.length; index++) {
            hash ^= BigInt(value.charCodeAt(index));
            hash = BigInt.asUintN(64, hash * 1099511628211n);
        }
    return hash.toString(16).padStart(16, "0");
}
function currentAssetValidationLabel(state: AssetLibraryState, record: ReturnType<typeof readAssetImportSnapshot>["records"][number]): Readonly<{
    label: string;
    state: string;
}> {
    const evidence = resolveCurrentAssetValidationEvidence(state.validationEvidence, record.assetId, record.sourceHash, record.artifactKey);
    return evidence === null ? Object.freeze({ label: "Not validated", state: "pending" })
        : evidence.outcome === "valid" ? Object.freeze({ label: "Valid", state: "valid" })
            : evidence.outcome === "warning" ? Object.freeze({ label: "Valid with warnings", state: "warning" })
                : Object.freeze({ label: "Invalid", state: "invalid" });
}
function clearAssetBulkReview(state: AssetLibraryState): void {
    if (state.activePreviewId.length > 0) {
        state.selectionPreviews.delete(state.activePreviewId);
        state.contentPreviews.delete(state.activePreviewId);
        state.reimportCandidates.delete(state.activePreviewId);
        state.exportPlans.delete(state.activePreviewId);
    }
    state.activePreviewId = "";
    state.activePreviewKind = "";
    state.bulkReview.hidden = true;
    state.bulkReviewSummary.textContent = "";
    state.bulkReviewDetails.replaceChildren();
}
function refreshAssetLibraryUi(state: AssetLibraryState): void {
    const snapshot = readAssetImportSnapshot(state.manager), prior = state
        .selectedAssetId, priorFolder = state.folderScope.value, folderNames = [...new Set(snapshot.records.map(record => state.folders.get(record.assetId))
            .filter((value): value is string => value !== undefined))].sort((left, right) => left.localeCompare(right, "en"));
    const availableIds = new Set(snapshot.records.map(record => record.assetId));
    for (const id of state.selectedAssetIds)
        if (!availableIds.has(id))
            state.selectedAssetIds.delete(id);
    state.folderScope.replaceChildren();
    for (const [value, label] of [["all", "All folders"], ...folderNames.map(folder => [folder, folder])] as const) {
        const option = state.select.ownerDocument.createElement("option");
        option.value = value;
        option.textContent = label;
        state.folderScope.append(option);
    }
    state.folderScope.value = priorFolder === "all" || folderNames.includes(priorFolder) ? priorFolder : "all";
    const queryResult = resolveCurrentAssetLibraryQuery(state, snapshot), matching = new Set(queryResult.assetIds);
    if (state.selectionMode === "all-matching" && (state.selectionQueryDigest !== queryResult.queryDigest
        || state.selectionCatalogGeneration !== queryResult.catalogGeneration)) {
        state.selectionMode = "explicit";
        for (const id of state.selectedAssetIds)
            if (!matching.has(id))
                state.selectedAssetIds.delete(id);
        state.status.textContent = "The library or query changed. Review matching assets before selecting all again.";
    }
    const records = snapshot.records.filter(record => matching.has(record.assetId)).sort((left, right) => {
        const aliasLeft = state.aliases.get(left.assetId) ?? left.displayName, aliasRight = state.aliases.get(right.assetId) ?? right.displayName;
        let order = 0;
        if (state.sort.value === "name")
            order = aliasLeft.localeCompare(aliasRight, "en");
        else if (state.sort.value === "type")
            order = left.kind.localeCompare(right.kind, "en");
        else if (state.sort.value === "validation")
            order = currentAssetValidationLabel(state, left).state
                .localeCompare(currentAssetValidationLabel(state, right).state, "en");
        return order || left.assetId.localeCompare(right.assetId, "en");
    });
    const nextSelected = availableIds.has(prior) ? prior : records[0]?.assetId ?? "";
    if (state.selectedAssetIds.size === 0 && nextSelected.length > 0)
        state.selectedAssetIds.add(nextSelected);
    state.browser.dataset["view"] = state.view.value;
    state.select.replaceChildren();
    state.browser.replaceChildren();
    for (const record of records) {
        const option = state.select.ownerDocument.createElement("option");
        option.value = record.assetId;
        option.textContent = state.aliases.get(record.assetId) ?? record.displayName;
        state.select.append(option);
        const card = state.select.ownerDocument.createElement("button"), name = state
            .select.ownerDocument.createElement("strong"), kind = state.select.ownerDocument.createElement("small"), identity = state.select.ownerDocument
            .createElement("code"), folder = state.select.ownerDocument.createElement("span"), tags = state.select.ownerDocument.createElement("span"),
            validation = state.select.ownerDocument.createElement("span"), source = state.select.ownerDocument.createElement("span");
        card.type = "button";
        card.className = "asset-browser-card";
        card.setAttribute("role", "option");
        card.setAttribute("aria-selected", String(state.selectedAssetIds.has(record.assetId)));
        name.textContent = state.aliases.get(record.assetId) ?? record.displayName;
        kind.textContent = record.kind;
        identity.textContent = record.assetId;
        identity.title = record.assetId;
        folder.textContent = state.folders.get(record.assetId) ?? "—";
        tags.textContent = (state.tags.get(record.assetId) ?? []).join(", ") || "—";
        const validationState = currentAssetValidationLabel(state, record);
        validation.textContent = validationState.label;
        validation.className = "asset-browser-validation";
        validation.dataset["state"] = validationState.state;
        source.textContent = state.sourceStatuses.get(record.assetId) ?? "clean";
        source.className = "asset-browser-source";
        for (const [element, column] of [[name, "name"], [kind, "type"], [identity, "id"], [folder, "folder"],
            [tags, "tags"], [source, "source"], [validation, "validation"]] as const) {
            element.dataset["column"] = column;
            element.hidden = state.view.value === "list" ? !(state.columnInputs.get(column)?.checked ?? false)
                : column === "folder" || column === "tags";
        }
        card.append(name, kind, identity, folder, tags, source, validation);
        card.addEventListener("click", (event) => {
            const mouse = event as MouseEvent, visibleIds = records.map(value => value.assetId);
            clearAssetBulkReview(state);
            state.selectionMode = "explicit";
            if (mouse.shiftKey && state.selectionAnchor.length > 0 && visibleIds.includes(state.selectionAnchor)) {
                const from = visibleIds.indexOf(state.selectionAnchor), to = visibleIds.indexOf(record.assetId);
                if (!mouse.ctrlKey && !mouse.metaKey)
                    state.selectedAssetIds.clear();
                for (const id of visibleIds.slice(Math.min(from, to), Math.max(from, to) + 1))
                    state.selectedAssetIds.add(id);
            }
            else if (mouse.ctrlKey || mouse.metaKey) {
                if (state.selectedAssetIds.has(record.assetId))
                    state.selectedAssetIds.delete(record.assetId);
                else
                    state.selectedAssetIds.add(record.assetId);
                state.selectionAnchor = record.assetId;
            }
            else {
                state.selectedAssetIds.clear();
                state.selectedAssetIds.add(record.assetId);
                state.selectionAnchor = record.assetId;
            }
            state.select.value = record.assetId;
            state.selectedAssetId = record.assetId;
            state.deletionPreview = null;
            refreshAssetLibraryUi(state);
            state.selectionPublisher?.(record.assetId, record.displayName);
        });
        state.browser.append(card);
    }
    if (records.length === 0) {
        const empty = state.select.ownerDocument.createElement("p");
        empty.className = "asset-browser-empty";
        empty.textContent = state.search.value.trim().length > 0 ? `No assets match “${state.search.value.trim()}” in this view.`
            : state.showTrash.checked ? "Trash is empty." : "Import your first model, texture, audio file, or GLB.";
        state.browser.append(empty);
    }
    state.selectedAssetId = nextSelected;
    const hiddenSelectionCount = [...state.selectedAssetIds].filter(id => !records.some(record => record.assetId === id)).length;
    state.selectionBar.hidden = state.selectedAssetIds.size < 2 && state.selectionMode === "explicit";
    state.selectionAllMatching.hidden = state.selectionMode !== "all-visible";
    state.selectionAllMatching.textContent = `Select all ${queryResult.totalCount} matching assets`;
    state.selectionVisible.hidden = state.selectionMode !== "all-matching";
    state.selectionCount.textContent = state.selectionMode === "all-matching"
        ? `All ${state.selectedAssetIds.size} matching assets selected`
        : `${state.selectedAssetIds.size} selected`
            + (hiddenSelectionCount > 0 ? ` · ${hiddenSelectionCount} outside current view` : "");
    state.select.value = state.selectedAssetId;
    const unavailable = state.busy || state.selectedAssetId.length === 0;
    state.select.disabled = state.busy || records.length === 0;
    state.loadButton.disabled = unavailable;
    state.reimportButton.disabled = unavailable;
    state.deletePreviewButton.disabled = unavailable;
    state.deleteCommitButton.disabled = unavailable || state.deletionPreview === null || state.deletionPreview.blocked;
    state.input.disabled = state.busy;
    state.cancelButton.disabled = !state.busy;
    drawAssetLibraryThumbnail(state);
    const selected = snapshot.records.find(record => record.assetId === state.selectedAssetId);
    const library = typeof state.identityName.closest === "function"
        ? state.identityName.closest<HTMLElement>(".asset-library") : null;
    if (library !== null) library.dataset["assetKind"] = selected?.kind ?? "none";
    updateNativeMediaPreview(state, selected);
    state.identityName.textContent = selected === undefined ? "Asset library"
        : state.aliases.get(selected.assetId) ?? selected.displayName;
    state.identityType.textContent = selected === undefined ? "No asset selected" : `${selected.kind} asset`;
    const selectedValidation = selected === undefined ? Object.freeze({ label: "Not selected", state: "empty" })
        : currentAssetValidationLabel(state, selected);
    state.identityValidation.textContent = selectedValidation.label;
    state.identityValidation.dataset["state"] = selectedValidation.state;
    state.identityId.textContent = selected?.assetId ?? "—";
    state.identityId.title = selected?.assetId ?? "";
    state.identitySource.textContent = selected === undefined ? "—" : state.sourceNames.get(selected.assetId) ?? "Embedded source";
    state.copyIdButton.disabled = unavailable;
    state.tagInput.value = (selected === undefined ? [] : state.tags.get(selected.assetId) ?? []).join(", ");
    state.tagButton.disabled = unavailable;
    state.folderInput.value = selected === undefined ? "" : state.folders.get(selected.assetId) ?? "";
    state.folderButton.disabled = unavailable;
    state.favoriteButton.disabled = unavailable;
    state.favoriteButton.setAttribute("aria-pressed", String(selected !== undefined && state.favorites.has(selected.assetId)));
    state.trashButton.disabled = unavailable;
    state.trashButton.setAttribute("aria-pressed", String(selected !== undefined && state.trashed.has(selected.assetId)));
    state.trashButton.textContent = selected !== undefined && state.trashed.has(selected.assetId) ? "Restore" : "Move to trash";
    state.dependencies.textContent = selected === undefined ? "No asset selected." : selected.dependencyIds.length === 0
        ? "No dependencies." : `${selected.dependencyIds.length} dependencies · ${selected.dependencyIds.join(", ")}`;
    state.importStatus.textContent = selected === undefined ? "No asset selected."
        : `${state.sourceStatuses.get(selected.assetId) ?? "clean"} · source ${selected.sourceHash.slice(0, 12)}…`
            + ` · artifact ${selected.artifactKey.slice(0, 12)}…`;
    state.provenance.textContent = selected === undefined ? "No asset selected."
        : "Not recorded · add origin and license details before redistribution.";
    state.recipe.textContent = selected === undefined ? "No asset selected." : selected.recipeHash;
    state.problems.textContent = selected === undefined ? "No asset selected." : selectedValidation.label === "Valid"
        ? "No current validation problems." : `${selectedValidation.label} · review validation before Build.`;
    state.metadataSummary.textContent = selected === undefined ? "No asset selected."
        : `${selected.kind} · Asset ID ${selected.assetId} · source ${state.sourceNames.get(selected.assetId) ?? "embedded source"}`;
    if (selected === undefined) state.usages.textContent = "No asset selected.";
    else {
        const consumers = snapshot.records.filter(record => record.dependencyIds.includes(selected.assetId));
        state.usages.textContent = consumers.length === 0 ? "No Asset dependencies. Scene usages are checked during delete review."
            : `${consumers.length} Asset usages · ${consumers.map(record => `${record.displayName} (${record.assetId})`).join(", ")}`;
    }
}
/** AX-APP-048 */
export function initializeAssetLibraryUi(documentValue: Document, manager: AssetImportManager, idProvider:
AssetIdProvider, digest: AssetSha256Adapter, activate: AssetActivationCallback, importer: AssetLibraryImportCallback | null = null): AssetLibraryUi {
    if (typeof idProvider !== "function" || typeof digest !== "function" || typeof activate !== "function"
        || importer !== null && typeof importer !== "function") {
        throw new TypeError("asset library callbacks are invalid");
    }
    const input = documentValue.querySelector<HTMLInputElement>("#asset-import");
    const select = documentValue.querySelector<HTMLSelectElement>("#asset-library");
    const browser = documentValue.querySelector<HTMLDivElement>("#asset-library-browser");
    const search = documentValue
        .querySelector<HTMLInputElement>("#asset-library-search"),
        collection = documentValue.querySelector<HTMLSelectElement>("#asset-library-collection"),
        folderScope = documentValue.querySelector<HTMLSelectElement>("#asset-library-folder-scope"),
        typeFilter = documentValue.querySelector<HTMLSelectElement>("#asset-library-type-filter"),
        sourceFilter = documentValue.querySelector<HTMLSelectElement>("#asset-library-source-filter"), sort = documentValue
        .querySelector<HTMLSelectElement>("#asset-library-sort"), view = documentValue.querySelector<HTMLSelectElement>("#asset-library-view"),
        smartCollection = documentValue.querySelector<HTMLSelectElement>("#asset-smart-collection"),
        smartCollectionName = documentValue.querySelector<HTMLInputElement>("#asset-smart-collection-name"),
        smartCollectionSave = documentValue.querySelector<HTMLButtonElement>("#asset-smart-collection-save"),
        smartCollectionUpdate = documentValue.querySelector<HTMLButtonElement>("#asset-smart-collection-update"),
        smartCollectionRename = documentValue.querySelector<HTMLButtonElement>("#asset-smart-collection-rename"),
        smartCollectionDuplicate = documentValue.querySelector<HTMLButtonElement>("#asset-smart-collection-duplicate"),
        smartCollectionDelete = documentValue.querySelector<HTMLButtonElement>("#asset-smart-collection-delete"),
        smartCollectionReset = documentValue.querySelector<HTMLButtonElement>("#asset-smart-collection-reset"),
        smartCollectionStatus = documentValue.querySelector<HTMLOutputElement>("#asset-smart-collection-status"),
        selectionBar = documentValue.querySelector<HTMLDivElement>("#asset-library-selection-bar"),
        selectionCount = documentValue.querySelector<HTMLOutputElement>("#asset-library-selection-count"),
        selectionMove = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-move"),
        selectionTag = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-tag"),
        selectionFavorite = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-favorite"),
        selectionTrash = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-trash"),
        selectionValidate = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-validate"),
        selectionReimport = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-reimport"),
        selectionExport = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-export"),
        selectionPackage = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-package"),
        reimportFiles = documentValue.querySelector<HTMLInputElement>("#asset-library-reimport-files"),
        selectionCopy = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-copy"),
        selectionAllMatching = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-all-matching"),
        selectionVisible = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-visible"),
        selectionClear = documentValue.querySelector<HTMLButtonElement>("#asset-library-selection-clear"),
        bulkReview = documentValue.querySelector<HTMLDivElement>("#asset-library-bulk-review"),
        bulkReviewTitle = documentValue.querySelector<HTMLElement>("#asset-library-bulk-review-title"),
        bulkReviewSummary = documentValue.querySelector<HTMLOutputElement>("#asset-library-bulk-review-summary"),
        bulkReviewDetails = documentValue.querySelector<HTMLUListElement>("#asset-library-bulk-review-details"),
        bulkReviewApply = documentValue.querySelector<HTMLButtonElement>("#asset-library-bulk-review-apply"),
        bulkReviewCancel = documentValue.querySelector<HTMLButtonElement>("#asset-library-bulk-review-cancel"), tagInput = documentValue
        .querySelector<HTMLInputElement>("#asset-library-tags"),
        tagButton = documentValue.querySelector<HTMLButtonElement>("#asset-library-tags-apply"),
        folderInput = documentValue.querySelector<HTMLInputElement>("#asset-library-folder"),
        folderButton = documentValue.querySelector<HTMLButtonElement>("#asset-library-folder-apply"),
        favoriteButton = documentValue.querySelector<HTMLButtonElement>("#asset-library-favorite"), trashButton = documentValue
        .querySelector<HTMLButtonElement>("#asset-library-trash"),
        showTrash = documentValue.querySelector<HTMLInputElement>("#asset-library-show-trash"),
        dependencies = documentValue.querySelector<HTMLOutputElement>("#asset-library-dependencies"),
        importStatus = documentValue.querySelector<HTMLOutputElement>("#asset-library-import-status") ?? documentValue.createElement("output"),
        recipe = documentValue.querySelector<HTMLOutputElement>("#asset-library-recipe") ?? documentValue.createElement("output"),
        provenance = documentValue.querySelector<HTMLOutputElement>("#asset-library-provenance") ?? documentValue.createElement("output"),
        usages = documentValue.querySelector<HTMLOutputElement>("#asset-library-usages") ?? documentValue.createElement("output"),
        problems = documentValue.querySelector<HTMLOutputElement>("#asset-library-problems") ?? documentValue.createElement("output"),
        metadataSummary = documentValue.querySelector<HTMLOutputElement>("#asset-library-metadata-summary")
            ?? documentValue.createElement("output"), identityName = documentValue
        .querySelector<HTMLElement>("#asset-library-name"), identityType = documentValue.querySelector<HTMLElement>("#asset-library-type"),
        identityValidation = documentValue.querySelector<HTMLElement>("#asset-library-validation"), identityId = documentValue
        .querySelector<HTMLElement>("#asset-library-id"), identitySource = documentValue.querySelector<HTMLOutputElement>("#asset-library-source"),
        copyIdButton = documentValue.querySelector<HTMLButtonElement>("#asset-library-copy-id"), dependencyOld = documentValue
        .querySelector<HTMLInputElement>("#asset-dependency-old"),
        dependencyNew = documentValue.querySelector<HTMLInputElement>("#asset-dependency-new"),
        dependencyRepairButton = documentValue.querySelector<HTMLButtonElement>("#asset-dependency-repair"),
        progress = documentValue.querySelector<HTMLProgressElement>("#asset-import-progress"),
        cancelButton = documentValue.querySelector<HTMLButtonElement>("#asset-import-cancel");
    const allowDuplicate = documentValue.querySelector<HTMLInputElement>("#asset-import-allow-duplicate");
    const loadButton = documentValue.querySelector<HTMLButtonElement>("#asset-load");
    const reimportButton = documentValue.querySelector<HTMLButtonElement>("#asset-reimport");
    const deletePreviewButton = documentValue.querySelector<HTMLButtonElement>("#asset-delete-preview"),
    deleteCommitButton = documentValue.querySelector<HTMLButtonElement>("#asset-delete-commit");
    const status = documentValue.querySelector<HTMLOutputElement>("#asset-status");
    const thumbnailCanvas = documentValue.querySelector<HTMLCanvasElement>("#asset-thumbnail");
    const imagePreview = documentValue.querySelector<HTMLImageElement>("#asset-image-preview") ?? documentValue.createElement("img");
    const audioPreview = documentValue.querySelector<HTMLAudioElement>("#asset-audio-preview") ?? documentValue.createElement("audio");
    const columnInputs = new Map<string, HTMLInputElement>();
    for (const name of ["name", "type", "id", "folder", "tags", "source", "validation"]) {
        const control = documentValue.querySelector<HTMLInputElement>(`#asset-column-${name}`);
        if (control === null)
            throw new Error("asset library column controls are missing");
        columnInputs.set(name, control);
    }
    if (input === null || select === null || browser === null || search === null || collection === null || folderScope === null
        || typeFilter === null || sourceFilter === null
        || sort === null || view === null || smartCollection === null || smartCollectionName === null
        || smartCollectionSave === null || smartCollectionUpdate === null || smartCollectionRename === null
        || smartCollectionDuplicate === null || smartCollectionDelete === null || smartCollectionReset === null
        || smartCollectionStatus === null || selectionBar === null || selectionCount === null || selectionMove === null
        || selectionTag === null
        || selectionFavorite === null || selectionTrash === null || selectionValidate === null || selectionReimport === null
        || selectionExport === null || selectionPackage === null || reimportFiles === null || selectionCopy === null
        || selectionAllMatching === null
        || selectionVisible === null || selectionClear === null || bulkReview === null || bulkReviewTitle === null
        || bulkReviewSummary === null || bulkReviewDetails === null || bulkReviewApply === null || bulkReviewCancel === null
        || tagInput === null || tagButton === null || folderInput === null
        || folderButton === null || favoriteButton === null || trashButton === null || showTrash === null || dependencies === null
        || identityName === null || identityType === null || identityValidation === null || identityId === null
        || identitySource === null || copyIdButton === null
        || dependencyOld === null || dependencyNew === null || dependencyRepairButton === null
        || progress === null || cancelButton === null || allowDuplicate === null || loadButton === null || reimportButton === null
        || deletePreviewButton === null || deleteCommitButton === null || status === null || thumbnailCanvas === null) {
        throw new Error("asset library controls are missing");
    }
    const thumbnailContext = thumbnailCanvas.getContext("2d");
    if (thumbnailContext === null)
        throw new Error("asset thumbnail canvas is unavailable");
    if (collection.value === "")
        collection.value = "all";
    if (folderScope.value === "")
        folderScope.value = "all";
    if (typeFilter.value === "")
        typeFilter.value = "all";
    if (sourceFilter.value === "")
        sourceFilter.value = "all";
    if (sort.value === "")
        sort.value = "name";
    if (view.value === "")
        view.value = "grid";
    const residency = createAssetResidencyManager(128, 3145728, 4194304, 8);
    const platform = documentValue.createElement("select"),
    compression = documentValue.createElement("select"), appendOption = (select: HTMLSelectElement, label: string, value: string): void => {
        const option = documentValue.createElement("option");
        option.textContent = label;
        option.value = value;
        select.append(option);
    };
    for (const name of ["safe", "balanced", "showcase"])
        appendOption(platform, `Platform: ${name}`, name);
    for (const name of ["none", "rle"])
        appendOption(compression, `Compression: ${name}`, name);
    status.before(platform, compression);
    const bulkPrefix = documentValue.createElement("input"), bulkFolder
    = documentValue.createElement("input"), bulkStatus = documentValue.createElement("select"), bulkApply = documentValue.createElement("button");
    bulkPrefix.placeholder = "Bulk rename prefix";
    bulkFolder.placeholder = "Bulk move folder";
    for (const name of ["clean", "modified", "conflict"])
        appendOption(bulkStatus, `Source: ${name}`, name);
    bulkApply.type = "button";
    bulkApply.textContent = "Apply to filtered assets";
    status.before(bulkPrefix, bulkFolder, bulkStatus, bulkApply);
    const listeners: Array<readonly [
        EventTarget,
        string,
        EventListener
    ]> = [];
    const state: AssetLibraryState = { manager, input, select, browser, search, collection, folderScope,
        typeFilter, sourceFilter, sort, view, columnInputs, smartCollection, smartCollectionName, smartCollectionSave,
        smartCollectionUpdate, smartCollectionRename, smartCollectionDuplicate, smartCollectionDelete,
        smartCollectionReset, smartCollectionStatus, selectionBar, selectionCount, selectionMove, selectionTag, selectionFavorite,
        selectionTrash, selectionValidate, selectionReimport, selectionExport, selectionPackage, reimportFiles, selectionCopy, selectionClear,
        selectionAllMatching, selectionVisible, bulkReview, bulkReviewTitle, bulkReviewSummary, bulkReviewDetails,
        bulkReviewApply, bulkReviewCancel,
        tagInput, tagButton, folderInput, folderButton,
        favoriteButton, trashButton, showTrash, dependencies, importStatus, recipe, provenance, usages, problems, metadataSummary,
        identityName, identityType, identityValidation, identityId,
        identitySource, copyIdButton,
        dependencyOld, dependencyNew, dependencyRepairButton, progress, cancelButton, allowDuplicate,
        loadButton, reimportButton, deletePreviewButton, deleteCommitButton, status, thumbnailCanvas, thumbnailContext,
        imagePreview, audioPreview, mediaPreviewAssetId: "", mediaPreviewUrl: "",
        residency, thumbnails: new Map(), idProvider, digest, activate, importer,
        listeners, selectedAssetId: "", selectedAssetIds: new Set(), selectionAnchor: "", selectionMode: "explicit",
        selectionQueryDigest: "", selectionCatalogGeneration: -1, reimportIntent: false,
        operation: 0, busy: false, closed: false,
        selectionPublisher: null, tags: new Map(), sourceNames: new Map(), folders: new Map(), favorites: new Set(), supplemental: new Map(),
        trashed: new Set(), batchCanceled: false, deletionPreview: null,
        cache: createAssetDerivedCache(268435456), validationEvidence: createAssetValidationEvidenceAuthority(), platform, compression,
        aliases: new Map(), sourceStatuses: new Map(), smartCollections: createAssetSmartCollectionAuthority(),
        organizationRevision: 0, previewOperation: 0, activePreviewId: "", activePreviewKind: "", selectionPreviews: new Map(),
        contentPreviews: new Map(), reimportCandidates: new Map(), exportPlans: new Map() };
    let facade: AssetLibraryUi;
    facade = Object.freeze(Object.defineProperties({}, {
        selectedAssetId: { enumerable: true, get: () => state.closed ? "" : state.selectedAssetId },
        selectedAssetIds: { enumerable: true, get: () => state.closed ? Object.freeze([]) : Object.freeze([...state.selectedAssetIds].sort()) },
        busy: { enumerable: true, get: () => !state.closed && state.busy },
        closed: { enumerable: true, get: () => state.closed },
    })) as AssetLibraryUi;
    libraryStates.set(facade, state);
    const onSelection = (() => {
        clearAssetBulkReview(state);
        state.selectionMode = "explicit";
        state.selectedAssetId = state.select.value;
        state.selectedAssetIds.clear();
        if (state.selectedAssetId.length > 0)
            state.selectedAssetIds.add(state.selectedAssetId);
        state.selectionAnchor = state.selectedAssetId;
        state.deletionPreview = null;
        if (state.thumbnails.has(state.selectedAssetId))
            touchAssetResident(state.residency, state.selectedAssetId, "cpu");
        refreshAssetLibraryUi(state);
        const selected = readAssetImportSnapshot(state.manager).records.find(record => record.assetId === state.selectedAssetId);
        if (selected !== undefined)
            state.selectionPublisher?.(selected.assetId, selected.displayName);
    }) as EventListener;
    const onCopyId = (() => {
        if (state.selectedAssetId.length === 0)
            return;
        const copied = state.selectedAssetId;
        if (globalThis.navigator?.clipboard !== undefined)
            void globalThis.navigator.clipboard.writeText(copied).catch(() => undefined);
        state.status.textContent = `Copied Asset ID · ${copied}`;
    }) as EventListener;
    const onInput = (() => {
        const files = state.input.files === null ? [] : Array.from(state.input.files);
        if (files.length > 0)
            void importAssetLibraryFiles(facade, Object.freeze(files), state.reimportIntent).catch(() => undefined);
        state.reimportIntent = false;
        state.input.value = "";
    }) as EventListener;
    const onLoad = (() => {
        if (state.busy || state.selectedAssetId.length === 0)
            return;
        state.busy = true;
        refreshAssetLibraryUi(state);
        const operation = ++state.operation;
        const snapshot = readAssetImportSnapshot(state.manager), selected = snapshot.records.find((item) => item.assetId === state.selectedAssetId);
        if (selected === undefined) {
            state.busy = false;
            refreshAssetLibraryUi(state);
            return;
        }
        state.status.textContent = `Loading ${selected.displayName}…`;
        void state.activate(copyImportedAssetSource(state.manager, selected.assetId), selected.displayName, selected.assetId).then(() => {
            if (!state.closed && operation === state.operation)
                state.status.textContent = `${selected.displayName} loaded.`;
        }, (error: unknown) => {
            if (!state.closed && operation === state.operation)
                state.status.textContent = `Load failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }).finally(() => {
            if (!state.closed && operation === state.operation) {
                state.busy = false;
                refreshAssetLibraryUi(state);
            }
        });
    }) as EventListener;
    const onReimport = (() => {
        if (state.busy || state.selectedAssetId.length === 0)
            return;
        state.reimportIntent = true;
        state.input.click();
    }) as EventListener;
    const onSearch = (() => { clearAssetBulkReview(state); refreshAssetLibraryUi(state); }) as EventListener;
    const onTags = (() => {
        try {
            setAssetLibraryTags(facade, state.selectedAssetId, Object.freeze(state.tagInput.value.split(",").map(value => value.trim()).filter(Boolean)));
        }
        catch (error) {
            state.status.textContent = `Tags rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }) as EventListener;
    const onFolder = (() => {
        try {
            setAssetLibraryOrganization(facade, state.selectedAssetId,
            state.folderInput.value.trim() || null, state.favorites.has(state.selectedAssetId), state.trashed.has(state.selectedAssetId));
        }
        catch (error) {
            state.status.textContent = `Folder rejected: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }) as EventListener;
    const onFavorite = (() => {
        try {
            setAssetLibraryOrganization(facade, state.selectedAssetId,
            state.folders.get(state.selectedAssetId) ?? null, !state.favorites.has(state.selectedAssetId), state.trashed.has(state.selectedAssetId));
        }
        catch (error) {
            state.status.textContent = error instanceof Error
                ? error.message : "Favorite update failed";
        }
    }) as EventListener;
    const onTrash = (() => {
        try {
            setAssetLibraryOrganization(facade, state.selectedAssetId,
            state.folders.get(state.selectedAssetId) ?? null, state.favorites.has(state.selectedAssetId), !state.trashed.has(state.selectedAssetId));
        }
        catch (error) {
            state.status.textContent = error instanceof Error
                ? error.message : "Trash update failed";
        }
    }) as EventListener;
    const onCancel = (() => cancelAssetLibraryImport(facade)) as EventListener;
    const onDependencyRepair = (() => {
        void repairAssetLibraryDependency(facade, dependencyOld.value, dependencyNew.value).catch(error => {
            if (!state.closed)
                state.status.textContent = `Dependency repair failed: ${error instanceof Error ? error.message : "unknown error"}`;
        });
    }) as EventListener;
    const onDeletePreview = (() => {
        const preview = previewAssetLibraryDeletion(facade);
        const ready = "Delete preview ready · press Delete asset to confirm";
        state.status.textContent = preview.blocked
            ? `Delete blocked by ${preview.dependentAssetIds.length} dependent assets` : ready;
    }) as EventListener;
    const onDeleteCommit = (() => {
        try {
            commitAssetLibraryDeletion(facade);
        }
        catch (error) {
            state.status.textContent = `Delete failed: ${error instanceof Error ? error.message : "unknown error"}`;
        }
    }) as EventListener;
    const onBulk = (() => {
        try {
            const ids = Object.freeze(Array.from(state.select.options, option => option.value));
            const receipt = applyAssetLibraryBulkOperation(facade,
            ids, bulkPrefix.value, bulkFolder.value.trim() || null, bulkStatus.value as "clean" | "modified" | "conflict");
            state.status.textContent = `${receipt.assetIds.length} asset(s) renamed/moved · ${receipt.sourceStatus}.`;
        }
        catch (error) {
            state.status.textContent = error instanceof Error ? error.message : "Bulk operation failed";
        }
    }) as EventListener;
    const selectedIds = (): readonly string[] => Object.freeze([...state.selectedAssetIds].sort());
    const showSelectionPreview = (request: Readonly<{
        action: "move" | "favorite" | "trash" | "tag";
        folder: string | null;
        enabled: boolean | null;
        tags: readonly string[] | null;
    }>, title: string): void => {
        try {
            const preview = previewAssetLibrarySelectionOperation(facade, selectedIds(), request);
            state.activePreviewId = preview.previewId;
            state.activePreviewKind = "metadata";
            state.bulkReview.hidden = false;
            state.bulkReviewDetails.replaceChildren();
            state.bulkReviewTitle.textContent = title;
            state.bulkReviewSummary.textContent = `${preview.readyIds.length} ready · ${preview.unchangedIds.length} already in this state. `
                + "Asset IDs and references will not change.";
            state.bulkReviewApply.textContent = `Apply to ${preview.readyIds.length} ready asset${preview.readyIds.length === 1 ? "" : "s"}`;
            state.bulkReviewApply.disabled = preview.readyIds.length === 0;
        }
        catch (error) {
            state.status.textContent = error instanceof Error ? error.message : "Bulk review failed";
        }
    };
    const onSelectionMove = (() => showSelectionPreview(Object.freeze({ action: "move",
        folder: folderInput.value.trim() || null, enabled: null, tags: null }), `Move ${state.selectedAssetIds.size} assets`)) as EventListener;
    const onSelectionTag = (() => showSelectionPreview(Object.freeze({ action: "tag", folder: null, enabled: null,
        tags: Object.freeze(tagInput
            .value.split(",").map(value => value.trim()).filter(Boolean)) }), `Tag ${state.selectedAssetIds.size} assets`)) as EventListener;
    const onSelectionFavorite = (() => showSelectionPreview(Object.freeze({
        action: "favorite", folder: null, enabled: true, tags: null
    }), `Favorite ${state.selectedAssetIds.size} assets`)) as EventListener;
    const onSelectionTrash = (() => showSelectionPreview(Object.freeze({
        action: "trash", folder: null, enabled: true, tags: null
    }), `Move ${state.selectedAssetIds.size} assets to recoverable trash`)) as EventListener;
    const showContentPreview = (preview: AssetLibraryContentPreview, title: string, kind: "validate" | "export" | "reimport"): void => {
        state.bulkReviewDetails.replaceChildren();
        state.contentPreviews.set(preview.previewId, preview);
        state.activePreviewId = preview.previewId;
        state.activePreviewKind = kind;
        state.bulkReview.hidden = false;
        state.bulkReviewTitle.textContent = title;
        state.bulkReviewSummary.textContent = `${preview.readyIds.length} ready · ${preview.unchangedIds.length} unchanged · `
            + `${preview.requiresReview.length} need review · ${preview.skipped.length} skipped · ${preview.blocked.length} blocked.`;
        for (const [label, reasons] of [["Needs review", preview.requiresReview], ["Skipped", preview.skipped],
            ["Blocked", preview.blocked]] as const)
            for (const reason of reasons) {
                const item = documentValue.createElement("li");
                item.textContent = `${label} · ${reason.assetId} · ${reason.message}`;
                state.bulkReviewDetails.append(item);
            }
        state.bulkReviewApply.textContent = kind === "validate" ? `Validate ${preview.readyIds.length} ready assets`
            : kind === "export" ? `Download ${preview.readyIds.length} selected files`
                : `Reimport ${preview.readyIds.length} ready assets`;
        state.bulkReviewApply.disabled = preview.readyIds.length === 0 || preview.blocked.length > 0 || preview.requiresReview.length > 0;
    };
    const onSelectionValidate = (() => {
        try {
            clearAssetBulkReview(state);
            const preview = previewAssetLibraryContentOperation(facade, selectedIds(), "validate");
            showContentPreview(preview, `Validate ${preview.requestedIds.length} assets`, "validate");
        }
        catch (error) {
            state.status.textContent = error instanceof Error ? error.message : "Validation review failed";
        }
    }) as EventListener;
    const onSelectionExport = (() => {
        try {
            clearAssetBulkReview(state);
            const preview = previewAssetLibraryContentOperation(facade, selectedIds(), "export");
            showContentPreview(preview, `Export ${preview.requestedIds.length} selected source files`, "export");
        }
        catch (error) {
            state.status.textContent = error instanceof Error ? error.message : "Export review failed";
        }
    }) as EventListener;
    const onSelectionPackage = (() => {
        try {
            clearAssetBulkReview(state);
            const plan = previewAssetLibraryPackageExport(facade, selectedIds(), "include-required", 268435456);
            state.activePreviewId = plan.planId;
            state.activePreviewKind = "package";
            state.bulkReview.hidden = false;
            state.bulkReviewTitle.textContent = `Export package for ${plan.selectedAssetIds.length} selected assets`;
            state.bulkReviewSummary.textContent = `${plan.records.length} assets will be packaged · `
                + `${plan.records.length - plan.selectedAssetIds.length} required dependencies included · deterministic and self-contained.`;
            state.bulkReviewDetails.replaceChildren();
            for (const record of plan.records) {
                const item = documentValue.createElement("li");
                item.textContent = `${record.selected ? "Selected" : "Required dependency"} · ${record.assetId} · ${record.displayName}`;
                state.bulkReviewDetails.append(item);
            }
            state.bulkReviewApply.textContent = `Download package with ${plan.records.length} assets`;
            state.bulkReviewApply.disabled = !plan.selfContained;
        }
        catch (error) {
            state.status.textContent = error instanceof Error ? error.message : "Package review failed";
        }
    }) as EventListener;
    const onSelectionReimport = (() => {
        if (state.selectedAssetIds.size > 0 && !state.busy) {
            reimportFiles.value = "";
            reimportFiles.click();
        }
    }) as EventListener;
    const onReimportFiles = (() => {
        const files = reimportFiles.files === null ? [] : Array.from(reimportFiles.files), selected = selectedIds();
        reimportFiles.value = "";
        if (files.length === 0)
            return;
        state.busy = true;
        refreshAssetLibraryUi(state);
        state.status.textContent = `Reading ${files.length} replacement file(s)…`;
        void Promise.all(files.map(async (file, index) => Object.freeze({ file,
            fileId: `replacement-${String(index + 1).padStart(4, "0")}`, bytes: new Uint8Array(await file.arrayBuffer()) }))).then(owned => {
            if (state.closed)
                return;
            const snapshot = readAssetImportSnapshot(state.manager), selectedSet = new Set(selected), targets = Object.freeze(snapshot.records
                .filter(record => selectedSet.has(record.assetId)).map(record => Object.freeze({ assetId: record.assetId,
                displayName: record.displayName, kind: record.kind, sourceName: state.sourceNames.get(record.assetId) ?? null })));
            const plan = matchAssetReimportFiles(targets, Object.freeze(owned.map(value => Object.freeze({ fileId: value.fileId,
                name: value.file.name, mime: value.file.type, byteLength: value.bytes.byteLength,
                embeddedAssetId: readEmbeddedAxiomAssetId(value.bytes) }))));
            clearAssetBulkReview(state);
            state.bulkReview.hidden = false;
            state.bulkReviewTitle.textContent = `Match ${files.length} replacement file(s)`;
            state.bulkReviewSummary.textContent = `${plan.readyAssetIds.length} exact matches · ${plan.reviewFileIds.length} need confirmation · `
                + `${plan.unmatchedFileIds.length} unmatched · ${plan.blockedFileIds.length} blocked.`;
            for (const match of plan.matches) {
                const item = documentValue.createElement("li");
                item.textContent = `${match.fileId} · ${match.assetId ?? "No Asset ID"} · ${match.message}`;
                state.bulkReviewDetails.append(item);
            }
            if (plan.readyAssetIds.length !== selected.length || plan.reviewFileIds.length + plan.unmatchedFileIds.length
                + plan.blockedFileIds.length > 0) {
                state.bulkReviewApply.disabled = true;
                state.bulkReviewApply.textContent = "Resolve file matches before reimporting";
                state.status.textContent = "Replacement files need review. No assets were changed.";
                return;
            }
            const byFile = new Map<string, Uint8Array>(owned.map(value => [value.fileId, value.bytes] as const)), candidates = Object.freeze(plan.matches
                .filter(match => match.disposition === "ready").map(match => Object.freeze({ assetId: match.assetId!,
                sourceBytes: byFile.get(match.fileId)! })));
            const preview = previewAssetLibraryReimport(facade, candidates);
            showContentPreview(preview, `Reimport ${preview.requestedIds.length} assets`, "reimport");
            const differences = copyAssetLibraryReimportDifferences(facade, preview.previewId);
            state.bulkReviewSummary.textContent += " Existing validated versions remain active until each replacement passes. Asset IDs are preserved.";
            for (const difference of differences) {
                const item
                = documentValue.createElement("li"), delta = (label: string, before: number, after: number): string => `${label} ${before} → ${after}`;
                item.textContent = `${difference.displayName} · Asset ID ${difference.assetId} · `
                    + [delta("Meshes", difference.meshCountBefore, difference.meshCountAfter),
                        delta("Materials", difference.materialCountBefore, difference.materialCountAfter),
                        delta("Skeletons", difference.skeletonCountBefore, difference.skeletonCountAfter),
                        delta("Animations", difference.animationCountBefore, difference.animationCountAfter),
                        delta("Source bytes", difference.sourceBytesBefore, difference.sourceBytesAfter)].join(" · ")
                    + ` · ${difference.dependencyIds.length} dependency link(s) preserved`;
                state.bulkReviewDetails.append(item);
            }
            const limitation = documentValue.createElement("li");
            limitation.textContent = "Not compared yet: collision, metadata, scene usages, and editor overrides. Review those separately after reimport.";
            state.bulkReviewDetails.append(limitation);
        }).catch(error => {
            if (!state.closed)
                state.status.textContent = `Replacement files could not be read: ${error instanceof Error
                    ? error.message : "unknown error"}`;
        }).finally(() => {
            if (!state.closed) {
                state.busy = false;
                refreshAssetLibraryUi(state);
            }
        });
    }) as EventListener;
    const onSelectionCopy = (() => {
        const value = selectedIds().join("\n");
        if (globalThis.navigator?.clipboard !== undefined)
            void globalThis.navigator.clipboard.writeText(value).catch(() => undefined);
        state.status.textContent = `Copied ${state.selectedAssetIds.size} Asset IDs.`;
    }) as EventListener;
    const onSelectionClear = (() => {
        clearAssetBulkReview(state);
        state.selectedAssetIds.clear();
        state.selectionAnchor = "";
        state.selectionMode = "explicit";
        if (state.selectedAssetId.length > 0)
            state.selectedAssetIds.add(state.selectedAssetId);
        refreshAssetLibraryUi(state);
    }) as EventListener;
    const onBrowserKeydown = ((event: Event) => {
        const keyboard = event as KeyboardEvent;
        if (!(keyboard.ctrlKey || keyboard.metaKey) || keyboard.key.toLocaleLowerCase() !== "a")
            return;
        keyboard.preventDefault();
        clearAssetBulkReview(state);
        const visibleIds = Array.from(state.select.options, option => option.value);
        for (const id of visibleIds)
            state.selectedAssetIds.add(id);
        state.selectionMode = "all-visible";
        if (visibleIds.length > 0) {
            state.selectedAssetId = visibleIds[0]!;
            state.selectionAnchor = visibleIds[0]!;
        }
        refreshAssetLibraryUi(state);
        state.status.textContent = `${visibleIds.length} visible asset(s) selected.`;
    }) as EventListener;
    const onSelectionAllMatching = (() => {
        clearAssetBulkReview(state);
        const result = createAssetLibraryQuerySelectionSnapshot(facade);
        state.selectedAssetIds.clear();
        for (const id of result.assetIds)
            state.selectedAssetIds.add(id);
        state.selectionMode = "all-matching";
        state.selectionQueryDigest = result.queryDigest;
        state.selectionCatalogGeneration = result.catalogGeneration;
        refreshAssetLibraryUi(state);
        state.status.textContent = `All ${result.totalCount} matching assets selected.`;
    }) as EventListener;
    const onSelectionVisible = (() => {
        clearAssetBulkReview(state);
        const result = createAssetLibraryQuerySelectionSnapshot(facade), visible = new Set(Array.from(state.select.options, option => option.value));
        state.selectedAssetIds.clear();
        for (const id of result.assetIds)
            if (visible.has(id))
                state.selectedAssetIds.add(id);
        state.selectionMode = "all-visible";
        state.selectionQueryDigest = "";
        state.selectionCatalogGeneration = -1;
        refreshAssetLibraryUi(state);
    }) as EventListener;
    const onBulkReviewApply = (() => {
        try {
            if (state.activePreviewKind === "validate") {
                const receipt = validateAssetLibrarySelection(facade, state.activePreviewId);
                clearAssetBulkReview(state);
                state.status.textContent = `${receipt.validatedIds.length} assets passed validation · `
                    + `${receipt.excluded.length} excluded. No asset content changed.`;
            }
            else if (state.activePreviewKind === "export") {
                const receipt = exportAssetLibrarySelection(facade, state.activePreviewId);
                for (const product of receipt.products) {
                    const blob = new Blob([product.bytes.slice().buffer as ArrayBuffer], { type:
                    "application/octet-stream" }), link = documentValue.createElement("a"), url = URL.createObjectURL(blob), safe = product.displayName
                        .normalize("NFC").replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/gu, "") || "asset";
                    link.href = url;
                    link.download = `${safe}-${product.assetId}.glb`;
                    link.click();
                    URL.revokeObjectURL(url);
                }
                clearAssetBulkReview(state);
                state.status.textContent = `${receipt.products.length} selected source file download(s) requested. `
                    + "This is not a standalone game or dependency-complete package.";
            }
            else if (state.activePreviewKind === "package") {
                const planId = state.activePreviewId;
                state.busy = true;
                state.bulkReviewApply.disabled = true;
                state.status.textContent = "Verifying sources and preparing the reviewed Asset package…";
                void exportAssetLibraryPackage(facade, planId).then(receipt => {
                    if (!state.closed) {
                        const blob = new Blob([receipt.bytes.slice().buffer as ArrayBuffer],
                        { type: "application/octet-stream" }), link = documentValue.createElement("a"), url = URL.createObjectURL(blob);
                        link.href = url;
                        link.download = `axiom-assets-${receipt.planId.slice(-16)}.axiom-assets`;
                        link.click();
                        URL.revokeObjectURL(url);
                        clearAssetBulkReview(state);
                        state.status.textContent = `Verified self-contained source package prepared for ${receipt.packagedAssetIds.length} assets. `
                            + "It is not a standalone game; provenance, licenses, and package import remain separate requirements.";
                    }
                }, error => {
                    if (!state.closed)
                        state.status.textContent = error instanceof Error ? error.message : "Package export failed";
                })
                    .finally(() => {
                    if (!state.closed) {
                        state.busy = false;
                        refreshAssetLibraryUi(state);
                    }
                });
            }
            else if (state.activePreviewKind === "reimport") {
                const previewId = state.activePreviewId;
                state.busy = true;
                state.bulkReviewApply.disabled = true;
                state.status.textContent = "Validating and publishing reviewed replacements…";
                void applyAssetLibraryReimport(facade, previewId).then(receipt => {
                    if (!state.closed) {
                        clearAssetBulkReview(state);
                        state.status.textContent = `${receipt.changedIds.length} replacements published · `
                            + `${receipt.failed.length} failed and retain their previous validated versions · ${receipt.excluded.length} excluded.`;
                    }
                }, error => {
                    if (!state.closed)
                        state.status.textContent = error instanceof Error ? error.message : "Reimport failed";
                })
                    .finally(() => {
                    if (!state.closed) {
                        state.busy = false;
                        refreshAssetLibraryUi(state);
                    }
                });
            }
            else {
                const receipt = applyAssetLibrarySelectionOperation(facade, state.activePreviewId);
                clearAssetBulkReview(state);
                state.status.textContent = `${receipt.changedIds.length} assets updated · `
                    + `${receipt.unchangedIds.length} already in the requested state.`;
            }
        }
        catch (error) {
            state.status.textContent = error instanceof Error ? error.message : "Bulk apply failed";
        }
    }) as EventListener;
    const onBulkReviewCancel = (() => {
        clearAssetBulkReview(state);
        state.status.textContent = "Bulk action canceled. Assets were unchanged.";
    }) as EventListener;
    const onColumnChange = ((event: Event) => {
        const typeVisible = state.columnInputs.get("type")?.checked ?? false, validationVisible = state.columnInputs.get("validation")?.checked ?? false;
        if (!typeVisible && !validationVisible) {
            (event.currentTarget as HTMLInputElement).checked = true;
            state.status.textContent = "Keep Type or Validation visible with Name.";
        }
        refreshAssetLibraryUi(state);
    }) as EventListener;
    const selectedSmartCollection = (): AssetSmartCollection | undefined => copyAssetSmartCollectionSnapshot(state.smartCollections)
        .collections.find(value => value.collectionId === state.smartCollection.value);
    const onSmartCollectionOpen = (() => {
        const selected = selectedSmartCollection();
        if (selected === undefined) {
            state.smartCollectionName.value = "";
            refreshAssetSmartCollectionControls(state);
            return;
        }
        state.smartCollectionName.value = selected.name;
        applyAssetSmartCollectionQuery(state, selected.query);
        refreshAssetLibraryUi(state);
        refreshAssetSmartCollectionControls(state);
        state.smartCollectionStatus.textContent = `${selected.name} opened.`;
    }) as EventListener;
    const smartAction = (action: () => AssetSmartCollectionReceipt, message: (receipt: AssetSmartCollectionReceipt) => string): void => {
        try {
            const receipt = action();
            refreshAssetSmartCollectionControls(state);
            refreshAssetLibraryUi(state);
            state.smartCollection.value = receipt.collectionId;
            refreshAssetSmartCollectionControls(state);
            state.smartCollectionStatus.textContent = message(receipt);
        }
        catch (error) {
            state.smartCollectionStatus.textContent = error instanceof Error ? error.message : "Saved search failed.";
        }
    };
    const onSmartCollectionSave = (() => smartAction(() => requestAssetLibrarySmartCollection(facade, Object.freeze({
        action: "create", collection: Object.freeze({ collectionId: createAssetSmartCollectionId(state),
            name: state.smartCollectionName.value.trim(), query: currentAssetSmartCollectionQuery(state) })
    })), receipt => `${receipt.collection?.name ?? "Search"} saved.`)) as EventListener;
    const onSmartCollectionUpdate = (() => smartAction(() => requestAssetLibrarySmartCollection(facade, Object.freeze({
        action: "replace-query", collectionId: state.smartCollection.value, query: currentAssetSmartCollectionQuery(state)
    })), receipt => `${receipt.collection?.name ?? "Search"} updated.`)) as EventListener;
    const onSmartCollectionRename = (() => smartAction(() => requestAssetLibrarySmartCollection(facade, Object.freeze({
        action: "rename", collectionId: state.smartCollection.value, name: state.smartCollectionName.value.trim()
    })), receipt => `${receipt.collection?.name ?? "Search"} renamed.`)) as EventListener;
    const onSmartCollectionDuplicate = (() => smartAction(() => requestAssetLibrarySmartCollection(facade, Object.freeze({
        action: "duplicate", collectionId: state.smartCollection.value, newCollectionId: createAssetSmartCollectionId(state),
        name: state.smartCollectionName.value.trim()
    })), receipt => `${receipt.collection?.name ?? "Search"} duplicated.`)) as EventListener;
    const onSmartCollectionDelete = (() => smartAction(() => requestAssetLibrarySmartCollection(facade, Object.freeze({
        action: "delete", collectionId: state.smartCollection.value
    })), () => "Saved search deleted. Assets were unchanged.")) as EventListener;
    const onSmartCollectionReset = (() => {
        const selected = selectedSmartCollection();
        if (selected === undefined)
            return;
        applyAssetSmartCollectionQuery(state, selected.query);
        refreshAssetLibraryUi(state);
        state.smartCollectionStatus.textContent = `${selected.name} restored.`;
    }) as EventListener;
    for (const binding of [[select, "change", onSelection], [copyIdButton, "click", onCopyId],
        [input, "change", onInput], [loadButton, "click", onLoad],
        [reimportButton, "click", onReimport], [search, "input", onSearch], [collection, "change", onSearch],
        [folderScope, "change", onSearch], [typeFilter, "change", onSearch],
        [sourceFilter, "change", onSearch], [sort, "change", onSearch], [view, "change", onSearch], [showTrash, "change", onSearch],
        [tagButton, "click", onTags], [folderButton, "click", onFolder], [favoriteButton, "click", onFavorite],
        [trashButton, "click", onTrash],
        [cancelButton, "click", onCancel], [dependencyRepairButton, "click", onDependencyRepair],
        [deletePreviewButton, "click", onDeletePreview],
        [deleteCommitButton, "click", onDeleteCommit], [bulkApply, "click", onBulk],
        [selectionMove, "click", onSelectionMove], [selectionTag, "click", onSelectionTag],
        [selectionFavorite, "click", onSelectionFavorite],
        [selectionTrash, "click", onSelectionTrash], [selectionValidate, "click", onSelectionValidate],
        [selectionReimport, "click", onSelectionReimport], [selectionExport, "click", onSelectionExport],
        [selectionPackage, "click", onSelectionPackage],
        [reimportFiles, "change", onReimportFiles], [selectionCopy, "click", onSelectionCopy],
        [selectionClear, "click", onSelectionClear], [selectionAllMatching, "click", onSelectionAllMatching],
        [selectionVisible, "click", onSelectionVisible], [browser, "keydown", onBrowserKeydown],
        [smartCollection, "change", onSmartCollectionOpen], [smartCollectionSave, "click", onSmartCollectionSave],
        [smartCollectionUpdate, "click", onSmartCollectionUpdate], [smartCollectionRename, "click", onSmartCollectionRename],
        [smartCollectionDuplicate, "click", onSmartCollectionDuplicate], [smartCollectionDelete, "click", onSmartCollectionDelete],
        [smartCollectionReset, "click", onSmartCollectionReset], [bulkReviewApply, "click", onBulkReviewApply],
        [bulkReviewCancel, "click", onBulkReviewCancel]] as const) {
        binding[0].addEventListener(binding[1], binding[2]);
        listeners.push(binding);
    }
    for (const control of columnInputs.values()) {
        control.addEventListener("change", onColumnChange);
        listeners.push([control, "change", onColumnChange]);
    }
    refreshAssetLibraryUi(state);
    refreshAssetSmartCollectionControls(state);
    status.textContent = "Asset library ready.";
    return facade;
}
/** AX-APP-238 */
export function setAssetLibrarySelectionPublisher(ui: AssetLibraryUi, publisher: ((assetId: string, displayName: string) => void) | null): void {
    const state = requireAssetLibraryUi(ui);
    if (publisher !== null && typeof publisher !== "function")
        throw new TypeError("asset selection publisher is invalid");
    state.selectionPublisher = publisher;
}
/** AX-APP-590 */
export function setAssetLibrarySupplementalMetadata(ui: AssetLibraryUi, input: AssetSupplementalMetadata): void {
    const state = requireAssetLibraryUi(ui), record = createAssetSupplementalMetadata(input);
    if (!readAssetImportSnapshot(state.manager).records.some(asset => asset.assetId === record.assetId))
        throw new RangeError("Supplemental metadata Asset ID is missing");
    state.supplemental.set(record.assetId, record);
    refreshAssetLibraryUi(state);
}
/** AX-APP-591 */
export function copyAssetLibrarySupplementalMetadata(ui: AssetLibraryUi): readonly AssetSupplementalMetadata[] {
    const state = requireAssetLibraryUi(ui);
    return Object.freeze([...state.supplemental.values()].sort((a, b) => a.assetId.localeCompare(b.assetId)));
}
/** AX-APP-592 */
export function replaceAssetLibrarySupplementalMetadata(ui: AssetLibraryUi,
input: readonly AssetSupplementalMetadata[]): void {
    const state = requireAssetLibraryUi(ui), assets = new Set(readAssetImportSnapshot(state.manager).records.map(value => value.assetId));
    if (!Array.isArray(input) || !Object.isFrozen(input)) throw new RangeError("Supplemental metadata replacement is invalid");
    const records = input.map(createAssetSupplementalMetadata);
    if (records.some(record => !assets.has(record.assetId)) || new Set(records.map(record => record.assetId)).size !== records.length)
        throw new RangeError("Supplemental metadata references a missing Asset");
    state.supplemental.clear();
    for (const record of records) state.supplemental.set(record.assetId, record);
    refreshAssetLibraryUi(state);
}
/** AX-APP-050 */
export async function importAssetLibraryFile(ui: AssetLibraryUi, file: File, reimportSelected: boolean): Promise<AssetLibraryImportReceipt> {
    const state = requireAssetLibraryUi(ui);
    if (state.busy || typeof reimportSelected !== "boolean")
        throw new TypeError("asset library is busy or import mode is invalid");
    if (!(file instanceof File) || file.name.length < 5 || file.name.length > 255
        || !Number.isInteger(file.size) || file.size < 4 || file.size > 268435456) {
        throw new TypeError("asset library file is invalid");
    }
    const selected = state.selectedAssetId;
    if (reimportSelected && selected.length === 0)
        throw new RangeError("no asset is selected for reimport");
    const assetId = reimportSelected ? selected : state.idProvider();
    if (typeof assetId !== "string" || !ASSET_ID_PATTERN.test(assetId))
        throw new RangeError("asset ID provider returned invalid identity");
    state.busy = true;
    state.progress.value = 1;
    refreshAssetLibraryUi(state);
    const operation = ++state.operation;
    state.status.textContent = `${reimportSelected ? "Reimporting" : "Importing"} ${file.name}…`;
    try {
        const buffer = await file.arrayBuffer();
        if (buffer.byteLength !== file.size)
            throw new RangeError("asset file length changed while reading");
        const bytes = new Uint8Array(buffer);
        const description = describeAssetSourceImport(file.name, file.type, bytes), displayName = description.displayName;
        if (reimportSelected) {
            const prior = readAssetImportSnapshot(state.manager).records.find(record => record.assetId === assetId);
            if (prior === undefined || prior.kind !== description.kind)
                throw new TypeError("Reimport source type must match the selected Asset");
        }
        state.progress.value = 2;
        if (!reimportSelected) {
            const duplicates = await findDuplicateAssetSources(state.manager, bytes, state.digest);
            if (duplicates.length > 0 && !state.allowDuplicate.checked)
                throw new Error(`Duplicate source matches ${duplicates.join(", ")}; enable Allow duplicate to import intentionally`);
        }
        const request = Object.freeze({ assetId, displayName, kind: description.kind, recipeHash: description.recipeHash,
            dependencyIds: Object.freeze([]) });
        const validator: AssetImportValidator = async (candidate) => {
            describeAssetSourceImport(file.name, file.type, candidate);
            if (description.format === "glb") validateGlbAssetBytes(candidate);
        };
        if (state.importer === null)
            await importAssetSource(state.manager, state.manager.generation, request, bytes, state.digest, validator);
        else
            await state.importer(state.manager.generation, request, bytes, validator);
        if (state.closed || operation !== state.operation)
            throw new TypeError("asset library closed during import");
        state.selectedAssetId = assetId;
        state.sourceNames.set(assetId, file.name);
        const record = readAssetImportSnapshot(state.manager).records.find(value => value.assetId === assetId)!;
        const recipe = compileAssetVariantRecipe(state.platform.value as "safe" | "balanced" | "showcase", state.compression.value as "none" | "rle");
        const cacheReceipt = putAssetDerivedCache(state.cache, record.sourceHash, recipe, bytes);
        refreshAssetLibraryUi(state);
        if (description.preview === "model-runtime")
            await state.activate(copyImportedAssetSource(state.manager, assetId), displayName, assetId);
        state.progress.value = 3;
        if (!state.closed && operation === state.operation)
            state.status.textContent = `${displayName} imported · ${cacheReceipt.recipe.platform}/${cacheReceipt.recipe.compression} `
                + `${cacheReceipt.artifactBytes} derived bytes · ${description.preview === "model-runtime"
                    ? "3D preview ready" : "source stored; specialized preview unavailable"}.`;
    }
    catch (error) {
        if (!state.closed && operation === state.operation)
            state.status.textContent
                = `Import failed: ${error instanceof Error ? error.message : "unknown error"}`;
        throw error;
    }
    finally {
        if (!state.closed && operation === state.operation) {
            state.busy = false;
            state.progress.value = 0;
            refreshAssetLibraryUi(state);
        }
    }
    return Object.freeze({ operation, assetId, displayName: file.name.slice(0, file.name.lastIndexOf(".")).normalize("NFC").trim().slice(0, 128),
        sourceByteLength: file.size, reimported: reimportSelected });
}
/** AX-APP-341 */
export async function importAssetLibraryFiles(ui: AssetLibraryUi, files: readonly File[], reimportSelected: boolean): Promise<readonly Readonly<{
    readonly name: string;
    readonly outcome: "imported" | "failed";
    readonly message: string;
}>[]> {
    const state = requireAssetLibraryUi(ui);
    if (!Array.isArray(files) || !Object.isFrozen(files) || files.length < 1 || files.length > 64
        || typeof reimportSelected !== "boolean" || reimportSelected && files.length !== 1)
        throw new RangeError("Asset import batch is invalid");
    state.batchCanceled = false;
    const receipts: Readonly<{
        readonly name: string;
        readonly outcome: "imported" | "failed";
        readonly message: string;
    }>[] = [];
    for (const file of files) {
        try {
            await importAssetLibraryFile(ui, file, reimportSelected);
            receipts.push(Object.freeze({ name: file.name,
                outcome: "imported", message: "imported and activated" }));
        }
        catch (error) {
            receipts.push(Object.freeze({ name: file.name, outcome: "failed",
                message: error instanceof Error ? error.message : "unknown error" }));
        }
        if (state.closed || state.batchCanceled)
            break;
    }
    return Object.freeze(receipts);
}
/** AX-APP-051 */
export function publishAssetLibraryThumbnail(ui:
AssetLibraryUi, assetId: string, sourcePixels: Uint8Array, sourceWidth: number, sourceHeight: number, rebuildMicroseconds: number): void {
    const state = requireAssetLibraryUi(ui);
    if (!Number.isSafeInteger(rebuildMicroseconds) || rebuildMicroseconds < 0 || rebuildMicroseconds > 3600000000
        || !readAssetImportSnapshot(state.manager).records.some((record) => record.assetId === assetId)) {
        throw new RangeError("asset thumbnail publication is invalid");
    }
    const scale = Math.min(1, 128 / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.floor(sourceWidth * scale)), height = Math.max(1, Math.floor(sourceHeight * scale));
    const candidate = createAssetThumbnail(assetId, sourcePixels, sourceWidth, sourceHeight, width, height, true);
    if (state.thumbnails.has(assetId))
        releaseAssetResident(state.residency, assetId, "cpu");
    try {
        adoptAssetResident(state.residency, Object.freeze({ assetId, stage: "cpu" as const, bytes: candidate.byteLength,
            rebuildMicroseconds, pinned: false, referenceCount: 0 }), () => {
            if (state.thumbnails.get(assetId) === candidate)
                state.thumbnails.delete(assetId);
            destroyAssetThumbnail(candidate);
        });
    }
    catch (error) {
        destroyAssetThumbnail(candidate);
        throw error;
    }
    state.thumbnails.set(assetId, candidate);
    sweepAssetResidency(state.residency);
    drawAssetLibraryThumbnail(state);
}
/** AX-APP-333 */
export function setAssetLibraryTags(ui: AssetLibraryUi, assetId: string, tags: readonly string[]): AssetLibraryMetadataReceipt {
    const state = requireAssetLibraryUi(ui);
    if (!ASSET_ID_PATTERN.test(assetId) || !readAssetImportSnapshot(state.manager).records.some(value => value.assetId === assetId)
        || !Array.isArray(tags) || !Object.isFrozen(tags) || tags.length > 32)
        throw new RangeError("Asset tags are invalid");
    const normalized = tags.map(value => value.normalize("NFC").trim().toLocaleLowerCase());
    if (normalized.some(value => !/^[a-z0-9][a-z0-9._-]{0,31}$/u.test(value)) || new Set(normalized).size !== normalized.length)
        throw new RangeError("Asset tag is invalid");
    state.tags.set(assetId, Object.freeze([...normalized].sort()));
    state.organizationRevision++;
    state.selectionPreviews.clear();
    refreshAssetLibraryUi(state);
    return Object.freeze({ assetId, tags: Object.freeze([...(state.tags.get(assetId) ?? [])]),
        folder: state.folders.get(assetId) ?? null, favorite: state.favorites.has(assetId), trashed: state.trashed.has(assetId) });
}
/** AX-APP-387 */
export function setAssetLibraryOrganization(ui:
AssetLibraryUi, assetId: string, folder: string | null, favorite: boolean, trashed: boolean): AssetLibraryMetadataReceipt {
    const state = requireAssetLibraryUi(ui);
    if (!ASSET_ID_PATTERN.test(assetId) || !readAssetImportSnapshot(state.manager).records.some(value => value.assetId === assetId)
        || folder !== null && (folder !== folder.normalize("NFC") || folder.trim() !== folder || folder.length < 1 || folder.length > 255
            || folder.split("/").some(part => !/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,63}$/u.test(part)))
        || typeof favorite !== "boolean" || typeof trashed !== "boolean")
        throw new RangeError("Asset organization is invalid");
    if (folder === null)
        state.folders.delete(assetId);
    else
        state.folders.set(assetId, folder);
    if (favorite)
        state.favorites.add(assetId);
    else
        state.favorites.delete(assetId);
    if (trashed)
        state.trashed.add(assetId);
    else
        state.trashed.delete(assetId);
    state.organizationRevision++;
    state.selectionPreviews.clear();
    refreshAssetLibraryUi(state);
    return Object.freeze({ assetId, tags: Object.freeze([...(state.tags.get(assetId) ?? [])]), folder,
        favorite: state.favorites.has(assetId), trashed: state.trashed.has(assetId) });
}
/** AX-APP-334 */
export function copyAssetLibrarySelectionDetails(ui: AssetLibraryUi): Readonly<{
    readonly assetId: string;
    readonly tags: readonly string[];
    readonly dependencyIds: readonly string[];
}> | null {
    const state = requireAssetLibraryUi(ui), record = readAssetImportSnapshot(state.manager).records
        .find(value => value.assetId === state.selectedAssetId);
    return record === undefined ? null : Object.freeze({ assetId: record.assetId,
        tags: Object.freeze([...(state.tags.get(record.assetId) ?? [])]), dependencyIds: Object.freeze([...record.dependencyIds]) });
}
/** AX-APP-335 */
export function cancelAssetLibraryImport(ui: AssetLibraryUi): void {
    const state = requireAssetLibraryUi(ui);
    if (!state.busy)
        return;
    state.operation += 1;
    state.busy = false;
    state.batchCanceled = true;
    state.progress.value = 0;
    state.input.value = "";
    state.reimportIntent = false;
    state.status.textContent = "Import cancelled.";
    refreshAssetLibraryUi(state);
}
/** AX-APP-336 */
export function copyAssetLibrarySourceName(ui: AssetLibraryUi, assetId: string): string | null {
    const state = requireAssetLibraryUi(ui);
    if (!ASSET_ID_PATTERN.test(assetId))
        throw new RangeError("Asset source identity is invalid");
    return state.sourceNames.get(assetId) ?? null;
}
/** AX-APP-344 */
export function copyAssetLibraryMetadata(ui: AssetLibraryUi): readonly AssetEditorMetadata[] {
    const state = requireAssetLibraryUi(ui), ids = readAssetImportSnapshot(state.manager).records.map(value => value.assetId).sort();
    return Object.freeze(ids.map(assetId => Object.freeze({ assetId, tags: Object.freeze([...(state.tags.get(assetId) ?? [])]),
        sourceName: state.sourceNames.get(assetId) ?? null, folder: state.folders.get(assetId) ?? null,
        favorite: state.favorites.has(assetId), trashed: state.trashed.has(assetId) })));
}
/** AX-APP-345 */
export function replaceAssetLibraryMetadata(ui: AssetLibraryUi, values: readonly AssetEditorMetadata[]): void {
    const state = requireAssetLibraryUi(ui), assets = new Set(readAssetImportSnapshot(state.manager).records.map(value => value.assetId));
    if (!Array.isArray(values) || !Object.isFrozen(values) || values.some(value => !assets.has(value.assetId)))
        throw new RangeError("Asset library metadata replacement is invalid");
    const tags = new Map<string, readonly string[]>(), sources = new Map<string, string>(), folders = new Map<string, string>();
    const favorites = new Set<string>(), trashed = new Set<string>();
    for (const value of values) {
        tags.set(value.assetId, Object.freeze([...value.tags]));
        if (value.sourceName !== null)
            sources.set(value.assetId, value.sourceName);
        if (value.folder !== null)
            folders.set(value.assetId, value.folder);
        if (value.favorite)
            favorites.add(value.assetId);
        if (value.trashed)
            trashed.add(value.assetId);
    }
    state.tags.clear();
    state.sourceNames.clear();
    state.folders.clear();
    state.favorites.clear();
    state.trashed.clear();
    for (const [key, value] of tags)
        state.tags.set(key, value);
    for (const [key, value] of sources)
        state.sourceNames.set(key, value);
    for (const [key, value] of folders)
        state.folders.set(key, value);
    for (const key of favorites)
        state.favorites.add(key);
    for (const key of trashed)
        state.trashed.add(key);
    state.organizationRevision++;
    state.selectionPreviews.clear();
    refreshAssetLibraryUi(state);
}
/** AX-APP-346 */
export function previewAssetLibraryDeletion(ui: AssetLibraryUi): AssetDeletionPreview {
    const state = requireAssetLibraryUi(ui);
    if (state.busy || state.selectedAssetId.length === 0)
        throw new Error("Asset deletion preview is unavailable");
    state.deletionPreview = previewImportedAssetDeletion(state.manager, state.selectedAssetId);
    refreshAssetLibraryUi(state);
    return state.deletionPreview;
}
/** AX-APP-347 */
export function commitAssetLibraryDeletion(ui: AssetLibraryUi): AssetLibraryDeletionReceipt {
    const state = requireAssetLibraryUi(ui), preview = state.deletionPreview;
    if (state.busy || preview === null)
        throw new Error("Asset deletion commit is unavailable");
    const generation = deleteImportedAsset(state.manager, preview), deletedId = preview.assetId;
    state.tags.delete(deletedId);
    state.sourceNames.delete(deletedId);
    state.folders.delete(deletedId);
    state.favorites.delete(deletedId);
    state.trashed.delete(deletedId);
    state.deletionPreview = null;
    state.selectedAssetIds.delete(deletedId);
    state.organizationRevision++;
    state.selectionPreviews.clear();
    state.selectedAssetId = "";
    refreshAssetLibraryUi(state);
    state.status.textContent = "Asset deleted.";
    return Object.freeze({ assetId: deletedId, generation });
}
/** AX-APP-350 */
export async function repairAssetLibraryDependency(ui:
AssetLibraryUi, replacedDependencyId: string, replacementDependencyId: string): Promise<AssetLibraryRepairReceipt> {
    const state = requireAssetLibraryUi(ui), selected = state.selectedAssetId;
    if (state.busy || selected.length === 0 || !ASSET_ID_PATTERN.test(replacedDependencyId)
        || !ASSET_ID_PATTERN.test(replacementDependencyId) || replacedDependencyId === replacementDependencyId)
        throw new RangeError("Asset dependency repair is unavailable or invalid");
    state.busy = true;
    const operation = ++state.operation, generation = state.manager.generation;
    state.status.textContent = "Repairing dependency…";
    refreshAssetLibraryUi(state);
    try {
        const result = await repairImportedAssetDependency(state.manager, generation, selected, replacedDependencyId, replacementDependencyId, state.digest);
        if (state.closed || operation !== state.operation)
            throw new TypeError("asset library closed during dependency repair");
        state.deletionPreview = null;
        state.status.textContent = "Dependency repaired.";
        return Object.freeze({ operation, assetId: selected, replacedDependencyId,
            replacementDependencyId, generation: result.generation });
    }
    finally {
        if (!state.closed && operation === state.operation) {
            state.busy = false;
            refreshAssetLibraryUi(state);
        }
    }
}
/** AX-APP-073 */
export function replaceAssetLibraryImportManager(ui: AssetLibraryUi, replacement: AssetImportManager): AssetImportManager {
    const state = requireAssetLibraryUi(ui);
    if (state.busy || replacement === state.manager || replacement.closed || !Object.isFrozen(replacement))
        throw new TypeError("asset library manager replacement is invalid or busy");
    const prior = state.manager;
    destroyAssetResidencyManager(state.residency);
    state.thumbnails.clear();
    state.tags.clear();
    state.sourceNames.clear();
    state.folders.clear();
    state.favorites.clear();
    state.trashed.clear();
    state.aliases.clear();
    state.sourceStatuses.clear();
    state.supplemental.clear();
    state.selectionPreviews.clear();
    state.exportPlans.clear();
    state.activePreviewId = "";
    state.residency = createAssetResidencyManager(128, 3145728, 4194304, 8);
    destroyAssetDerivedCache(state.cache);
    state.cache = createAssetDerivedCache(268435456);
    destroyAssetValidationEvidenceAuthority(state.validationEvidence);
    state.validationEvidence = createAssetValidationEvidenceAuthority();
    state.manager = replacement;
    state.selectedAssetId = "";
    state.selectedAssetIds.clear();
    state.selectionAnchor = "";
    state.selectionMode = "explicit";
    state.selectionQueryDigest = "";
    state.selectionCatalogGeneration = -1;
    state.organizationRevision = 0;
    state.selectionPreviews.clear();
    clearAssetBulkReview(state);
    replaceAssetSmartCollections(state.smartCollections, Object.freeze({ revision: 0, collections: Object.freeze([]) }));
    refreshAssetSmartCollectionControls(state);
    refreshAssetLibraryUi(state);
    const suffix = replacement.assetCount === 1 ? "" : "s";
    state.status.textContent = replacement.assetCount === 0 ? "Asset library ready."
        : `${replacement.assetCount} project asset${suffix} restored.`;
    return prior;
}
/** AX-APP-444 */
export function copyAssetLibraryDerivedCacheReceipts(ui: AssetLibraryUi): readonly AssetDerivedCacheReceipt[] {
    return copyAssetDerivedCacheReceipts(requireAssetLibraryUi(ui).cache);
}
/** AX-APP-445 */
export function encodeAssetLibraryDerivedCache(ui: AssetLibraryUi): Uint8Array {
    return encodeAssetDerivedCache(requireAssetLibraryUi(ui).cache);
}
/** AX-APP-446 */
export function replaceAssetLibraryDerivedCache(ui: AssetLibraryUi, bytes: Uint8Array): void {
    const state = requireAssetLibraryUi(ui), candidate = decodeAssetDerivedCache(bytes, 268435456), prior = state.cache;
    state.cache = candidate;
    destroyAssetDerivedCache(prior);
    state.status.textContent = `${candidate.entryCount} derived variant(s) restored.`;
}
/** AX-APP-488 */
export function copyAssetLibraryValidationEvidence(ui: AssetLibraryUi): AssetValidationEvidenceSnapshot {
    return copyAssetValidationEvidence(requireAssetLibraryUi(ui).validationEvidence);
}
/** AX-APP-489 */
export function encodeAssetLibraryValidationEvidence(ui: AssetLibraryUi): Uint8Array {
    return encodeAssetValidationEvidence(copyAssetLibraryValidationEvidence(ui));
}
/** AX-APP-490 */
export function replaceAssetLibraryValidationEvidence(ui: AssetLibraryUi, bytes: Uint8Array): void {
    const state = requireAssetLibraryUi(ui), snapshot = decodeAssetValidationEvidence(bytes);
    replaceAssetValidationEvidence(state.validationEvidence, snapshot);
    refreshAssetLibraryUi(state);
    state.status.textContent = `${snapshot.records.length} validation evidence record(s) restored.`;
}
/** AX-APP-452 */
export function applyAssetLibraryBulkOperation(ui: AssetLibraryUi,
assetIds: readonly string[], renamePrefix: string, folder: string | null, sourceStatus: "clean" | "modified" | "conflict"): AssetLibraryBulkReceipt {
    const state = requireAssetLibraryUi(ui), available = new Set(readAssetImportSnapshot(state.manager).records.map(value => value.assetId));
    if (!Array.isArray(assetIds) || !Object.isFrozen(assetIds) || assetIds.length < 1 || assetIds.length > 4096
        || new Set(assetIds).size !== assetIds.length || assetIds.some(id => !available.has(id))
        || renamePrefix !== renamePrefix.normalize("NFC") || renamePrefix.trim() !== renamePrefix
        || renamePrefix.length < 1 || Array.from(renamePrefix).length > 100
        || folder !== null && (folder.trim() !== folder || folder.length > 255)
        || !["clean", "modified", "conflict"].includes(sourceStatus))
        throw new RangeError("Asset bulk operation is invalid");
    const sorted = [...assetIds].sort();
    sorted.forEach((assetId, index) => {
        state.aliases.set(assetId, `${renamePrefix} ${index + 1}`);
        if (folder === null)
            state.folders.delete(assetId);
        else
            state.folders.set(assetId, folder);
        state.sourceStatuses.set(assetId, sourceStatus);
    });
    state.operation += 1;
    state.organizationRevision++;
    state.selectionPreviews.clear();
    refreshAssetLibraryUi(state);
    return Object.freeze({ operation: state.operation, assetIds: Object.freeze(sorted), renamePrefix, folder, sourceStatus });
}
/** AX-APP-482 */
export function previewAssetLibrarySelectionOperation(ui: AssetLibraryUi, assetIds: readonly string[], request: Readonly<{
    action: "move" | "favorite" | "trash" | "tag";
    folder: string | null;
    enabled: boolean | null;
    tags: readonly string[] | null;
}>): AssetLibrarySelectionPreview {
    const state
    = requireAssetLibraryUi(ui), snapshot = readAssetImportSnapshot(state.manager), available = new Set(snapshot.records.map(value => value.assetId));
    if (!Array.isArray(assetIds) || !Object.isFrozen(assetIds) || assetIds.length < 1 || assetIds.length > 4096
        || new Set(assetIds).size !== assetIds.length || assetIds.some(id => !available.has(id)) || !Object.isFrozen(request)
        || !["move", "favorite", "trash", "tag"].includes(request.action)
        || request.folder !== null && (request.folder.trim() !== request.folder || request.folder.length > 255)
        || request.enabled !== null && typeof request.enabled !== "boolean"
        || request.tags !== null && (!Array.isArray(request.tags) || !Object.isFrozen(request.tags) || request.tags.length > 32)
        || request.action === "move" && (request.enabled !== null || request.tags !== null)
        || ["favorite", "trash"].includes(request.action) && (request.folder !== null || request.enabled === null || request.tags !== null)
        || request.action === "tag" && (request.folder !== null || request.enabled !== null || request.tags === null))
        throw new RangeError("Asset selection operation is invalid");
    if (request.tags !== null)
        for (let index = 0; index < request.tags.length; index++) {
            const descriptor = Object.getOwnPropertyDescriptor(request.tags, String(index));
            if (descriptor === undefined || !("value" in descriptor) || typeof descriptor.value !== "string")
                throw new TypeError("Asset selection tag accessors are forbidden");
        }
    const normalizedTags = request.tags === null ? null : Object.freeze(request.tags.map(value => value.normalize("NFC").trim()
        .toLocaleLowerCase()).sort());
    if (normalizedTags !== null && (normalizedTags.some(value => !/^[a-z0-9][a-z0-9._-]{0,31}$/u.test(value))
        || new Set(normalizedTags).size !== normalizedTags.length))
        throw new RangeError("Asset selection tags are invalid");
    const sorted = [...assetIds].sort(), readyIds: string[] = [], unchangedIds: string[] = [];
    for (const assetId of sorted) {
        const unchanged = request.action === "move" ? (state.folders.get(assetId) ?? null) === request.folder
            : request.action === "favorite" ? state.favorites.has(assetId) === request.enabled
                : request.action === "trash" ? state.trashed.has(assetId) === request.enabled
                    : JSON.stringify(state.tags.get(assetId) ?? []) === JSON.stringify(normalizedTags);
        (unchanged ? unchangedIds : readyIds).push(assetId);
    }
    const selectionDigest = digestAssetSelection(sorted), previewId = `asset-bulk-${++state.previewOperation}-${selectionDigest}`;
    const preview = Object.freeze({ format: "AXASSETBULKPREVIEW1" as const, previewId, selectionDigest,
        catalogGeneration: snapshot.generation, organizationRevision: state.organizationRevision, action: request.action,
        requestedIds: Object.freeze(sorted), readyIds: Object.freeze(readyIds), unchangedIds: Object.freeze(unchangedIds),
        skipped: Object.freeze([]) as readonly never[], blocked: Object.freeze([]) as readonly never[],
        requiresReview: Object.freeze([]) as readonly never[], folder: request.folder, enabled: request.enabled,
        tags: normalizedTags, atomic: true as const });
    state.selectionPreviews.clear();
    state.selectionPreviews.set(previewId, preview);
    return preview;
}
/** AX-APP-477 */
export function applyAssetLibrarySelectionOperation(ui: AssetLibraryUi, previewId: string): AssetLibrarySelectionReceipt {
    const state = requireAssetLibraryUi(ui), preview
    = state.selectionPreviews.get(previewId), snapshot = readAssetImportSnapshot(state.manager), currentIds = [...state.selectedAssetIds].sort();
    if (preview === undefined || typeof previewId !== "string" || snapshot.generation !== preview.catalogGeneration
        || state.organizationRevision !== preview.organizationRevision
        || digestAssetSelection(currentIds) !== preview.selectionDigest
        || currentIds.length !== preview.requestedIds.length)
        throw new RangeError("Asset bulk preview is stale or does not match the current selection");
    state.selectionPreviews.delete(previewId);
    for (const assetId of preview.readyIds) {
        if (preview.action === "move") {
            if (preview.folder === null)
                state.folders.delete(assetId);
            else
                state.folders.set(assetId, preview.folder);
        }
        else if (preview.action === "favorite") {
            if (preview.enabled)
                state.favorites.add(assetId);
            else
                state.favorites.delete(assetId);
        }
        else if (preview.action === "trash") {
            if (preview.enabled)
                state.trashed.add(assetId);
            else
                state.trashed.delete(assetId);
        }
        else
            state.tags.set(assetId, preview.tags!);
    }
    state.operation += 1;
    state.organizationRevision += 1;
    refreshAssetLibraryUi(state);
    return Object.freeze({ operation: state.operation, previewId, action: preview.action,
        requestedIds: preview.requestedIds, changedIds: preview.readyIds, unchangedIds: preview.unchangedIds,
        organizationRevision: state.organizationRevision, folder: preview.folder, enabled: preview.enabled, tags: preview.tags });
}
function contentReason(assetId: string, reasonCode: string, message: string): AssetLibraryApplicabilityReason {
    return Object.freeze({ assetId, reasonCode, message });
}
function requireCurrentContentPreview(state: AssetLibraryState, previewId: string): AssetLibraryContentPreview {
    const preview = state.contentPreviews.get(previewId), snapshot = readAssetImportSnapshot(state.manager), currentIds = [...state.selectedAssetIds].sort();
    if (preview !== undefined) {
        state.contentPreviews.delete(previewId);
        state.reimportCandidates.delete(previewId);
    }
    if (preview === undefined || snapshot.generation !== preview.catalogGeneration
        || digestAssetSelection(currentIds) !== preview.selectionDigest || currentIds.length !== preview.requestedIds.length)
        throw new RangeError("Asset content preview is stale or does not match the current selection");
    return preview;
}
/** AX-APP-483 */
export function previewAssetLibraryContentOperation(ui:
AssetLibraryUi, assetIds: readonly string[], action: "validate" | "export"): AssetLibraryContentPreview {
    const state = requireAssetLibraryUi(ui), snapshot = readAssetImportSnapshot(state.manager), byId = new Map(snapshot.records
        .map(record => [record.assetId, record] as const));
    if (!Array.isArray(assetIds) || !Object.isFrozen(assetIds) || assetIds.length < 1 || assetIds.length > 4096
        || new Set(assetIds).size !== assetIds.length || assetIds.some(id => !byId.has(id))
        || action !== "validate" && action !== "export")
        throw new RangeError("Asset content preview request is invalid");
    const sorted = [...assetIds].sort(), readyIds: string[] = [], skipped: AssetLibraryApplicabilityReason[] = [];
    for (const assetId of sorted) {
        const record = byId.get(assetId)!;
        if (action === "validate" && record.kind !== "model" && record.kind !== "scene")
            skipped.push(contentReason(assetId, "validator-unavailable", `No approved validator is registered for ${record.kind} assets.`));
        else
            readyIds.push(assetId);
    }
    const selectionDigest = digestAssetSelection(sorted), previewId = `asset-content-${++state.previewOperation}-${selectionDigest}`;
    const preview = Object.freeze({ format: "AXASSETCONTENTPREVIEW1" as const, previewId, selectionDigest,
        catalogGeneration: snapshot.generation, action, requestedIds: Object.freeze(sorted), readyIds: Object.freeze(readyIds),
        unchangedIds: Object.freeze([]) as readonly string[], skipped: Object.freeze(skipped),
        blocked: Object.freeze([]) as readonly AssetLibraryApplicabilityReason[],
        requiresReview: Object.freeze([]) as readonly AssetLibraryApplicabilityReason[], atomic: false as const });
    state.contentPreviews.clear();
    state.reimportCandidates.clear();
    state.contentPreviews.set(previewId, preview);
    return preview;
}
/** AX-APP-484 */
export function validateAssetLibrarySelection(ui: AssetLibraryUi, previewId: string): AssetLibraryValidationReceipt {
    const state = requireAssetLibraryUi(ui), preview = requireCurrentContentPreview(state,
    previewId), byId = new Map(readAssetImportSnapshot(state.manager).records.map(record => [record.assetId, record] as const));
    if (preview.action !== "validate")
        throw new RangeError("Asset content preview action is not validation");
    const failed: AssetLibraryApplicabilityReason[] = [], validated: string[] = [], evidence: AssetValidationEvidenceRecord[] = [];
    for (const assetId of preview.readyIds)
        try {
            validateGlbAssetBytes(copyImportedAssetSource(state.manager, assetId));
            validated.push(assetId);
            const record = byId.get(assetId)!;
            evidence.push(Object.freeze({ assetId, sourceHash: record.sourceHash,
                artifactKey: record.artifactKey, validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome: "valid" as const,
                diagnostics: Object.freeze([]) }));
        }
        catch (error) {
            const record = byId.get(assetId)!;
            failed.push(contentReason(assetId, "validation-failed", error instanceof Error ? error.message : "Validation failed."));
            evidence.push(Object.freeze({ assetId, sourceHash: record.sourceHash,
                artifactKey: record.artifactKey, validatorId: "AX-AST-020", validatorVersion: "1.0.0", outcome: "invalid" as const,
                diagnostics: Object.freeze([Object.freeze({ code: "GLB_INVALID", message: "The published GLB did not pass structural validation." })]) }));
        }
    if (evidence.length > 0)
        commitAssetValidationEvidence(state.validationEvidence, state.validationEvidence.revision, Object.freeze(evidence));
    state.operation += 1;
    refreshAssetLibraryUi(state);
    return Object.freeze({ operation: state.operation, previewId, validatedIds: Object.freeze(validated),
        excluded: Object.freeze([...preview.skipped, ...failed]), catalogGeneration: preview.catalogGeneration });
}
/** AX-APP-485 */
export function exportAssetLibrarySelection(ui: AssetLibraryUi, previewId: string): AssetLibraryExportReceipt {
    const state = requireAssetLibraryUi(ui), preview = requireCurrentContentPreview(state, previewId);
    if (preview.action !== "export")
        throw new RangeError("Asset content preview action is not export");
    const byId = new Map(readAssetImportSnapshot(state.manager).records.map(record => [record.assetId, record] as const));
    const products = preview.readyIds.map(assetId => {
        const record = byId.get(assetId)!;
        return Object.freeze({ assetId,
            displayName: record.displayName, sourceHash: record.sourceHash, bytes: copyImportedAssetSource(state.manager, assetId) });
    });
    state.operation += 1;
    return Object.freeze({ operation: state.operation, previewId, products: Object.freeze(products),
        excluded: Object.freeze([...preview.skipped]), catalogGeneration: preview.catalogGeneration });
}
/** AX-APP-486 */
export function previewAssetLibraryReimport(ui: AssetLibraryUi, candidates: readonly AssetLibraryReimportCandidate[]): AssetLibraryContentPreview {
    const state = requireAssetLibraryUi(ui), snapshot = readAssetImportSnapshot(state.manager), byId = new Map(snapshot.records
        .map(record => [record.assetId, record] as const));
    if (!Array.isArray(candidates) || !Object.isFrozen(candidates) || candidates.length < 1 || candidates.length > 4096)
        throw new RangeError("Asset reimport candidates are invalid");
    const owned = new Map<string,
    Uint8Array>(), readyIds: string[] = [], blocked: AssetLibraryApplicabilityReason[] = [], requiresReview: AssetLibraryApplicabilityReason[] = [];
    for (const candidate of candidates) {
        if (!Object.isFrozen(candidate) || typeof candidate.assetId !== "string" || owned.has(candidate.assetId)
            || !(candidate.sourceBytes instanceof Uint8Array) || candidate.sourceBytes.byteLength < 1
            || candidate.sourceBytes.byteLength > 268435456)
            throw new RangeError("Asset reimport candidate is invalid");
        const record = byId.get(candidate.assetId);
        if (record === undefined) {
            blocked.push(contentReason(candidate.assetId, "asset-missing", "The Asset ID is not in this project."));
            continue;
        }
        const bytes = candidate.sourceBytes.slice();
        owned.set(candidate.assetId, bytes);
        if (state.sourceStatuses.get(candidate.assetId) === "conflict")
            requiresReview.push(contentReason(candidate.assetId, "source-conflict", "This asset has a source conflict that must be reviewed."));
        else if (record.kind !== "model" && record.kind !== "scene")
            blocked.push(contentReason(candidate.assetId, "validator-unavailable", `No approved validator is registered for ${record.kind} assets.`));
        else
            try {
                validateGlbAssetBytes(bytes);
                readyIds.push(candidate.assetId);
            }
            catch (error) {
                blocked.push(contentReason(candidate.assetId, "candidate-invalid", error instanceof Error ? error.message : "Replacement validation failed."));
            }
    }
    const requestedIds = [...new Set(candidates.map(value => value.assetId))]
        .sort(), selectionDigest = digestAssetSelection(requestedIds), previewId = `asset-reimport-${++state.previewOperation}-${selectionDigest}`;
    const preview = Object.freeze({ format: "AXASSETCONTENTPREVIEW1" as const, previewId, selectionDigest,
        catalogGeneration: snapshot.generation, action: "reimport" as const, requestedIds: Object.freeze(requestedIds),
        readyIds: Object.freeze(readyIds.sort()), unchangedIds: Object.freeze([]) as readonly string[],
        skipped: Object.freeze([]) as readonly AssetLibraryApplicabilityReason[], blocked: Object.freeze(blocked),
        requiresReview: Object.freeze(requiresReview), atomic: false as const });
    state.contentPreviews.clear();
    state.reimportCandidates.clear();
    state.contentPreviews.set(previewId, preview);
    state.reimportCandidates.set(previewId, owned);
    return preview;
}
/** AX-APP-496 */
export function copyAssetLibraryReimportDifferences(ui: AssetLibraryUi, previewId: string): readonly AssetLibraryReimportDifference[] {
    const state = requireAssetLibraryUi(ui), preview = state.contentPreviews.get(previewId), candidates = state.reimportCandidates.get(previewId),
    snapshot = readAssetImportSnapshot(state.manager), byId = new Map(snapshot.records.map(record => [record.assetId, record] as const));
    if (typeof previewId !== "string" || preview === undefined || preview.action !== "reimport" || candidates === undefined
        || preview.catalogGeneration !== snapshot.generation)
        throw new RangeError("Asset reimport review is stale or unavailable");
    const result = preview.readyIds.map(assetId => {
        const record = byId.get(assetId), candidate = candidates.get(assetId);
        if (record === undefined || candidate === undefined)
            throw new RangeError("Asset reimport review is stale or unavailable");
        const beforeBytes
        = copyImportedAssetSource(state.manager, assetId), before = validateGlbAssetBytes(beforeBytes), after = validateGlbAssetBytes(candidate);
        return Object.freeze({ assetId, displayName: record.displayName, sourceBytesBefore: beforeBytes.byteLength,
            sourceBytesAfter: candidate.byteLength, meshCountBefore: before.meshCount, meshCountAfter: after.meshCount,
            materialCountBefore: before.materialCount, materialCountAfter: after.materialCount,
            skeletonCountBefore: before.skinCount, skeletonCountAfter: after.skinCount,
            animationCountBefore: before.animationCount, animationCountAfter: after.animationCount,
            dependencyIds: Object.freeze([...record.dependencyIds]), identityPreserved: true as const,
            unavailableComparisons: Object.freeze(["collision", "metadata", "usages", "overrides"] as const) });
    });
    return Object.freeze(result);
}
/** AX-APP-487 */
export async function applyAssetLibraryReimport(ui: AssetLibraryUi, previewId: string): Promise<AssetLibraryReimportReceipt> {
    const state = requireAssetLibraryUi(ui), candidates = state.reimportCandidates.get(previewId), preview = requireCurrentContentPreview(state, previewId);
    state.reimportCandidates.delete(previewId);
    if (preview.action !== "reimport" || candidates === undefined)
        throw new RangeError("Asset reimport preview is unavailable");
    const changed: string[] = [], failed: AssetLibraryApplicabilityReason[] = [];
    for (const assetId of preview.readyIds) {
        const snapshot
        = readAssetImportSnapshot(state.manager), record = snapshot.records.find(value => value.assetId === assetId), bytes = candidates.get(assetId);
        if (record === undefined || bytes === undefined) {
            failed.push(contentReason(assetId, "asset-changed", "The asset changed after review."));
            continue;
        }
        const request = Object.freeze({ assetId: record.assetId, displayName: record.displayName, kind: record.kind,
            recipeHash: record.recipeHash, dependencyIds: record.dependencyIds });
        try {
            await importAssetSource(state
                .manager, snapshot.generation, request, bytes, state.digest, async (candidate) => { validateGlbAssetBytes(candidate); });
            changed.push(assetId);
        }
        catch (error) {
            failed.push(contentReason(assetId, "reimport-failed", error instanceof Error ? error.message
                : "Reimport failed; the last validated version remains in use."));
        }
    }
    state.operation += 1;
    refreshAssetLibraryUi(state);
    return Object.freeze({ operation: state.operation, previewId, changedIds: Object.freeze(changed), failed: Object.freeze(failed),
        excluded: Object.freeze([...preview.blocked, ...preview.requiresReview, ...preview.skipped]),
        catalogGeneration: readAssetImportSnapshot(state.manager).generation });
}
/** AX-APP-491 */
export function previewAssetLibraryPackageExport(ui:
AssetLibraryUi, assetIds: readonly string[], dependencyPolicy: "include-required" | "selected-only", maximumPackageBytes: number): AssetExportPlan {
    const state = requireAssetLibraryUi(ui), plan = composeAssetExportPlan(readAssetImportSnapshot(state.manager), Object.freeze({
        assetIds, dependencyPolicy, maximumPackageBytes
    }));
    state.exportPlans.clear();
    state.exportPlans.set(plan.planId, plan);
    return plan;
}
/** AX-APP-492 */
export async function exportAssetLibraryPackage(ui: AssetLibraryUi, planId: string): Promise<AssetLibraryPackageExportReceipt> {
    const state = requireAssetLibraryUi(ui), plan = state.exportPlans.get(planId), selected = [...state.selectedAssetIds].sort();
    if (plan === undefined || typeof planId !== "string" || JSON.stringify(selected) !== JSON.stringify(plan.selectedAssetIds))
        throw new RangeError("Asset package preview is stale or does not match the current selection");
    state.exportPlans.delete(planId);
    const snapshot = readAssetImportSnapshot(state.manager), prepared = await prepareAssetExportPackage(plan, snapshot,
    assetId => copyImportedAssetSource(state.manager, assetId), state.digest), verified = await verifyAssetExportPackage(prepared.bytes, state.digest);
    if (state.closed || state.manager.generation !== plan.catalogGeneration)
        throw new RangeError("Asset package export became stale");
    state.operation += 1;
    return Object.freeze({ operation: state.operation, planId, selectedAssetIds: plan.selectedAssetIds,
        packagedAssetIds: verified.assetIds, byteLength: verified.byteLength, selfContained: verified.selfContained,
        bytes: prepared.bytes.slice() });
}
/** AX-APP-453 */
export function encodeAssetLibraryOperations(ui: AssetLibraryUi): Uint8Array {
    const state = requireAssetLibraryUi(ui), records = [...state.aliases].sort().map(([assetId, alias]) => ({ assetId, alias,
        folder: state.folders.get(assetId) ?? null, sourceStatus: state.sourceStatuses.get(assetId) ?? "clean" }));
    return new TextEncoder().encode(JSON.stringify({ format: "AXASSETOPS1", records }));
}
/** AX-APP-454 */
export function replaceAssetLibraryOperations(ui: AssetLibraryUi, bytes: Uint8Array): void {
    const state = requireAssetLibraryUi(ui);
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 16777216)
        throw new RangeError("Asset operations artifact is invalid");
    let root: {
        format?: unknown;
        records?: unknown;
    };
    try {
        root = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as typeof root;
    }
    catch {
        throw new TypeError("Asset operations JSON is invalid");
    }
    const available = new Set(readAssetImportSnapshot(state.manager).records.map(value => value.assetId));
    if (root.format !== "AXASSETOPS1" || !Array.isArray(root.records) || root.records.length > 4096)
        throw new RangeError("Asset operations format is invalid");
    const aliases = new Map<string, string>(), folders = new Map(state.folders), statuses = new Map<string, "clean" | "modified" | "conflict">();
    for (const item of root.records as Array<Record<string, unknown>>) {
        const assetId = item["assetId"], alias = item["alias"], folder = item["folder"], status = item["sourceStatus"];
        if (typeof assetId !== "string" || !available.has(assetId) || aliases.has(assetId) || typeof alias !== "string"
            || alias.length < 1 || alias.length > 128 || folder !== null && typeof folder !== "string"
            || !["clean", "modified", "conflict"].includes(status as string))
            throw new RangeError("Asset operations record is invalid");
        aliases.set(assetId, alias);
        if (folder === null)
            folders.delete(assetId);
        else
            folders.set(assetId, folder as string);
        statuses.set(assetId, status as "clean" | "modified" | "conflict");
    }
    state.aliases = aliases;
    state.folders.clear();
    for (const [key, value] of folders)
        state.folders.set(key, value);
    state.sourceStatuses.clear();
    for (const [key, value] of statuses)
        state.sourceStatuses.set(key, value);
    state.organizationRevision++;
    state.selectionPreviews.clear();
    refreshAssetLibraryUi(state);
}
/** AX-APP-455 */
export function copyAssetLibrarySourceControl(ui: AssetLibraryUi): readonly Readonly<{
    assetId: string;
    alias: string;
    folder: string | null;
    sourceStatus: "clean" | "modified" | "conflict";
}>[] {
    const state = requireAssetLibraryUi(ui);
    return Object.freeze([...state.aliases].sort().map(([assetId, alias]) => Object.freeze({ assetId, alias,
        folder: state.folders.get(assetId) ?? null, sourceStatus: state.sourceStatuses.get(assetId) ?? "clean" })));
}
/** AX-APP-478 */
export function requestAssetLibrarySmartCollection(ui: AssetLibraryUi, request: Readonly<Record<string, unknown>>): AssetSmartCollectionReceipt {
    const state = requireAssetLibraryUi(ui), receipt = requestAssetSmartCollectionCommand(state.smartCollections, request);
    refreshAssetSmartCollectionControls(state);
    return receipt;
}
/** AX-APP-479 */
export function copyAssetLibrarySmartCollections(ui: AssetLibraryUi): AssetSmartCollectionSnapshot {
    return copyAssetSmartCollectionSnapshot(requireAssetLibraryUi(ui).smartCollections);
}
/** AX-APP-480 */
export function replaceAssetLibrarySmartCollections(ui: AssetLibraryUi, snapshot: AssetSmartCollectionSnapshot): void {
    const state = requireAssetLibraryUi(ui);
    replaceAssetSmartCollections(state.smartCollections, snapshot);
    refreshAssetSmartCollectionControls(state);
    refreshAssetLibraryUi(state);
}
/** AX-APP-481 */
export function createAssetLibraryQuerySelectionSnapshot(ui: AssetLibraryUi): AssetSmartCollectionResult {
    const state = requireAssetLibraryUi(ui);
    return resolveCurrentAssetLibraryQuery(state, readAssetImportSnapshot(state.manager));
}
/** AX-APP-049 */
export function destroyAssetLibraryUi(ui: AssetLibraryUi): void {
    const state = libraryStates.get(ui);
    if (state === undefined || !Object.isFrozen(ui))
        throw new TypeError("asset library UI is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.operation += 1;
    for (const [target, type, listener] of state.listeners)
        target.removeEventListener(type, listener);
    destroyAssetResidencyManager(state.residency);
    destroyAssetDerivedCache(state.cache);
    destroyAssetValidationEvidenceAuthority(state.validationEvidence);
    destroyAssetSmartCollectionAuthority(state.smartCollections);
    state.platform.remove();
    state.compression.remove();
    state.thumbnails.clear();
    state.tags.clear();
    state.sourceNames.clear();
    state.folders.clear();
    state.favorites.clear();
    state.trashed.clear();
    state.aliases.clear();
    state.sourceStatuses.clear();
    state.selectionPreviews.clear();
    state.contentPreviews.clear();
    state.reimportCandidates.clear();
    state.exportPlans.clear();
    state.activePreviewId = "";
    state.select.replaceChildren();
    state.browser.replaceChildren();
    state.selectedAssetId = "";
    state.selectedAssetIds.clear();
    state.selectionAnchor = "";
    state.busy = false;
    if (state.mediaPreviewUrl !== "") URL.revokeObjectURL(state.mediaPreviewUrl);
    state.mediaPreviewUrl = ""; state.mediaPreviewAssetId = "";
    state.thumbnailContext.clearRect(0, 0, state.thumbnailCanvas.width, state.thumbnailCanvas.height);
}
