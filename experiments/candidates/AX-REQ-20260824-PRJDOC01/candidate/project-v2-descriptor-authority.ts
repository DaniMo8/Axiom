import { validateProjectStableId, type ProjectStableId } from "../../../../src/project/project-domain-identity.ts";
import { type ProjectAuthoringDomain, type ProjectManifestV2 } from "../../../../src/project/project-manifest-v2.ts";
import { consumeProjectV2NominalManifestOwner,
    validateAndConsumeProjectV2Manifest,
    type ProjectV2NominalManifestOwnerCandidate } from "./project-v2-nominal-manifest-owner.ts";
export interface ProjectV2DocumentDescriptorCandidate {
    readonly id: ProjectStableId;
    readonly payloadHash: string;
    readonly revision: number;
}
export interface ProjectV2BlobDescriptorCandidate {
    readonly sha256: string;
    readonly byteLength: number;
    readonly mime: string;
}
export interface ProjectV2DescriptorAuthorityCandidate {
    readonly format: "AXPRJDESCAUTH2";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly documentCount: number;
    readonly blobCount: number;
    readonly blobBytes: number;
}
export interface ProjectV2DescriptorCreationProfileCandidate {
    readonly manifestValidation: number;
    readonly topLevelDescriptorScanning: number;
    readonly manifestClosureIndex: number;
    readonly documentValidationAndIndex: number;
    readonly documentSorting: number;
    readonly blobValidationAndIndex: number;
    readonly blobSorting: number;
    readonly closureAndPublication: number;
    readonly total: number;
}
interface State {
    active: boolean;
    groups: Record<ProjectAuthoringDomain, readonly ProjectV2DocumentDescriptorCandidate[]>;
    readonly documents: Map<string, ProjectV2DocumentDescriptorCandidate>;
    blobs: readonly ProjectV2BlobDescriptorCandidate[];
    readonly blobIndex: Map<string, ProjectV2BlobDescriptorCandidate>;
}
const SHA256 = /^[0-9a-f]{64}$/u, MIME = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/u;
const MAXIMUM_RECORDS = 262144;
const states = new WeakMap<ProjectV2DescriptorAuthorityCandidate, State>();
const EMPTY_DOCUMENTS: readonly ProjectV2DocumentDescriptorCandidate[] = Object.freeze([]);
const EMPTY_BLOBS: readonly ProjectV2BlobDescriptorCandidate[] = Object.freeze([]);
const EMPTY_GROUPS = Object.freeze({ game: EMPTY_DOCUMENTS, scene: EMPTY_DOCUMENTS,
    asset: EMPTY_DOCUMENTS, data: EMPTY_DOCUMENTS });
function exactFrozenArray(value: unknown, label: string): asserts value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > MAXIMUM_RECORDS)
        throw new RangeError(`${label} array is invalid`);
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key === "symbol") || keys.length !== value.length + 1
        || !keys.includes("length"))
        throw new RangeError(`${label} array is invalid`);
    for (let index = 0; index < value.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable)
            throw new RangeError(`${label} array is invalid`);
    }
}
function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object"
        || value === null || Array.isArray(value) || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null))
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value), names = Reflect.ownKeys(descriptors);
    if (names.some(key => typeof key === "symbol") || names.length !== keys.length)
        throw new TypeError(`${label} fields are invalid`);
    const result: Record<string, unknown> = {};
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} fields are invalid`);
        result[key] = descriptor.value;
    }
    return result;
}
function domainFor(id: ProjectStableId): ProjectAuthoringDomain {
    if (id.kind === "game-document")
        return "game";
    if (id.kind === "scene")
        return "scene";
    if (id.kind === "asset")
        return "asset";
    if (id.kind === "data-schema")
        return "data";
    throw new RangeError("project document descriptor kind is not a Manifest root kind");
}
function validatedIdKey(id: ProjectStableId): string {
    // The caller has just validated and cloned the ID. Calling
    // projectStableIdKey here would perform the complete hostile-object scan a
    // second time, including in every sort comparison.
    return `${id.kind}:${id.value}`;
}
function ownedDocument(value: unknown): ProjectV2DocumentDescriptorCandidate {
    const record = exact(value, ["id", "payloadHash", "revision"],
    "project document descriptor"), id = validateProjectStableId(record["id"]), hash = record["payloadHash"], revision = record["revision"];
    domainFor(id);
    if (typeof hash !== "string" || !SHA256.test(hash) || typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0)
        throw new RangeError("project document descriptor authority is invalid");
    return Object.freeze({ id, payloadHash: hash, revision });
}
function ownedBlob(value: unknown): ProjectV2BlobDescriptorCandidate {
    const record = exact(value,
    ["sha256", "byteLength", "mime"], "project blob descriptor"), sha256 = record["sha256"], byteLength = record["byteLength"], mime = record["mime"];
    if (typeof sha256 !== "string" || !SHA256.test(sha256)
        || typeof byteLength !== "number" || !Number.isSafeInteger(byteLength) || byteLength < 0 || typeof mime !== "string" || !MIME.test(mime))
        throw new RangeError("project blob descriptor authority is invalid");
    return Object.freeze({ sha256, byteLength, mime });
}
function stateOf(owner: ProjectV2DescriptorAuthorityCandidate): State {
    if (typeof owner !== "object" || owner === null)
        throw new TypeError("project descriptor owner is foreign");
    const state = states.get(owner);
    if (state === undefined)
        throw new TypeError("project descriptor owner is foreign");
    if (!state.active)
        throw new Error("project descriptor owner is destroyed");
    return state;
}
/** Cold Open/Save/Build boundary: validates and owns the complete closure exactly once. */
function createInternal(manifestValue: ProjectManifestV2, documentsValue:
readonly ProjectV2DocumentDescriptorCandidate[], blobsValue: readonly ProjectV2BlobDescriptorCandidate[],
marks?: number[], manifestAlreadyMeasured = false): ProjectV2DescriptorAuthorityCandidate {
    const mark = (): void => { if (marks !== undefined) marks.push(performance.now()); };
    if (!manifestAlreadyMeasured)
        mark();
    const manifest = manifestValue;
    if (!manifestAlreadyMeasured)
        mark();
    exactFrozenArray(documentsValue, "project document descriptor");
    exactFrozenArray(blobsValue, "project blob descriptor");
    mark();
    const expected = new Map<string, ProjectAuthoringDomain>();
    for (const domain of ["game", "scene", "asset", "data"] as const)
        for (const id of manifest[domain].rootIds)
            expected.set(validatedIdKey(id), domain);
    mark();
    const mutableGroups: Record<ProjectAuthoringDomain, ProjectV2DocumentDescriptorCandidate[]> = { game: [], scene: [], asset: [], data: [] };
    const documents = new Map<string, ProjectV2DocumentDescriptorCandidate>(), raw = new Set<string>();
    for (const candidate of documentsValue) {
        const document = ownedDocument(candidate), key = validatedIdKey(document.id), domain = domainFor(document.id);
        if (documents.has(key) || raw.has(document.id.value) || expected.get(key) !== domain || document.revision > manifest.projectRevision)
            throw new RangeError("project document descriptors do not exactly resolve Manifest roots");
        documents.set(key, document);
        raw.add(document.id.value);
        mutableGroups[domain].push(document);
    }
    mark();
    if (documents.size !== expected.size)
        throw new Error("project document descriptors omit a Manifest root");
    for (const values of Object.values(mutableGroups))
        values.sort((left, right) => {
            const leftKey = validatedIdKey(left.id), rightKey = validatedIdKey(right.id);
            return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
        });
    mark();
    const groups = Object.freeze({ game: Object.freeze(mutableGroups
            .game), scene: Object.freeze(mutableGroups.scene), asset: Object.freeze(mutableGroups.asset), data: Object.freeze(mutableGroups.data) });
    const blobs: ProjectV2BlobDescriptorCandidate[] = [], blobIndex = new Map<string, ProjectV2BlobDescriptorCandidate>();
    let blobBytes = 0;
    for (const candidate of blobsValue) {
        const blob = ownedBlob(candidate);
        if (blobIndex.has(blob.sha256))
            throw new RangeError("project blob descriptor is duplicated");
        blobIndex.set(blob.sha256, blob);
        blobs.push(blob);
        blobBytes += blob.byteLength;
        if (!Number.isSafeInteger(blobBytes))
            throw new RangeError("project blob descriptor byte total is unsafe");
    }
    mark();
    blobs.sort((left, right) => left.sha256 < right.sha256 ? -1 : left.sha256 > right.sha256 ? 1 : 0);
    mark();
    if (blobBytes !== manifest.blobAuthority.totalBytes
        || blobs.length !== manifest.blobAuthority.blobIds.length || blobs.some((blob, index) => blob.sha256 !== manifest.blobAuthority.blobIds[index]))
        throw new Error("project blob descriptors do not close over Manifest blob authority");
    const owner = Object.freeze({ format: "AXPRJDESCAUTH2" as const,
        projectId: manifest.projectId, projectRevision: manifest.projectRevision, documentCount: documents.size, blobCount: blobs.length, blobBytes });
    states.set(owner, { active: true, groups, documents, blobs: Object.freeze(blobs), blobIndex });
    mark();
    return owner;
}
/** Cold Open/Save/Build boundary: validates and owns the complete closure exactly once. */
export function createProjectV2DescriptorAuthority(manifestValue: ProjectManifestV2, documentsValue:
readonly ProjectV2DocumentDescriptorCandidate[], blobsValue: readonly ProjectV2BlobDescriptorCandidate[]): ProjectV2DescriptorAuthorityCandidate {
    const consumed = validateAndConsumeProjectV2Manifest(manifestValue);
    return createInternal(consumed.manifest, documentsValue, blobsValue);
}
/** Trusted downstream boundary: accepts only an authentic, live, exact-revision owner. */
export function createProjectV2DescriptorAuthorityFromManifestOwner(
    nominalOwner: ProjectV2NominalManifestOwnerCandidate,
    expectedProjectId: string,
    expectedProjectRevision: number,
    documentsValue: readonly ProjectV2DocumentDescriptorCandidate[],
    blobsValue: readonly ProjectV2BlobDescriptorCandidate[]
): ProjectV2DescriptorAuthorityCandidate {
    const consumed = consumeProjectV2NominalManifestOwner(nominalOwner,
        expectedProjectId, expectedProjectRevision);
    return createInternal(consumed.manifest, documentsValue, blobsValue);
}
/** Diagnostic-only phase attribution; creates and immediately destroys the same authority. */
export function profileProjectV2DescriptorAuthorityCreation(manifestValue: ProjectManifestV2, documentsValue:
readonly ProjectV2DocumentDescriptorCandidate[], blobsValue: readonly ProjectV2BlobDescriptorCandidate[]): ProjectV2DescriptorCreationProfileCandidate {
    const marks: number[] = [performance.now()];
    const consumed = validateAndConsumeProjectV2Manifest(manifestValue);
    marks.push(performance.now());
    const owner = createInternal(consumed.manifest, documentsValue, blobsValue, marks, true);
    destroyProjectV2DescriptorAuthority(owner);
    const phase = (index: number): number => marks[index + 1]! - marks[index]!;
    return Object.freeze({ manifestValidation: phase(0), topLevelDescriptorScanning: phase(1), manifestClosureIndex: phase(2),
        documentValidationAndIndex: phase(3), documentSorting: phase(4), blobValidationAndIndex: phase(5), blobSorting: phase(6),
        closureAndPublication: phase(7), total: marks[8]! - marks[0]! });
}
export function projectV2DescriptorDomain(owner:
ProjectV2DescriptorAuthorityCandidate, domain: ProjectAuthoringDomain): readonly ProjectV2DocumentDescriptorCandidate[] {
    if (domain !== "game" && domain !== "scene" && domain !== "asset" && domain !== "data")
        throw new RangeError("project descriptor domain is invalid");
    return stateOf(owner).groups[domain];
}
export function projectV2DocumentDescriptor(owner:
ProjectV2DescriptorAuthorityCandidate, idValue: ProjectStableId): ProjectV2DocumentDescriptorCandidate | null {
    const id = validateProjectStableId(idValue);
    domainFor(id);
    return stateOf(owner).documents.get(validatedIdKey(id)) ?? null;
}
export function projectV2BlobDescriptor(owner: ProjectV2DescriptorAuthorityCandidate, sha256: string): ProjectV2BlobDescriptorCandidate | null {
    if (typeof sha256 !== "string" || !SHA256.test(sha256))
        throw new RangeError("project blob digest is invalid");
    return stateOf(owner).blobIndex.get(sha256) ?? null;
}
export function projectV2BlobDescriptors(owner:
ProjectV2DescriptorAuthorityCandidate): readonly ProjectV2BlobDescriptorCandidate[] { return stateOf(owner).blobs; }
export function destroyProjectV2DescriptorAuthority(owner: ProjectV2DescriptorAuthorityCandidate): void {
    if (typeof owner !== "object" || owner === null || !states.has(owner))
        throw new TypeError("project descriptor owner is foreign");
    const state = states.get(owner)!;
    if (!state.active)
        return;
    state.active = false;
    state.documents.clear();
    state.blobIndex.clear();
    state.groups = EMPTY_GROUPS;
    state.blobs = EMPTY_BLOBS;
}
