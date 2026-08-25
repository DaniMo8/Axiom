import { createAssetCatalog, destroyAssetCatalog, publishAssetCatalogBatch, publishAssetCatalogRecord, readAssetCatalogSnapshot,
deriveAssetArtifactKey, type AssetCatalog, type AssetCatalogKind, type AssetCatalogRecord, type AssetCatalogSnapshot } from "./asset-catalog.ts";
import { removeAssetCatalogRecord } from "./asset-catalog.ts";
import { acquireAssetSource, copyAssetSourceBytes, createAssetSourceStore, sha256AssetBytes,
destroyAssetSourceStore, releaseAssetSource, type AssetSha256Adapter, type AssetSourceLease, type AssetSourceStore } from "./asset-source-store.ts";
export interface AssetImportRequest {
    readonly assetId: string;
    readonly displayName: string;
    readonly kind: AssetCatalogKind;
    readonly recipeHash: string;
    readonly dependencyIds: readonly string[];
}
export interface AssetImportResult {
    readonly generation: number;
    readonly assetId: string;
    readonly sourceHash: string;
    readonly artifactKey: string;
    readonly replaced: boolean;
}
export type AssetImportValidator = (bytes: Uint8Array, proposedRecord: AssetCatalogRecord) => Promise<void>;
export interface AssetImportManager {
    readonly generation: number;
    readonly assetCount: number;
    readonly sourceCount: number;
    readonly leaseCount: number;
    readonly retainedBytes: number;
    readonly closed: boolean;
}
export interface PreparedAssetImport {
    readonly closed: boolean;
}
export interface AssetBatchImportEntry {
    readonly request: AssetImportRequest;
    readonly sourceBytes: Uint8Array;
}
export interface PreparedAssetImportBatch {
    readonly closed: boolean;
}
export interface PreparedAssetImportBatchSnapshot {
    readonly records: readonly AssetCatalogRecord[];
    readonly baseGeneration: number;
    readonly sourceBytes: number;
}
export interface AssetImportBatchResult {
    readonly generation: number;
    readonly results: readonly AssetImportResult[];
}
export interface PreparedAssetImportSnapshot {
    readonly record: AssetCatalogRecord;
    readonly replaced: boolean;
    readonly baseGeneration: number;
}
export interface AssetDeletionPreview {
    readonly assetId: string;
    readonly generation: number;
    readonly dependentAssetIds: readonly string[];
    readonly blocked: boolean;
}
export interface AssetReimportConflict {
    readonly assetId: string;
    readonly expectedGeneration: number;
    readonly actualGeneration: number;
    readonly expectedSourceHash: string;
    readonly actualSourceHash: string;
    readonly conflict: boolean;
}
interface ImportManagerState {
    readonly catalog: AssetCatalog;
    readonly sourceStore: AssetSourceStore;
    readonly leases: Map<string, AssetSourceLease>;
    busy: boolean;
    closeRequested: boolean;
    closed: boolean;
}
interface PreparedState {
    readonly manager: AssetImportManager;
    readonly managerState: ImportManagerState;
    readonly proposed: AssetCatalogRecord;
    readonly candidate: AssetSourceLease;
    readonly expectedGeneration: number;
    readonly replaced: boolean;
    closed: boolean;
}
interface PreparedBatchState {
    readonly managerState: ImportManagerState;
    readonly proposed: readonly AssetCatalogRecord[];
    readonly candidates: readonly AssetSourceLease[];
    readonly expectedGeneration: number;
    readonly sourceBytes: number;
    closed: boolean;
}
const managerStates = new WeakMap<AssetImportManager, ImportManagerState>();
const preparedStates = new WeakMap<PreparedAssetImport, PreparedState>();
const preparedBatchStates = new WeakMap<PreparedAssetImportBatch, PreparedBatchState>();
const IMPORT_ID = /^[0-9a-f]{32}$/u;
const IMPORT_HASH = /^[0-9a-f]{64}$/u;
const IMPORT_CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
const IMPORT_KINDS = new Set<AssetCatalogKind>(["model", "image", "animation", "material", "audio", "scene"]);
function requireAssetImportManager(manager: AssetImportManager): ImportManagerState {
    const state = managerStates.get(manager);
    if (state === undefined || !Object.isFrozen(manager) || state.closed || state.closeRequested
        || state.catalog.closed || state.sourceStore.closed) {
        throw new TypeError("asset import manager is closed or foreign");
    }
    return state;
}
function finishAssetImportManagerClose(state: ImportManagerState): void {
    if (state.closed)
        return;
    state.closed = true;
    state.busy = false;
    for (const lease of state.leases.values())
        releaseAssetSource(lease);
    state.leases.clear();
    destroyAssetCatalog(state.catalog);
    destroyAssetSourceStore(state.sourceStore);
}
function requirePreparedAssetImport(prepared: PreparedAssetImport): PreparedState {
    const state = preparedStates.get(prepared);
    if (state === undefined || !Object.isFrozen(prepared) || state.closed || state.managerState.closed
        || state.managerState.closeRequested || !state.managerState.busy)
        throw new TypeError("prepared asset import is closed or foreign");
    return state;
}
function prevalidateAssetCatalogCandidate(state: ImportManagerState, proposed: AssetCatalogRecord): void {
    const snapshot = readAssetCatalogSnapshot(state.catalog);
    const shadow = createAssetCatalog(state.catalog.maximumEntries, state.catalog.maximumEdges);
    try {
        let generation = 0;
        for (const record of snapshot.records)
            generation = publishAssetCatalogRecord(shadow, generation, record);
        publishAssetCatalogRecord(shadow, generation, proposed);
    }
    finally {
        destroyAssetCatalog(shadow);
    }
}
function copyAssetImportRequest(input: AssetImportRequest): AssetImportRequest {
    if (input === null || typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input)) {
        throw new TypeError("asset import request must be a frozen plain object");
    }
    const fields = ["assetId", "displayName", "kind", "recipeHash", "dependencyIds"] as const;
    for (const field of fields) {
        const descriptor = Object.getOwnPropertyDescriptor(input, field);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("asset import fields must be data properties");
    }
    const assetId = input.assetId, displayName = input.displayName, kind = input.kind, recipeHash = input.recipeHash;
    if (typeof assetId !== "string" || !IMPORT_ID.test(assetId) || typeof recipeHash !== "string" || !IMPORT_HASH.test(recipeHash)
        || typeof displayName !== "string" || displayName !== displayName.normalize("NFC") || displayName.trim() !== displayName
        || IMPORT_CONTROL.test(displayName) || Array.from(displayName).length < 1 || Array.from(displayName).length > 128
        || !IMPORT_KINDS.has(kind))
        throw new RangeError("asset import metadata is invalid");
    const dependencies = input.dependencyIds;
    if (!Array.isArray(dependencies) || !Object.isFrozen(dependencies) || dependencies.length > 256) {
        throw new RangeError("asset import dependencies are invalid");
    }
    const owned: string[] = [], unique = new Set<string>();
    for (let index = 0; index < dependencies.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(dependencies, String(index));
        if (descriptor === undefined || !("value" in descriptor) || typeof descriptor.value !== "string"
            || !IMPORT_ID.test(descriptor.value) || unique.has(descriptor.value)) {
            throw new RangeError("asset import dependency is invalid");
        }
        unique.add(descriptor.value);
        owned.push(descriptor.value);
    }
    return Object.freeze({ assetId, displayName, kind, recipeHash, dependencyIds: Object.freeze(owned) });
}
function requirePreparedAssetImportBatch(prepared: PreparedAssetImportBatch): PreparedBatchState {
    const state = preparedBatchStates.get(prepared);
    if (state === undefined || !Object.isFrozen(prepared) || state.closed || state.managerState.closed
        || state.managerState.closeRequested || !state.managerState.busy)
        throw new TypeError("prepared asset import batch is closed or foreign");
    return state;
}
/** AX-ADB-091 */
export async function prepareAssetImportBatch(manager: AssetImportManager, expectedGeneration:
number, entries: readonly AssetBatchImportEntry[], adapter: AssetSha256Adapter, validator: AssetImportValidator): Promise<PreparedAssetImportBatch> {
    const state = requireAssetImportManager(manager);
    if (state.busy)
        throw new Error("asset import operation is already in progress");
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration !== state.catalog.generation)
        throw new RangeError("asset import generation is stale");
    if (!Array.isArray(entries) || !Object.isFrozen(entries) || entries.length < 1 || entries.length > 256
        || typeof validator !== "function")
        throw new RangeError("asset import batch is invalid");
    const requests: AssetImportRequest[] = [], sources: Uint8Array[] = [], ids = new Set<string>();
    for (let index = 0; index < entries.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(entries, String(index));
        if (descriptor === undefined || !("value" in descriptor) || descriptor.value === null
            || typeof descriptor.value !== "object" || Object.getPrototypeOf(descriptor.value) !== Object.prototype
            || !Object.isFrozen(descriptor.value))
            throw new TypeError("asset import batch entries must be frozen plain objects");
        const entry = descriptor.value as AssetBatchImportEntry, keys = Object.keys(entry).sort();
        const requestDescriptor = Object.getOwnPropertyDescriptor(entry, "request"), sourceDescriptor = Object.getOwnPropertyDescriptor(entry, "sourceBytes");
        if (keys.length !== 2 || keys[0] !== "request" || keys[1] !== "sourceBytes"
            || requestDescriptor === undefined || !("value" in requestDescriptor)
            || sourceDescriptor === undefined || !("value" in sourceDescriptor))
            throw new TypeError("asset import batch entry fields must be exact data properties");
        const request = copyAssetImportRequest(requestDescriptor.value as AssetImportRequest), sourceBytes = sourceDescriptor.value as unknown;
        if (!(sourceBytes instanceof Uint8Array) || ids.has(request.assetId))
            throw new RangeError("asset import batch entry is invalid or duplicated");
        ids.add(request.assetId);
        requests.push(request);
        sources.push(sourceBytes.slice());
    }
    const baseline = readAssetCatalogSnapshot(state.catalog), byId = new Map(baseline.records.map(record => [record.assetId, record]));
    for (const request of requests) {
        if (byId.has(request.assetId))
            throw new RangeError("asset import batch identities must be new");
        for (const dependencyId of request.dependencyIds)
            if (!byId.has(dependencyId))
                throw new RangeError("asset import batch must be dependency-first");
        byId.set(request.assetId, Object.freeze({} as AssetCatalogRecord));
    }
    state.busy = true;
    const candidates: AssetSourceLease[] = [], proposed: AssetCatalogRecord[] = [];
    let totalBytes = 0;
    try {
        const resolved = new Map(baseline.records.map(record => [record.assetId, record]));
        for (let index = 0; index < requests.length; index += 1) {
            const request = requests[index]!, candidate = await acquireAssetSource(state.sourceStore, sources[index]!, adapter);
            candidates.push(candidate);
            totalBytes += candidate.byteLength;
            if (state.closed || state.closeRequested || state.catalog.generation !== expectedGeneration)
                throw new RangeError("asset import batch preparation became stale");
            const dependencyKeys = request.dependencyIds.map(dependencyId => resolved.get(dependencyId)!.artifactKey);
            const artifactKey = await deriveAssetArtifactKey(candidate.verifiedHash, request.recipeHash, Object.freeze(dependencyKeys), adapter);
            const record = Object.freeze({ assetId: request.assetId, displayName: request.displayName, kind: request.kind,
                sourceHash: candidate.verifiedHash, recipeHash: request.recipeHash, artifactKey,
                dependencyIds: request.dependencyIds });
            await validator(copyAssetSourceBytes(candidate), record);
            if (state.closed || state.closeRequested || state.catalog.generation !== expectedGeneration)
                throw new RangeError("asset import batch preparation became stale");
            proposed.push(record);
            resolved.set(record.assetId, record);
        }
        const shadow = createAssetCatalog(state.catalog.maximumEntries, state.catalog.maximumEdges);
        try {
            let generation = 0;
            for (const record of baseline.records)
                generation = publishAssetCatalogRecord(shadow, generation, record);
            publishAssetCatalogBatch(shadow, generation, Object.freeze([...proposed]));
        }
        finally {
            destroyAssetCatalog(shadow);
        }
        const batchState: PreparedBatchState = { managerState: state, proposed: Object.freeze(proposed),
            candidates: Object.freeze(candidates), expectedGeneration, sourceBytes: totalBytes, closed: false };
        let facade: PreparedAssetImportBatch;
        facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true,
                get: () => batchState.closed || state.closed || state.closeRequested } })) as PreparedAssetImportBatch;
        preparedBatchStates.set(facade, batchState);
        return facade;
    }
    catch (error) {
        for (let index = candidates.length - 1; index >= 0; index -= 1)
            releaseAssetSource(candidates[index]!);
        state.busy = false;
        if (state.closeRequested)
            finishAssetImportManagerClose(state);
        throw error;
    }
}
/** AX-ADB-092 */
export function readPreparedAssetImportBatch(prepared: PreparedAssetImportBatch): PreparedAssetImportBatchSnapshot {
    const state = requirePreparedAssetImportBatch(prepared);
    return Object.freeze({ records: Object.freeze(state.proposed.map(record => Object.freeze({ ...record,
            dependencyIds: Object.freeze([...record.dependencyIds]) }))), baseGeneration: state.expectedGeneration,
        sourceBytes: state.sourceBytes });
}
/** AX-ADB-093 */
export function commitPreparedAssetImportBatch(prepared: PreparedAssetImportBatch): AssetImportBatchResult {
    const batch = requirePreparedAssetImportBatch(prepared), state = batch.managerState;
    const generation = publishAssetCatalogBatch(state.catalog, batch.expectedGeneration, batch.proposed);
    for (let index = 0; index < batch.proposed.length; index += 1)
        state.leases.set(batch.proposed[index]!.assetId, batch.candidates[index]!);
    batch.closed = true;
    state.busy = false;
    const results = batch.proposed.map(record => Object.freeze({ generation, assetId: record.assetId,
        sourceHash: record.sourceHash, artifactKey: record.artifactKey, replaced: false }));
    if (state.closeRequested)
        finishAssetImportManagerClose(state);
    return Object.freeze({ generation, results: Object.freeze(results) });
}
/** AX-ADB-094 */
export function abortPreparedAssetImportBatch(prepared: PreparedAssetImportBatch): void {
    const batch = preparedBatchStates.get(prepared);
    if (batch === undefined || !Object.isFrozen(prepared))
        throw new TypeError("prepared asset import batch is foreign");
    if (batch.closed)
        return;
    batch.closed = true;
    for (let index = batch.candidates.length - 1; index >= 0; index -= 1)
        releaseAssetSource(batch.candidates[index]!);
    batch.managerState.busy = false;
    if (batch.managerState.closeRequested)
        finishAssetImportManagerClose(batch.managerState);
}
/** AX-ADB-095 */
export async function importAssetSourceBatch(manager: AssetImportManager, expectedGeneration:
number, entries: readonly AssetBatchImportEntry[], adapter: AssetSha256Adapter, validator: AssetImportValidator): Promise<AssetImportBatchResult> {
    const prepared = await prepareAssetImportBatch(manager, expectedGeneration, entries, adapter, validator);
    try {
        return commitPreparedAssetImportBatch(prepared);
    }
    catch (error) {
        abortPreparedAssetImportBatch(prepared);
        throw error;
    }
}
/** AX-ADB-016 */
export function createAssetImportManager(maximumEntries: number, maximumEdges: number, maximumSources: number, byteBudget: number): AssetImportManager {
    if (!Number.isInteger(maximumEntries) || maximumEntries < 1 || maximumEntries > 4095
        || !Number.isInteger(maximumSources) || maximumSources < maximumEntries + 1 || maximumSources > 4096) {
        throw new RangeError("asset import manager requires one source staging slot");
    }
    const sourceStore = createAssetSourceStore(maximumSources, byteBudget);
    let catalog: AssetCatalog;
    try {
        catalog = createAssetCatalog(maximumEntries, maximumEdges);
    }
    catch (error) {
        destroyAssetSourceStore(sourceStore);
        throw error;
    }
    const state: ImportManagerState = { catalog, sourceStore, leases: new Map(), busy: false, closeRequested: false, closed: false };
    let facade: AssetImportManager;
    facade = Object.freeze(Object.defineProperties({}, {
        generation: { enumerable: true, get: () => state.closed ? 0 : catalog.generation },
        assetCount: { enumerable: true, get: () => state.closed ? 0 : catalog.entryCount },
        sourceCount: { enumerable: true, get: () => state.closed ? 0 : sourceStore.sourceCount },
        leaseCount: { enumerable: true, get: () => state.closed ? 0 : sourceStore.leaseCount },
        retainedBytes: { enumerable: true, get: () => state.closed ? 0 : sourceStore.retainedBytes },
        closed: { enumerable: true, get: () => state.closed || state.closeRequested },
    })) as AssetImportManager;
    managerStates.set(facade, state);
    return facade;
}
/** AX-ADB-017 */
export async function importAssetSource(manager: AssetImportManager, expectedGeneration: number,
request: AssetImportRequest, sourceBytes: Uint8Array, adapter: AssetSha256Adapter, validator: AssetImportValidator): Promise<AssetImportResult> {
    const prepared = await prepareAssetImport(manager, expectedGeneration, request, sourceBytes, adapter, validator);
    try {
        return commitPreparedAssetImport(prepared);
    }
    catch (error) {
        abortPreparedAssetImport(prepared);
        throw error;
    }
}
/** AX-ADB-059 */
export async function findDuplicateAssetSources(manager: AssetImportManager, sourceBytes: Uint8Array, adapter: AssetSha256Adapter): Promise<readonly string[]> {
    const state = requireAssetImportManager(manager), generation = state.catalog.generation;
    if (!(sourceBytes instanceof Uint8Array) || sourceBytes.byteLength < 1 || sourceBytes.byteLength > 268435456
        || typeof adapter !== "function")
        throw new RangeError("asset duplicate query is invalid");
    const hash = await sha256AssetBytes(sourceBytes.slice(), adapter);
    if (state.closed || state.closeRequested || state.catalog.generation !== generation)
        throw new RangeError("asset duplicate query became stale");
    return Object.freeze(readAssetCatalogSnapshot(state.catalog).records.filter(record => record.sourceHash === hash)
        .map(record => record.assetId).sort());
}
/** AX-ADB-047 */
export async function prepareAssetImport(manager: AssetImportManager, expectedGeneration: number,
request: AssetImportRequest, sourceBytes: Uint8Array, adapter: AssetSha256Adapter, validator: AssetImportValidator): Promise<PreparedAssetImport> {
    const initialState = requireAssetImportManager(manager);
    if (initialState.busy)
        throw new Error("asset import operation is already in progress");
    if (!Number.isSafeInteger(expectedGeneration) || expectedGeneration !== initialState.catalog.generation)
        throw new RangeError("asset import generation is stale");
    const ownedRequest = copyAssetImportRequest(request);
    if (typeof validator !== "function")
        throw new TypeError("asset import validator is invalid");
    initialState.busy = true;
    let candidate: AssetSourceLease | null = null;
    try {
        candidate = await acquireAssetSource(initialState.sourceStore, sourceBytes, adapter);
        if (initialState.closed || initialState.closeRequested)
            throw new TypeError("asset import manager closed during preparation");
        const snapshot = readAssetCatalogSnapshot(initialState.catalog), byId = new Map<string, AssetCatalogRecord>();
        for (const record of snapshot.records)
            byId.set(record.assetId, record);
        const dependencyKeys: string[] = [];
        for (const dependencyId of ownedRequest.dependencyIds) {
            const dependency = byId.get(dependencyId);
            if (dependency === undefined)
                throw new RangeError("asset import dependency is missing");
            dependencyKeys.push(dependency.artifactKey);
        }
        const artifactKey = await deriveAssetArtifactKey(candidate.verifiedHash, ownedRequest.recipeHash, Object.freeze(dependencyKeys), adapter);
        const proposed = Object.freeze({ assetId: ownedRequest.assetId, displayName: ownedRequest.displayName,
            kind: ownedRequest.kind, sourceHash: candidate.verifiedHash, recipeHash: ownedRequest.recipeHash, artifactKey,
            dependencyIds: ownedRequest.dependencyIds });
        await validator(copyAssetSourceBytes(candidate), proposed);
        if (initialState.closed || initialState.closeRequested || initialState.catalog.generation !== expectedGeneration)
            throw new RangeError("asset import preparation became stale");
        prevalidateAssetCatalogCandidate(initialState, proposed);
        const preparedState: PreparedState = { manager, managerState: initialState, proposed, candidate,
            expectedGeneration, replaced: initialState.leases.has(proposed.assetId), closed: false };
        let facade: PreparedAssetImport;
        facade = Object.freeze(Object.defineProperties({}, {
            closed: { enumerable: true, get: () => preparedState.closed || initialState.closed || initialState.closeRequested },
        })) as PreparedAssetImport;
        preparedStates.set(facade, preparedState);
        candidate = null;
        return facade;
    }
    catch (error) {
        if (candidate !== null)
            releaseAssetSource(candidate);
        initialState.busy = false;
        if (initialState.closeRequested)
            finishAssetImportManagerClose(initialState);
        throw error;
    }
}
/** AX-ADB-048 */
export function readPreparedAssetImport(prepared: PreparedAssetImport): PreparedAssetImportSnapshot {
    const state = requirePreparedAssetImport(prepared), record = state.proposed;
    return Object.freeze({ record: Object.freeze({ ...record, dependencyIds: Object.freeze([...record.dependencyIds]) }),
        replaced: state.replaced, baseGeneration: state.expectedGeneration });
}
/** AX-ADB-049 */
export function commitPreparedAssetImport(prepared: PreparedAssetImport): AssetImportResult {
    const preparedState = preparedStates.get(prepared);
    if (preparedState === undefined || !Object.isFrozen(prepared) || preparedState.closed
        || preparedState.managerState.closed || !preparedState.managerState.busy)
        throw new TypeError("prepared asset import is closed or foreign");
    const state = preparedState.managerState;
    const prior = state.leases.get(preparedState.proposed.assetId);
    const generation = publishAssetCatalogRecord(state.catalog, preparedState.expectedGeneration, preparedState.proposed);
    state.leases.set(preparedState.proposed.assetId, preparedState.candidate);
    preparedState.closed = true;
    state.busy = false;
    if (prior !== undefined)
        releaseAssetSource(prior);
    const result = Object.freeze({ generation, assetId: preparedState.proposed.assetId,
        sourceHash: preparedState.proposed.sourceHash, artifactKey: preparedState.proposed.artifactKey,
        replaced: preparedState.replaced });
    if (state.closeRequested)
        finishAssetImportManagerClose(state);
    return result;
}
/** AX-ADB-050 */
export function abortPreparedAssetImport(prepared: PreparedAssetImport): void {
    const preparedState = preparedStates.get(prepared);
    if (preparedState === undefined || !Object.isFrozen(prepared))
        throw new TypeError("prepared asset import is foreign");
    if (preparedState.closed)
        return;
    preparedState.closed = true;
    releaseAssetSource(preparedState.candidate);
    preparedState.managerState.busy = false;
    if (preparedState.managerState.closeRequested)
        finishAssetImportManagerClose(preparedState.managerState);
}
/** AX-ADB-018 */
export function readAssetImportSnapshot(manager: AssetImportManager): AssetCatalogSnapshot {
    return readAssetCatalogSnapshot(requireAssetImportManager(manager).catalog);
}
/** AX-ADB-019 */
export function copyImportedAssetSource(manager: AssetImportManager, assetId: string): Uint8Array {
    const state = requireAssetImportManager(manager);
    if (typeof assetId !== "string" || !IMPORT_ID.test(assetId))
        throw new RangeError("asset identity is invalid");
    const lease = state.leases.get(assetId);
    if (lease === undefined)
        throw new RangeError("imported asset is missing");
    return copyAssetSourceBytes(lease);
}
/** AX-ADB-051 */
export function previewImportedAssetDeletion(manager: AssetImportManager, assetId: string): AssetDeletionPreview {
    const state = requireAssetImportManager(manager), snapshot = readAssetCatalogSnapshot(state.catalog);
    if (!IMPORT_ID.test(assetId) || !snapshot.records.some(value => value.assetId === assetId))
        throw new RangeError("asset deletion target is invalid");
    const dependents = snapshot.records.filter(value => value.dependencyIds.includes(assetId)).map(value => value.assetId).sort();
    return Object.freeze({ assetId, generation: snapshot.generation, dependentAssetIds: Object.freeze(dependents),
        blocked: dependents.length > 0 });
}
/** AX-ADB-052 */
export function inspectAssetReimportConflict(manager:
AssetImportManager, assetId: string, expectedGeneration: number, expectedSourceHash: string): AssetReimportConflict {
    const state = requireAssetImportManager(manager),
    snapshot = readAssetCatalogSnapshot(state.catalog), record = snapshot.records.find(value => value.assetId === assetId);
    if (!IMPORT_ID.test(assetId) || !Number.isSafeInteger(expectedGeneration) || expectedGeneration < 0
        || !IMPORT_HASH.test(expectedSourceHash) || record === undefined)
        throw new RangeError("asset reimport baseline is invalid");
    return Object.freeze({ assetId, expectedGeneration, actualGeneration: snapshot.generation, expectedSourceHash,
        actualSourceHash: record.sourceHash, conflict: snapshot.generation !== expectedGeneration || record.sourceHash !== expectedSourceHash });
}
/** AX-ADB-054 */
export function deleteImportedAsset(manager: AssetImportManager, preview: AssetDeletionPreview): number {
    const state = requireAssetImportManager(manager);
    if (!Object.isFrozen(preview) || preview.blocked || preview.dependentAssetIds.length !== 0
        || preview.generation !== state.catalog.generation)
        throw new RangeError("asset deletion preview is stale or blocked");
    const lease = state.leases.get(preview.assetId);
    if (lease === undefined)
        throw new RangeError("asset deletion source is missing");
    const generation = removeAssetCatalogRecord(state.catalog, preview.generation, preview.assetId);
    state.leases.delete(preview.assetId);
    releaseAssetSource(lease);
    return generation;
}
/** AX-ADB-055 */
export async function repairImportedAssetDependency(manager: AssetImportManager, expectedGeneration:
number, assetId: string, replacedDependencyId: string, replacementDependencyId: string, adapter: AssetSha256Adapter): Promise<AssetImportResult> {
    const state = requireAssetImportManager(manager),
    snapshot = readAssetCatalogSnapshot(state.catalog), record = snapshot.records.find(value => value.assetId === assetId);
    if (snapshot.generation !== expectedGeneration || record === undefined || !IMPORT_ID.test(replacedDependencyId)
        || !IMPORT_ID.test(replacementDependencyId) || replacedDependencyId === replacementDependencyId
        || !record.dependencyIds.includes(replacedDependencyId) || !snapshot.records.some(value => value.assetId === replacementDependencyId))
        throw new RangeError("asset dependency repair is stale or invalid");
    const dependencyIds = Object.freeze(record.dependencyIds.map(value => value === replacedDependencyId
        ? replacementDependencyId : value).sort());
    if (new Set(dependencyIds).size !== dependencyIds.length)
        throw new RangeError("asset dependency repair is duplicated");
    const request = Object.freeze({ assetId: record.assetId, displayName: record.displayName, kind: record.kind,
        recipeHash: record.recipeHash, dependencyIds });
    return importAssetSource(manager, expectedGeneration, request, copyImportedAssetSource(manager, assetId), adapter, async () => { });
}
/** AX-ADB-020 */
export function destroyAssetImportManager(manager: AssetImportManager): void {
    const state = managerStates.get(manager);
    if (state === undefined || !Object.isFrozen(manager))
        throw new TypeError("asset import manager is foreign");
    if (state.closed || state.closeRequested)
        return;
    if (state.busy) {
        state.closeRequested = true;
        return;
    }
    finishAssetImportManagerClose(state);
}
