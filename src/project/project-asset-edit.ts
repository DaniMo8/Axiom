import type { AssetCatalogRecord } from "../assets/asset-catalog.ts";
import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { encodeProjectFile } from "./project-document.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { validateProjectEnvelope, type ProjectBlobDescriptor, type ProjectEnvelopeV1 } from "./project-envelope.ts";
import type { ProjectCommandRecord } from "./project-journal.ts";
export interface ProjectAssetImportEdit {
    readonly baseRevision: number;
    readonly resultRevision: number;
    readonly closed: boolean;
}
interface EditState {
    before: ProjectEnvelopeV1 | null;
    after: ProjectEnvelopeV1 | null;
    command: ProjectCommandRecord | null;
    closed: boolean;
}
const states = new WeakMap<ProjectAssetImportEdit, EditState>();
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u;
const LIMITS = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
function cloneFrozen<T>(value: T): T {
    const text = canonicalizeProjectValue(value, LIMITS);
    const clone = decodeCanonicalProjectValue(new TextEncoder().encode(text), LIMITS);
    const freeze = (candidate: unknown): void => {
        if (typeof candidate !== "object" || candidate === null || Object.isFrozen(candidate))
            return;
        for (const child of Object.values(candidate))
            freeze(child);
        Object.freeze(candidate);
    };
    freeze(clone);
    return clone as T;
}
function requireEdit(edit: ProjectAssetImportEdit): EditState {
    const state = states.get(edit);
    if (state === undefined || !Object.isFrozen(edit))
        throw new TypeError("project asset import edit is foreign");
    if (state.closed || state.before === null || state.after === null || state.command === null)
        throw new Error("project asset import edit is closed");
    return state;
}
function exactCatalogRecord(record: AssetCatalogRecord): string {
    if (typeof record !== "object" || record === null || !Object.isFrozen(record)
        || JSON.stringify(Object.keys(record))
            !== '["assetId","displayName","kind","sourceHash","recipeHash","artifactKey","dependencyIds"]'
        || !ID.test(record.assetId) || !HASH.test(record.sourceHash) || !HASH.test(record.recipeHash)
        || !HASH.test(record.artifactKey)
        || !["model", "image", "animation", "material", "audio", "scene"].includes(record.kind)
        || typeof record.displayName !== "string"
        || !Array.isArray(record.dependencyIds) || !Object.isFrozen(record.dependencyIds))
        throw new RangeError("project asset catalog record is invalid");
    for (const field of Object.keys(record)) {
        const descriptor = Object.getOwnPropertyDescriptor(record, field);
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError("project asset catalog record uses an accessor");
    }
    for (let index = 0; index < record.dependencyIds.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(record.dependencyIds, String(index));
        if (descriptor === undefined || !("value" in descriptor) || !ID.test(String(descriptor.value)))
            throw new RangeError("project asset catalog dependency is invalid");
    }
    return canonicalizeProjectValue(record, LIMITS);
}
/** AX-PRJ-039 */
export async function createProjectAssetImportEdit(project: ProjectEnvelopeV1, catalogRecord: AssetCatalogRecord,
blobRecord: ProjectBlobDescriptor, projectAssetId: string, commandId: string, adapter: ProjectSha256Adapter): Promise<ProjectAssetImportEdit> {
    const catalogFingerprint = exactCatalogRecord(catalogRecord);
    if (typeof blobRecord !== "object" || blobRecord === null || !Object.isFrozen(blobRecord)
        || JSON.stringify(Object.keys(blobRecord)) !== '["sha256","byteLength","mime"]'
        || blobRecord.sha256 !== catalogRecord.sourceHash || !Number.isSafeInteger(blobRecord.byteLength)
        || blobRecord.byteLength < 0 || blobRecord.byteLength > 268435456
        || !UUID_V7.test(projectAssetId) || !UUID_V7.test(commandId) || projectAssetId === commandId
        || typeof adapter !== "function")
        throw new RangeError("project asset import edit input is invalid");
    const before = validateProjectEnvelope(project);
    if (before.revision === Number.MAX_SAFE_INTEGER)
        throw new RangeError("project asset import revision is exhausted");
    const existingIds = new Set<string>();
    for (const section of [before.worlds, before.assets, before.scenes, before.gameplay, before.data])
        for (const entry of section)
            existingIds.add(entry.id);
    const matching = before.assets.filter(asset => typeof asset.payload === "object" && asset.payload !== null
        && !Array.isArray(asset.payload) && (asset.payload as Record<string, unknown>)["sourceKey"] === catalogRecord.assetId);
    if (matching.length > 1 || matching.length === 1 && matching[0]!.id !== projectAssetId
        || matching.length === 0 && existingIds.has(projectAssetId) || existingIds.has(commandId))
        throw new RangeError("project asset identity or source key is ambiguous");
    const payload = Object.freeze({ sourceKey: catalogRecord.assetId, sourceHash: catalogRecord.sourceHash,
        recipeHash: catalogRecord.recipeHash, artifactKey: catalogRecord.artifactKey,
        blobSha256: blobRecord.sha256, mime: blobRecord.mime,
        dependencyIds: Object.freeze([...catalogRecord.dependencyIds]) });
    const kind = catalogRecord.kind === "model" ? "model.gltf" : catalogRecord.kind === "image" ? "texture.axiom"
        : catalogRecord.kind === "animation" ? "animation.axiom" : catalogRecord.kind === "material" ? "material.axiom"
            : catalogRecord.kind === "audio" ? "audio.axiom" : "scene.axiom";
    const entry = Object.freeze({ id: projectAssetId, name: catalogRecord.displayName, kind, payload });
    const assets = matching.length === 0 ? [...before.assets, entry]
        : before.assets.map(asset => asset.id === projectAssetId ? entry : asset);
    const blobs = new Map<string, ProjectBlobDescriptor>();
    for (const descriptor of before.blobs) {
        if (blobs.has(descriptor.sha256))
            throw new RangeError("project blob descriptor is duplicated");
        blobs.set(descriptor.sha256, descriptor);
    }
    blobs.set(blobRecord.sha256, blobRecord);
    if (matching.length === 1) {
        const oldPayload = matching[0]!.payload as Record<string, unknown>, oldDigest = oldPayload["blobSha256"];
        if (typeof oldDigest === "string" && oldDigest !== blobRecord.sha256) {
            const retained = assets.some(asset => asset.id !== projectAssetId && typeof asset.payload === "object"
                && asset.payload !== null && !Array.isArray(asset.payload)
                && (asset.payload as Record<string, unknown>)["blobSha256"] === oldDigest);
            if (!retained)
                blobs.delete(oldDigest);
        }
    }
    const after = validateProjectEnvelope({ ...before, revision: before.revision + 1, assets,
        blobs: [...blobs.values()].sort((left, right) => left.sha256 < right.sha256 ? -1 : 1) });
    const previousHash = await sha256ProjectBytes(encodeProjectFile(before), adapter);
    const resultHash = await sha256ProjectBytes(encodeProjectFile(after), adapter);
    if (exactCatalogRecord(catalogRecord) !== catalogFingerprint)
        throw new Error("project asset catalog record changed during edit");
    const operation = matching.length === 0 ? "add-project-asset" : "replace-project-asset";
    const inverse = matching.length === 0 ? { operation: "remove-project-asset", projectAssetId }
        : { operation: "restore-project-asset", asset: matching[0], blobs: before.blobs };
    const command = cloneFrozen<ProjectCommandRecord>({ id: commandId, baseRevision: before.revision,
        resultRevision: after.revision, previousHash, resultHash, payload: { operation, asset: entry, blob: blobRecord },
        inverse, checkpointBarrier: false, readIds: matching.length === 0 ? [] : [projectAssetId], writeIds: [projectAssetId] });
    const state: EditState = { before, after, command, closed: false };
    let owner: ProjectAssetImportEdit;
    owner = Object.freeze(Object.defineProperties({}, {
        baseRevision: { enumerable: true, get: () => state.closed || state.before === null ? 0 : state.before.revision },
        resultRevision: { enumerable: true, get: () => state.closed || state.after === null ? 0 : state.after.revision },
        closed: { enumerable: true, get: () => state.closed },
    })) as ProjectAssetImportEdit;
    states.set(owner, state);
    return owner;
}
/** AX-PRJ-040 */
export function applyProjectAssetImportEdit(edit: ProjectAssetImportEdit, direction: "forward" | "inverse"): ProjectEnvelopeV1 {
    const state = requireEdit(edit);
    if (direction !== "forward" && direction !== "inverse")
        throw new TypeError("project asset edit direction is invalid");
    return validateProjectEnvelope(direction === "forward" ? state.after! : state.before!);
}
/** AX-PRJ-041 */
export function readProjectAssetImportCommand(edit: ProjectAssetImportEdit): ProjectCommandRecord {
    return cloneFrozen(requireEdit(edit).command!);
}
/** AX-PRJ-042 */
export function destroyProjectAssetImportEdit(edit: ProjectAssetImportEdit): void {
    const state = states.get(edit);
    if (state === undefined || !Object.isFrozen(edit))
        throw new TypeError("project asset import edit is foreign");
    if (state.closed)
        return;
    state.before = null;
    state.after = null;
    state.command = null;
    state.closed = true;
}
