export type TypedPlacementDigestAdapter = (bytes: Uint8Array) => Promise<string>;
export type TypedPlacementAssetKind = "model" | "prefab" | "vfx" | "audio" | "material" | "animation" | "physics" | "image";
export type TypedPlacementValidation = "valid" | "warning" | "pending" | "invalid" | "source-missing" | "modified";
export interface TypedPlacementAssetRecord {
    readonly assetId: string;
    readonly displayName: string;
    readonly kind: TypedPlacementAssetKind;
    readonly sourceHash: string;
    readonly artifactKey: string;
    readonly validation: TypedPlacementValidation;
    readonly thumbnailRef: string | null;
}
export interface TypedPlacementAssetSnapshot {
    readonly generation: number;
    readonly records: readonly TypedPlacementAssetRecord[];
}
export interface TypedPlacementDraft {
    readonly name: string;
    readonly count: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly stepX: number;
    readonly stepY: number;
    readonly stepZ: number;
}
export interface TypedAssetPlacementPreview {
    readonly format: "AXASSETPLACEPREVIEW2";
    readonly assetId: string;
    readonly shortAssetId: string;
    readonly displayName: string;
    readonly kind: TypedPlacementAssetKind | null;
    readonly validation: TypedPlacementValidation | null;
    readonly sourceHash: string | null;
    readonly artifactKey: string | null;
    readonly thumbnailRef: string | null;
    readonly assetGeneration: number;
    readonly sceneId: string | null;
    readonly expectedSceneRevision: number | null;
    readonly target: "scene-entity";
    readonly draft: TypedPlacementDraft;
    readonly blockers: readonly string[];
    readonly notices: readonly string[];
    readonly canPlace: boolean;
    readonly intentDigest: string;
}
export interface TypedPlacementDelegateReceipt {
    readonly firstEntityId: string;
    readonly entityIds: readonly string[];
    readonly entityCount: number;
    readonly revision: number;
}
export interface TypedAssetPlacementReceipt {
    readonly format: "AXASSETPLACERECEIPT1";
    readonly intentDigest: string;
    readonly assetId: string;
    readonly assetGeneration: number;
    readonly sceneId: string;
    readonly beforeRevision: number;
    readonly afterRevision: number;
    readonly firstEntityId: string;
    readonly entityIds: readonly string[];
    readonly entityCount: number;
}
export interface TypedAssetPlacementCommitAdapter {
    readonly format: "AXASSETPLACECOMMITADAPTER1";
}
export interface TypedAssetPlacementCapability {
    readonly prepare: (snapshot: TypedPlacementAssetSnapshot,
    assetId: string, sceneId: string | null, sceneRevision: number | null, draft: TypedPlacementDraft) => Promise<TypedAssetPlacementPreview>;
    readonly commit:
    (preview: TypedAssetPlacementPreview, snapshot: TypedPlacementAssetSnapshot, sceneId: string, sceneRevision: number) => TypedAssetPlacementReceipt;
    readonly reconcile: (preview: TypedAssetPlacementPreview, sceneId: string, beforeSceneRevision: number) => TypedAssetPlacementReceipt;
}
export type TypedPlacementOutcome = Readonly<{
    status: "outcome";
    receipt: TypedPlacementDelegateReceipt;
}> | Readonly<{
    status: "no-outcome";
}> | Readonly<{
    status: "unknown";
}>;
const ASSET_ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u, UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
CONTROL = /[\u0000-\u001f\u007f-\u009f]/u, KINDS = new Set<TypedPlacementAssetKind>(["model",
    "prefab", "vfx", "audio", "material", "animation", "physics", "image"]), VALIDATIONS = new Set<TypedPlacementValidation>(["valid",
    "warning", "pending", "invalid", "source-missing", "modified"]), PLACEABLE = new Set<TypedPlacementAssetKind>(["model",
    "prefab", "vfx", "audio"]), previews = new WeakMap<object, TypedPlacementAssetRecord | null>(), adapters = new WeakMap<object, {
    readonly commit: (intentDigest: string, assetId: string, draft: TypedPlacementDraft, sceneId: string, expectedSceneRevision: number) => void;
    readonly lookup: (intentDigest: string) => unknown;
}>(), attempts = new WeakMap<object, {
    readonly adapter: TypedAssetPlacementCommitAdapter;
    readonly sceneId: string;
    readonly beforeRevision: number;
    phase: "ready" | "attempting" | "retryable" | "uncertain" | "complete";
    receipt: TypedAssetPlacementReceipt | null;
}>();
function exactValues(input: unknown, keys: readonly string[], label: string): readonly unknown[] {
    if (input === null || typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype || !Object.isFrozen(input))
        throw new TypeError(`${label} must be a frozen plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(input), names = Reflect.ownKeys(descriptors);
    if (names.some(name => typeof name !== "string") || names.length !== keys.length || keys.some(key => !(key in descriptors)))
        throw new TypeError(`${label} shape is invalid`);
    return keys.map(key => {
        const descriptor = descriptors[key]!;
        if (!("value" in descriptor))
            throw new TypeError(`${label} fields must be data properties`);
        return descriptor.value;
    });
}
function denseFrozenArray(input: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(input) || Object.getPrototypeOf(input) !== Array.prototype || !Object.isFrozen(input))
        throw new TypeError(`${label} must be a frozen ordinary array`);
    const descriptors = Object.getOwnPropertyDescriptors(input), lengthDescriptor = Object.getOwnPropertyDescriptor(input,
    "length"), length = lengthDescriptor !== undefined && "value" in lengthDescriptor ? lengthDescriptor.value as unknown : -1;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0 || length > maximum
        || Reflect.ownKeys(descriptors).length !== length + 1)
        throw new RangeError(`${label} capacity or density is invalid`);
    return Array.from({ length }, (_, index) => {
        const descriptor = descriptors[String(index)];
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError(`${label} entries must be data properties`);
        return descriptor.value;
    });
}
function boundedText(value: unknown, label: string, maximum: number): string {
    if (typeof value !== "string" || value !== value.normalize("NFC") || value.trim() !== value || CONTROL.test(value)
        || /[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/u.test(value)
        || Array.from(value).length < 1 || Array.from(value).length > maximum)
        throw new RangeError(`${label} is invalid`);
    return value;
}
/** Creates an opaque adapter around a governed Scene command and its durable outcome lookup. */
function createTypedAssetPlacementCommitAdapter(commit: (intentDigest: string, assetId: string, draft: TypedPlacementDraft,
sceneId: string, expectedSceneRevision: number) => void, lookup: (intentDigest: string) => unknown): TypedAssetPlacementCommitAdapter {
    if (typeof commit !== "function" || typeof lookup !== "function" || !Object.isFrozen(commit) || !Object.isFrozen(lookup))
        throw new TypeError("Typed Asset placement commit ports must be frozen functions");
    const adapter = Object.freeze({ format: "AXASSETPLACECOMMITADAPTER1" as const });
    adapters.set(adapter, { commit, lookup });
    return adapter;
}
function copyOutcome(input: unknown, liveSceneRevision: number, expectedEntityCount: number): TypedPlacementOutcome {
    if (input === null || typeof input !== "object")
        throw new TypeError("Scene placement outcome is invalid");
    const descriptor = Object.getOwnPropertyDescriptor(input, "status"), status = descriptor !== undefined && "value" in descriptor
        ? descriptor.value as unknown : null;
    if (status === "no-outcome" || status === "unknown") {
        exactValues(input, ["status"], "Scene placement outcome");
        return Object.freeze({ status });
    }
    const [outcomeStatus, receipt] = exactValues(input, ["status", "receipt"], "Scene placement outcome");
    if (outcomeStatus !== "outcome")
        throw new TypeError("Scene placement outcome status is invalid");
    return Object.freeze({ status: "outcome", receipt: copyDelegateReceipt(receipt, liveSceneRevision, expectedEntityCount) });
}
function copyDelegateReceipt(input: unknown, liveSceneRevision: number, expectedEntityCount: number): TypedPlacementDelegateReceipt {
    const [firstEntityId, entityIdsValue, entityCount, revision] = exactValues(input, ["firstEntityId", "entityIds",
        "entityCount", "revision"], "Scene placement receipt"), entityIds = denseFrozenArray(entityIdsValue, 4096, "Scene placement entity IDs");
    if (typeof firstEntityId !== "string" || !UUID7.test(firstEntityId) || !Number.isSafeInteger(entityCount)
        || entityCount !== entityIds.length || entityCount !== expectedEntityCount || !Number.isSafeInteger(revision)
        || revision !== liveSceneRevision + 1
        || entityIds[0] !== firstEntityId || new Set(entityIds).size !== entityIds.length
        || entityIds.some(value => typeof value !== "string" || !UUID7.test(value)))
        throw new TypeError("Scene placement receipt is invalid");
    return Object.freeze({ firstEntityId, entityIds: Object.freeze(entityIds as string[]), entityCount: entityCount as number,
        revision: revision as number });
}
function copyRecord(input: unknown): TypedPlacementAssetRecord {
    const [assetId, name, kind, sourceHash, artifactKey, validation, thumbnailRef]
    = exactValues(input, ["assetId", "displayName", "kind", "sourceHash", "artifactKey", "validation", "thumbnailRef"], "Asset placement record");
    if (typeof assetId !== "string" || !ASSET_ID.test(assetId) || typeof sourceHash !== "string" || !HASH.test(sourceHash)
        || typeof artifactKey !== "string" || !HASH.test(artifactKey) || typeof kind !== "string" || !KINDS.has(kind as TypedPlacementAssetKind)
        || typeof validation !== "string" || !VALIDATIONS.has(validation as TypedPlacementValidation) || thumbnailRef !== null
        && (typeof thumbnailRef !== "string" || !HASH.test(thumbnailRef)))
        throw new RangeError("Asset placement record value is invalid");
    return Object.freeze({ assetId, displayName: boundedText(name, "Asset display name", 128), kind: kind as TypedPlacementAssetKind,
        sourceHash, artifactKey, validation: validation as TypedPlacementValidation, thumbnailRef });
}
function copySnapshot(input: unknown): TypedPlacementAssetSnapshot {
    const [generation, recordsValue] = exactValues(input, ["generation", "records"], "Asset placement snapshot");
    if (!Number.isSafeInteger(generation) || (generation as number) < 0)
        throw new RangeError("Asset generation is invalid");
    const records: TypedPlacementAssetRecord[] = [], ids = new Set<string>();
    for (const value of denseFrozenArray(recordsValue, 100000, "Asset placement records")) {
        const record = copyRecord(value);
        if (ids.has(record.assetId))
            throw new RangeError("Asset placement snapshot contains duplicate IDs");
        ids.add(record.assetId);
        records.push(record);
    }
    return Object.freeze({ generation: generation as number, records: Object.freeze(records) });
}
function copyDraft(input: unknown): TypedPlacementDraft {
    const [name, count, x, y, z, stepX, stepY, stepZ] = exactValues(input,
    ["name", "count", "x", "y", "z", "stepX", "stepY", "stepZ"], "Asset placement draft"), numbers = [x, y, z, stepX, stepY, stepZ];
    if (!Number.isSafeInteger(count) || (count as number) < 1 || (count as number) > 4096
        || numbers.some(value => typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 100000))
        throw new RangeError("Asset placement draft value is invalid");
    return Object.freeze({ name: boundedText(name, "Placed entity name", 128), count: count as number, x: x as number, y: y as number,
        z: z as number, stepX: stepX as number, stepY: stepY as number, stepZ: stepZ as number });
}
function destinationReason(kind: TypedPlacementAssetKind): string {
    if (kind === "material" || kind === "image")
        return "Assign this Asset from a mesh Material field instead.";
    if (kind === "animation")
        return "Assign this Asset from an Animation component or state graph instead.";
    return "Assign this Asset from a Collider or Physics component instead.";
}
/** Candidate for AX-REQ-20260824-ASPLACE01; not production-importable. */
async function prepareTypedAssetPlacement(snapshotInput: TypedPlacementAssetSnapshot, selectedAssetId: string, activeSceneId: string | null,
expectedSceneRevision: number | null, draftInput: TypedPlacementDraft, adapter: TypedPlacementDigestAdapter): Promise<TypedAssetPlacementPreview> {
    if (typeof selectedAssetId !== "string" || !ASSET_ID.test(selectedAssetId) || activeSceneId !== null
        && (typeof activeSceneId !== "string" || !UUID7.test(activeSceneId)) || expectedSceneRevision !== null
        && (!Number.isSafeInteger(expectedSceneRevision) || expectedSceneRevision < 0) || (activeSceneId === null) !== (expectedSceneRevision === null)
        || typeof adapter !== "function")
        throw new TypeError("Typed Asset placement input is invalid");
    const snapshot = copySnapshot(snapshotInput), draft = copyDraft(draftInput),
    record = snapshot.records.find(value => value.assetId === selectedAssetId) ?? null, blockers: string[] = [], notices: string[] = [];
    if (activeSceneId === null)
        blockers.push("Open or create a Scene before placing this Asset.");
    if (record === null)
        blockers.push("The selected Asset is no longer in the current library.");
    else {
        if (!PLACEABLE.has(record.kind))
            blockers.push(destinationReason(record.kind));
        if (record.validation === "pending")
            blockers.push("Wait for Asset validation to finish before placing it.");
        else if (record.validation === "invalid")
            blockers.push("Fix the Asset validation errors before placing it.");
        else if (record.validation === "source-missing")
            blockers.push("Reconnect the missing Asset source before placing it.");
        else if (record.validation === "modified")
            blockers.push("Reimport or validate the modified Asset before placing it.");
        else if (record.validation === "warning")
            notices.push("This Asset has validation warnings. Review them before placing it.");
    }
    const body = new TextEncoder().encode(JSON.stringify({ format: "AXASSETPLACEINTENT1", assetGeneration: snapshot.generation,
        assetId: selectedAssetId, kind: record?.kind ?? null, sourceHash: record?.sourceHash ?? null, artifactKey: record?.artifactKey ?? null,
        validation: record?.validation
            ?? null, sceneId: activeSceneId, expectedSceneRevision, target: "scene-entity", draft })), intentDigest = await adapter(body.slice());
    if (typeof intentDigest !== "string" || !HASH.test(intentDigest))
        throw new TypeError("Typed Asset placement digest output is invalid");
    const preview = Object.freeze({ format: "AXASSETPLACEPREVIEW2" as const,
        assetId: selectedAssetId, shortAssetId: selectedAssetId.slice(0, 8), displayName: record?.displayName ?? "Missing Asset",
        kind: record?.kind ?? null, validation: record?.validation ?? null, sourceHash: record?.sourceHash ?? null,
        artifactKey: record?.artifactKey ?? null, thumbnailRef: record?.thumbnailRef ?? null, assetGeneration: snapshot.generation,
        sceneId: activeSceneId, expectedSceneRevision, target: "scene-entity" as const, draft, blockers: Object.freeze(blockers),
        notices: Object.freeze(notices), canPlace: blockers.length === 0, intentDigest });
    previews.set(preview, record);
    return preview;
}
function validateCommitAuthority(preview: TypedAssetPlacementPreview,
liveSnapshotInput: TypedPlacementAssetSnapshot, liveSceneId: string, liveSceneRevision: number, adapter: TypedAssetPlacementCommitAdapter): void {
    const preparedRecord = previews.get(preview);
    if (preparedRecord === undefined || preparedRecord === null || !Object.isFrozen(preview) || !preview.canPlace
        || adapters.get(adapter) === undefined || !Object.isFrozen(adapter))
        throw new TypeError("Asset placement preview or adapter is unavailable");
    if (typeof liveSceneId !== "string" || !UUID7.test(liveSceneId) || !Number.isSafeInteger(liveSceneRevision)
        || liveSceneRevision < 0)
        throw new TypeError("Asset placement commit input is invalid");
    const live = copySnapshot(liveSnapshotInput), record = live.records.find(value => value.assetId === preview.assetId);
    if (live.generation !== preview.assetGeneration || record === undefined || record.sourceHash !== preview.sourceHash
        || record.artifactKey !== preview.artifactKey || record.kind !== preview.kind || record.validation !== preview.validation)
        throw new RangeError("The Asset changed after preview. Review placement again.");
    if (liveSceneId !== preview.sceneId || liveSceneRevision !== preview.expectedSceneRevision)
        throw new RangeError("The active Scene changed after preview. Review placement again.");
}
function finalReceipt(preview:
TypedAssetPlacementPreview, sceneId: string, beforeRevision: number, receipt: TypedPlacementDelegateReceipt): TypedAssetPlacementReceipt {
    return Object.freeze({ format: "AXASSETPLACERECEIPT1", intentDigest: preview.intentDigest, assetId: preview.assetId,
        assetGeneration: preview.assetGeneration, sceneId, beforeRevision, afterRevision: receipt.revision,
        firstEntityId: receipt.firstEntityId, entityIds: receipt.entityIds, entityCount: receipt.entityCount });
}
function readOutcome(preview: TypedAssetPlacementPreview, adapter: TypedAssetPlacementCommitAdapter, beforeRevision: number): TypedPlacementOutcome {
    return copyOutcome(adapters.get(adapter)!.lookup(preview.intentDigest), beforeRevision, preview.draft.count);
}
/** Reads a delayed durable outcome without invoking the Scene command. Completed reconciliation is idempotent. */
function reconcileTypedAssetPlacement(preview: TypedAssetPlacementPreview,
originalSceneId: string, beforeSceneRevision: number, adapter: TypedAssetPlacementCommitAdapter): TypedAssetPlacementReceipt {
    if (previews.get(preview) === undefined || !Object.isFrozen(preview) || adapters.get(adapter) === undefined
        || typeof originalSceneId !== "string" || !UUID7.test(originalSceneId) || !Number.isSafeInteger(beforeSceneRevision)
        || beforeSceneRevision < 0)
        throw new TypeError("Asset placement reconciliation input is invalid");
    const state = attempts.get(preview);
    if (state === undefined)
        throw new TypeError("Asset placement has not been attempted");
    if (state.adapter !== adapter || state.sceneId !== originalSceneId || state.beforeRevision !== beforeSceneRevision)
        throw new TypeError("Asset placement reconciliation authority does not match the original attempt");
    if (state.phase === "attempting")
        throw new TypeError("Asset placement is already being attempted");
    if (state.phase === "complete")
        return state.receipt!;
    let outcome: TypedPlacementOutcome;
    try {
        outcome = readOutcome(preview, adapter, beforeSceneRevision);
    }
    catch (error) {
        state.phase = "uncertain";
        throw new TypeError(`Scene placement outcome is still unknown: ${error instanceof Error ? error.message : "lookup failed"}`);
    }
    if (outcome.status === "outcome") {
        state.receipt = finalReceipt(preview, originalSceneId, beforeSceneRevision, outcome.receipt);
        state.phase = "complete";
        return state.receipt;
    }
    if (outcome.status === "unknown") {
        state.phase = "uncertain";
        throw new TypeError("Scene placement outcome is still unknown");
    }
    if (state.phase !== "retryable")
        state.phase = "uncertain";
    throw new TypeError(state.phase === "retryable" ? "Scene placement has no outcome and may be retried"
        : "Scene placement has no durable outcome; reconciliation is still required");
}
/** Attempts one revision-fenced Scene mutation; retry is possible only after the same adapter proves no outcome. */
function commitTypedAssetPlacement(preview: TypedAssetPlacementPreview, liveSnapshotInput:
TypedPlacementAssetSnapshot, liveSceneId: string, liveSceneRevision: number, adapter: TypedAssetPlacementCommitAdapter): TypedAssetPlacementReceipt {
    const prior = attempts.get(preview);
    if (prior !== undefined) {
        if (prior.adapter !== adapter)
            throw new TypeError("Asset placement is bound to a different commit authority");
        if (prior.phase === "complete")
            return prior.receipt!;
        if (prior.phase === "attempting")
            throw new TypeError("Asset placement is already being attempted");
        if (prior.phase !== "retryable")
            return reconcileTypedAssetPlacement(preview, liveSceneId, liveSceneRevision, adapter);
    }
    validateCommitAuthority(preview, liveSnapshotInput, liveSceneId, liveSceneRevision, adapter);
    const ports = adapters.get(adapter)!;
    const state = prior ?? { adapter, sceneId: liveSceneId, beforeRevision: liveSceneRevision,
        phase: "ready" as const, receipt: null };
    attempts.set(preview, state);
    if (state.phase === "ready") {
        let initial: TypedPlacementOutcome;
        try {
            initial = readOutcome(preview, adapter, liveSceneRevision);
        }
        catch (error) {
            state.phase = "uncertain";
            throw new TypeError(`Scene placement outcome is unknown before commit: ${error instanceof Error
                ? error.message : "lookup failed"}`);
        }
        if (initial.status === "outcome") {
            state.receipt = finalReceipt(preview, liveSceneId, liveSceneRevision, initial.receipt);
            state.phase = "complete";
            return state.receipt;
        }
        if (initial.status === "unknown") {
            state.phase = "uncertain";
            throw new TypeError("Scene placement outcome is unknown before commit");
        }
    }
    state.phase = "attempting";
    let commandError: unknown = null;
    try {
        ports.commit(preview.intentDigest, preview.assetId, preview.draft, liveSceneId, liveSceneRevision);
    }
    catch (error) {
        commandError = error;
    }
    let outcome: TypedPlacementOutcome;
    try {
        outcome = readOutcome(preview, adapter, liveSceneRevision);
    }
    catch (error) {
        state.phase = "uncertain";
        throw new TypeError(`Scene placement outcome is unknown after commit: ${error instanceof Error
            ? error.message : "lookup failed"}`);
    }
    if (outcome.status === "outcome") {
        state.receipt = finalReceipt(preview, liveSceneId, liveSceneRevision, outcome.receipt);
        state.phase = "complete";
        return state.receipt;
    }
    if (outcome.status === "unknown") {
        state.phase = "uncertain";
        throw new TypeError("Scene placement outcome is unknown after commit");
    }
    if (commandError !== null) {
        state.phase = "retryable";
        throw commandError;
    }
    state.phase = "uncertain";
    throw new TypeError("Scene placement command returned without a durable outcome");
}
/** AX-AST-143 */
export function createTypedAssetPlacementCapability(digest:
TypedPlacementDigestAdapter, commit: (intentDigest: string, assetId: string, draft: TypedPlacementDraft,
sceneId: string, expectedSceneRevision: number) => void, lookup: (intentDigest: string) => unknown): TypedAssetPlacementCapability {
    if (typeof digest !== "function" || !Object.isFrozen(digest))
        throw new TypeError("Typed Asset placement digest port must be a frozen function");
    const adapter = createTypedAssetPlacementCommitAdapter(commit, lookup), capability = Object.freeze({
        prepare: Object.freeze((snapshot: TypedPlacementAssetSnapshot, assetId: string, sceneId: string | null, sceneRevision:
        number | null, draft: TypedPlacementDraft) => prepareTypedAssetPlacement(snapshot, assetId, sceneId, sceneRevision, draft, digest)),
        commit: Object.freeze((preview: TypedAssetPlacementPreview, snapshot: TypedPlacementAssetSnapshot,
        sceneId: string, sceneRevision: number) => commitTypedAssetPlacement(preview, snapshot, sceneId, sceneRevision, adapter)),
        reconcile: Object.freeze((preview: TypedAssetPlacementPreview,
        sceneId: string, beforeSceneRevision: number) => reconcileTypedAssetPlacement(preview, sceneId, beforeSceneRevision, adapter))
    });
    return capability;
}
