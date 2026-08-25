import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../../src/project/project-canonical.ts";
import { validateProjectStableId, type ProjectStableId } from "../../src/project/project-domain-identity.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "../../src/project/project-digest.ts";
import type { ProjectDomainRevisions } from "../../src/project/project-reference-closure.ts";
import { issueProjectV2NominalManifestOwner } from "../candidates/AX-REQ-20260824-PRJDOC01/candidate/project-v2-nominal-manifest-owner.ts";
import { createProjectV2DescriptorAuthorityFromManifestOwner,
    type ProjectV2DescriptorAuthorityCandidate } from "../candidates/AX-REQ-20260824-PRJDOC01/candidate/project-v2-descriptor-authority.ts";

export type NativeSnapshotDomain = "game" | "scene" | "asset" | "data";
export interface NativeSnapshotDocumentDescriptor {
    readonly id: ProjectStableId; readonly schemaId: string; readonly schemaVersion: number;
    readonly revision: number; readonly payloadHash: string; readonly byteLength: number;
    readonly blobIndexDigest: string | null; readonly referenceIndexDigest: string | null;
}
export interface NativeSnapshotDomainAuthority {
    readonly revision: number; readonly indexDigest: string;
    readonly rootIds: readonly ProjectStableId[];
    readonly documents: readonly NativeSnapshotDocumentDescriptor[];
}
export interface NativeSnapshotBlobDescriptor {
    readonly sha256: string; readonly byteLength: number; readonly mime: string;
    readonly role: "source" | "authored" | "derived";
}
export interface NativeProjectSnapshotV2 {
    readonly format: "AXPROJECTSNAPSHOT2"; readonly schemaVersion: 2;
    readonly project: Readonly<{ id: string; revision: number; parentCheckpointDigest: string | null }>;
    readonly domains: Readonly<Record<NativeSnapshotDomain, NativeSnapshotDomainAuthority>>;
    readonly blobs: Readonly<{ generation: number; totalBytes: number; records: readonly NativeSnapshotBlobDescriptor[] }>;
    readonly settings: Readonly<{ revision: number; title: string; slug: string; entryGameId: string | null;
        startSceneId: string | null; target: "web"; quality: "low" | "balanced" | "high"; offline: boolean }>;
    readonly capabilities: Readonly<{ revision: number; requirementRevision: number; requirementDigest: string;
        locks: readonly Readonly<{ contractId: string; version: string; evidenceHash: string }>[] }>;
    readonly references: Readonly<{ digest: string; domainRevisions: ProjectDomainRevisions }>;
    readonly migration: Readonly<{ sourceSchemaVersion: 1 | 2; sourceHash: string | null;
        migrationReceiptDigest: string | null }>;
}

const SHA = /^[0-9a-f]{64}$/u, UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const SCHEMA = /^[a-z][a-z0-9.-]{0,63}:[a-z][a-z0-9._-]{0,63}$/u;
const MIME = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/u;
const CONTRACT = /^AX-(?:[A-Z0-9]+-)+\d+$/u, VERSION = /^\d+\.\d+\.\d+$/u;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const LIMITS = Object.freeze({ maximumDepth: 32, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 });
const domains = ["game", "scene", "asset", "data"] as const;

function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || Object.getPrototypeOf(value) !== Object.prototype)
        throw new TypeError(`${label} must be a plain object`);
    const descriptors = Object.getOwnPropertyDescriptors(value), names = Reflect.ownKeys(descriptors);
    if (names.some(name => typeof name === "symbol") || names.length !== keys.length)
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
function array(value: unknown, maximum: number, label: string): readonly unknown[] {
    if (!Array.isArray(value) || value.length > maximum || Object.keys(value).length !== value.length)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function integer(value: unknown, label: string): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
        throw new RangeError(`${label} is invalid`);
    return value;
}
function digest(value: unknown, label: string, nullable = false): string | null {
    if (nullable && value === null) return null;
    if (typeof value !== "string" || !SHA.test(value)) throw new RangeError(`${label} is invalid`);
    return value;
}
function domainOf(id: ProjectStableId): NativeSnapshotDomain {
    if (id.kind === "game-document") return "game";
    if (id.kind === "scene" || id.kind === "entity" || id.kind === "component") return "scene";
    if (id.kind === "asset") return "asset";
    if (id.kind === "data-schema" || id.kind === "data-record") return "data";
    throw new RangeError("snapshot document kind is invalid");
}
function key(id: ProjectStableId): string { return `${id.kind}:${id.value}`; }
function ordinal(left: string, right: string): number { return left < right ? -1 : left > right ? 1 : 0; }

export async function computeNativeDomainIndexDigest(value: Readonly<{ rootIds: readonly ProjectStableId[];
documents: readonly NativeSnapshotDocumentDescriptor[] }>, adapter: ProjectSha256Adapter): Promise<string> {
    return sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue({
        rootIds: [...value.rootIds].sort((left, right) => ordinal(key(left), key(right))),
        documents: [...value.documents].sort((left, right) => ordinal(key(left.id), key(right.id)))
    }, LIMITS)), adapter);
}

async function ownDomain(value: unknown, name: NativeSnapshotDomain, projectRevision: number,
rawIds: Set<string>, adapter: ProjectSha256Adapter): Promise<NativeSnapshotDomainAuthority> {
    const record = exact(value, ["revision", "indexDigest", "rootIds", "documents"], `${name} authority`);
    const revision = integer(record["revision"], `${name} revision`);
    if (revision > projectRevision) throw new RangeError(`${name} revision exceeds Project revision`);
    const indexDigest = digest(record["indexDigest"], `${name} index digest`)!, roots: ProjectStableId[] = [], rootValues = new Set<string>();
    for (const raw of array(record["rootIds"], 65535, `${name} roots`)) {
        const id = validateProjectStableId(raw);
        if ((name === "game" && id.kind !== "game-document") || (name === "scene" && id.kind !== "scene")
            || (name === "asset" && id.kind !== "asset") || (name === "data" && id.kind !== "data-schema")
            || rawIds.has(id.value) || rootValues.has(id.value)) throw new RangeError("snapshot root identity collides or has wrong domain");
        rootValues.add(id.value);
        roots.push(id);
    }
    roots.sort((left, right) => ordinal(key(left), key(right)));
    const rootKeys = new Set(roots.map(key)), found = new Set<string>(), documents: NativeSnapshotDocumentDescriptor[] = [];
    for (const raw of array(record["documents"], 65535, `${name} documents`)) {
        const item = exact(raw, ["id", "schemaId", "schemaVersion", "revision", "payloadHash", "byteLength",
            "blobIndexDigest", "referenceIndexDigest"], `${name} document`), id = validateProjectStableId(item["id"]);
        const idKey = key(id), schemaId = item["schemaId"];
        if (domainOf(id) !== name || found.has(idKey) || rawIds.has(id.value)
            || typeof schemaId !== "string" || !SCHEMA.test(schemaId)
            || integer(item["schemaVersion"], "document schema version") < 1)
            throw new RangeError(`${name} document identity or schema is invalid`);
        const documentRevision = integer(item["revision"], "document revision");
        if (documentRevision > revision) throw new RangeError("document revision exceeds domain revision");
        found.add(idKey); rawIds.add(id.value); documents.push(Object.freeze({ id, schemaId, schemaVersion: item["schemaVersion"] as number,
            revision: documentRevision, payloadHash: digest(item["payloadHash"], "payload hash")!,
            byteLength: integer(item["byteLength"], "document byte length"),
            blobIndexDigest: digest(item["blobIndexDigest"], "blob index digest", true),
            referenceIndexDigest: digest(item["referenceIndexDigest"], "reference index digest", true) }));
    }
    if ([...rootKeys].some(rootKey => !found.has(rootKey))) throw new RangeError(`${name} descriptors do not resolve every root`);
    documents.sort((left, right) => ordinal(key(left.id), key(right.id)));
    const owned = Object.freeze({ revision, indexDigest, rootIds: Object.freeze(roots), documents: Object.freeze(documents) });
    if (await computeNativeDomainIndexDigest(owned, adapter) !== indexDigest)
        throw new RangeError(`${name} index digest disagrees with roots and descriptors`);
    return owned;
}

/** Hostile raw boundary for the unregistered AXPROJECTSNAPSHOT2 research contract. */
export async function validateNativeProjectSnapshotV2(value: unknown,
adapter: ProjectSha256Adapter): Promise<NativeProjectSnapshotV2> {
    const clone = decodeCanonicalProjectValue(new TextEncoder().encode(canonicalizeProjectValue(value, LIMITS)), LIMITS);
    const root = exact(clone, ["format", "schemaVersion", "project", "domains", "blobs", "settings", "capabilities",
        "references", "migration"], "native Project snapshot");
    if (root["format"] !== "AXPROJECTSNAPSHOT2" || root["schemaVersion"] !== 2)
        throw new RangeError("native Project snapshot format is invalid");
    const project = exact(root["project"], ["id", "revision", "parentCheckpointDigest"], "snapshot Project");
    if (typeof project["id"] !== "string" || !UUID7.test(project["id"])) throw new RangeError("Project ID is invalid");
    const projectRevision = integer(project["revision"], "Project revision"), rawIds = new Set<string>([project["id"]]);
    const domainInput = exact(root["domains"], domains, "snapshot domains"), ownedDomains = {} as Record<NativeSnapshotDomain, NativeSnapshotDomainAuthority>;
    for (const name of domains) ownedDomains[name] = await ownDomain(domainInput[name], name, projectRevision, rawIds, adapter);
    const blobInput = exact(root["blobs"], ["generation", "totalBytes", "records"], "blob authority"), blobRecords: NativeSnapshotBlobDescriptor[] = [];
    let blobBytes = 0, prior = "";
    for (const raw of array(blobInput["records"], 262144, "blob records")) {
        const item = exact(raw, ["sha256", "byteLength", "mime", "role"], "blob descriptor"), sha256 = digest(item["sha256"], "blob digest")!;
        if (sha256 <= prior || typeof item["mime"] !== "string" || !MIME.test(item["mime"])
            || !["source", "authored", "derived"].includes(item["role"] as string))
            throw new RangeError("blob descriptor is invalid or noncanonical");
        const byteLength = integer(item["byteLength"], "blob byte length");
        blobBytes += byteLength; if (!Number.isSafeInteger(blobBytes)) throw new RangeError("blob total is unsafe");
        prior = sha256; blobRecords.push(Object.freeze({ sha256, byteLength, mime: item["mime"] as string,
            role: item["role"] as NativeSnapshotBlobDescriptor["role"] }));
    }
    if (blobBytes !== integer(blobInput["totalBytes"], "blob total bytes")) throw new RangeError("blob total disagrees");
    const settings = exact(root["settings"], ["revision", "title", "slug", "entryGameId", "startSceneId", "target", "quality", "offline"], "Project settings");
    const entry = settings["entryGameId"], start = settings["startSceneId"];
    if (typeof settings["title"] !== "string" || settings["title"].length < 1 || settings["title"].length > 256
        || typeof settings["slug"] !== "string" || !SLUG.test(settings["slug"]) || settings["target"] !== "web"
        || !["low", "balanced", "high"].includes(settings["quality"] as string) || typeof settings["offline"] !== "boolean"
        || (entry === null) !== (start === null)
        || entry !== null && !ownedDomains.game.rootIds.some(id => id.value === entry)
        || start !== null && !ownedDomains.scene.rootIds.some(id => id.value === start))
        throw new RangeError("Project settings are invalid");
    const entryGameId = entry as string | null, startSceneId = start as string | null;
    const capabilityInput = exact(root["capabilities"], ["revision", "requirementRevision", "requirementDigest", "locks"], "capability authority"), locks = [];
    for (const raw of array(capabilityInput["locks"], 65535, "capability locks")) {
        const item = exact(raw, ["contractId", "version", "evidenceHash"], "capability lock");
        if (typeof item["contractId"] !== "string" || !CONTRACT.test(item["contractId"])
            || typeof item["version"] !== "string" || !VERSION.test(item["version"])) throw new RangeError("capability lock is invalid");
        locks.push(Object.freeze({ contractId: item["contractId"], version: item["version"],
            evidenceHash: digest(item["evidenceHash"], "capability evidence hash")! }));
    }
    locks.sort((left, right) => ordinal(left.contractId, right.contractId));
    if (new Set(locks.map(lock => lock.contractId)).size !== locks.length) throw new RangeError("capability locks are duplicated");
    const references = exact(root["references"], ["digest", "domainRevisions"], "reference authority");
    const revisionInput = exact(references["domainRevisions"], domains, "reference revisions");
    const domainRevisions = Object.freeze({
        game: integer(revisionInput["game"], "game reference revision"),
        scene: integer(revisionInput["scene"], "scene reference revision"),
        asset: integer(revisionInput["asset"], "asset reference revision"),
        data: integer(revisionInput["data"], "data reference revision")
    });
    for (const name of domains) if (domainRevisions[name] !== ownedDomains[name].revision) throw new RangeError("reference revisions are stale");
    const migration = exact(root["migration"],
        ["sourceSchemaVersion", "sourceHash", "migrationReceiptDigest"], "migration provenance");
    const sourceVersion = migration["sourceSchemaVersion"];
    if (sourceVersion !== 1 && sourceVersion !== 2 || sourceVersion === 2 && (migration["sourceHash"] !== null || migration["migrationReceiptDigest"] !== null)
        || sourceVersion === 1 && (digest(migration["sourceHash"], "migration source hash", true) === null
            || digest(migration["migrationReceiptDigest"], "migration receipt digest", true) === null))
        throw new RangeError("migration provenance is invalid");
    const blobGeneration = integer(blobInput["generation"], "blob generation");
    const settingsRevision = integer(settings["revision"], "settings revision");
    const capabilityRevision = integer(capabilityInput["revision"], "capability revision");
    const requirementRevision = integer(capabilityInput["requirementRevision"], "requirement revision");
    if (blobGeneration > projectRevision || settingsRevision > projectRevision || capabilityRevision > projectRevision
        || requirementRevision > projectRevision) throw new RangeError("snapshot authority generation exceeds Project revision");
    return Object.freeze({ format: "AXPROJECTSNAPSHOT2", schemaVersion: 2,
        project: Object.freeze({ id: project["id"], revision: projectRevision,
            parentCheckpointDigest: digest(project["parentCheckpointDigest"], "parent checkpoint", true) }),
        domains: Object.freeze(ownedDomains), blobs: Object.freeze({ generation: blobGeneration,
            totalBytes: blobBytes, records: Object.freeze(blobRecords) }),
        settings: Object.freeze({ revision: settingsRevision, title: settings["title"], slug: settings["slug"],
            entryGameId, startSceneId, target: "web", quality: settings["quality"] as "low" | "balanced" | "high", offline: settings["offline"] as boolean }),
        capabilities: Object.freeze({ revision: capabilityRevision, requirementRevision,
            requirementDigest: digest(capabilityInput["requirementDigest"], "requirement digest")!, locks: Object.freeze(locks) }),
        references: Object.freeze({ digest: digest(references["digest"], "reference digest")!, domainRevisions }),
        migration: Object.freeze({ sourceSchemaVersion: sourceVersion, sourceHash: migration["sourceHash"] as string | null,
            migrationReceiptDigest: migration["migrationReceiptDigest"] as string | null }) });
}

export async function encodeNativeProjectSnapshotV2(value: unknown, adapter: ProjectSha256Adapter): Promise<Uint8Array> {
    return new TextEncoder().encode(canonicalizeProjectValue(await validateNativeProjectSnapshotV2(value, adapter), LIMITS));
}
export async function decodeNativeProjectSnapshotV2(bytes: Uint8Array, adapter: ProjectSha256Adapter): Promise<NativeProjectSnapshotV2> {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes)
        throw new RangeError("native Project snapshot bytes are invalid");
    const owned = bytes.slice(), result = await validateNativeProjectSnapshotV2(decodeCanonicalProjectValue(owned, LIMITS), adapter);
    const canonical = await encodeNativeProjectSnapshotV2(result, adapter);
    if (canonical.byteLength !== owned.byteLength || canonical.some((byte, index) => byte !== owned[index]))
        throw new TypeError("native Project snapshot bytes are noncanonical");
    return result;
}

/** Composes, but does not broaden, the isolated PRJDOC01 nominal-owner proof. */
export async function createNativeSnapshotDescriptorAuthority(value: unknown,
adapter: ProjectSha256Adapter): Promise<ProjectV2DescriptorAuthorityCandidate> {
    const snapshot = await validateNativeProjectSnapshotV2(value, adapter), manifest = { magic: "AXIOM_MANIFEST", schemaVersion: 2,
        projectId: snapshot.project.id, projectRevision: snapshot.project.revision,
        game: { rootIds: snapshot.domains.game.rootIds }, scene: { rootIds: snapshot.domains.scene.rootIds },
        asset: { rootIds: snapshot.domains.asset.rootIds }, data: { rootIds: snapshot.domains.data.rootIds },
        blobAuthority: { algorithm: "sha256", blobIds: snapshot.blobs.records.map(blob => blob.sha256), totalBytes: snapshot.blobs.totalBytes },
        buildSettings: { target: "web", entryGameId: snapshot.settings.entryGameId, startSceneId: snapshot.settings.startSceneId,
            capabilityLock: snapshot.capabilities.locks, quality: snapshot.settings.quality, offline: snapshot.settings.offline },
        migration: { sourceSchemaVersion: snapshot.migration.sourceSchemaVersion, sourceHash: snapshot.migration.sourceHash,
            migratedAtRevision: snapshot.migration.sourceSchemaVersion === 1 ? snapshot.project.revision : 0 },
        referenceClosure: { digest: snapshot.references.digest, domainRevisions: snapshot.references.domainRevisions } };
    const owner = issueProjectV2NominalManifestOwner(manifest);
    return createProjectV2DescriptorAuthorityFromManifestOwner(owner, snapshot.project.id, snapshot.project.revision,
        Object.freeze(domains.flatMap(name => { const roots = new Set(snapshot.domains[name].rootIds.map(key));
            return snapshot.domains[name].documents.filter(document => roots.has(key(document.id))).map(document => Object.freeze({
                id: document.id, payloadHash: document.payloadHash, revision: document.revision })); })),
        Object.freeze(snapshot.blobs.records.map(blob => Object.freeze({ sha256: blob.sha256,
            byteLength: blob.byteLength, mime: blob.mime }))));
}
