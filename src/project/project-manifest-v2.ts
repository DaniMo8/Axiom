import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { projectStableIdKey, validateProjectStableId, type ProjectStableId, type ProjectStableIdKind } from "./project-domain-identity.ts";
import type { ProjectDomainRevisions } from "./project-reference-closure.ts";
export type ProjectAuthoringDomain = "game" | "scene" | "asset" | "data";
export interface ProjectManifestDomainV2 {
    readonly rootIds: readonly ProjectStableId[];
}
export interface ProjectManifestBlobAuthorityV2 {
    readonly algorithm: "sha256";
    readonly blobIds: readonly string[];
    readonly totalBytes: number;
}
export interface ProjectManifestBuildSettingsV2 {
    readonly target: "web";
    readonly entryGameId: string | null;
    readonly startSceneId: string | null;
    readonly capabilityLock: readonly ProjectManifestCapabilityLockEntryV2[];
    readonly quality: "low" | "balanced" | "high";
    readonly offline: boolean;
}
export interface ProjectManifestCapabilityLockEntryV2 {
    readonly contractId: string;
    readonly version: string;
    readonly evidenceHash: string;
}
export interface ProjectManifestMigrationMetadataV2 {
    readonly sourceSchemaVersion: 1 | 2;
    readonly sourceHash: string | null;
    readonly migratedAtRevision: number;
}
export interface ProjectManifestReferenceClosureV2 {
    readonly digest: string;
    readonly domainRevisions: ProjectDomainRevisions;
}
export interface ProjectManifestV2 {
    readonly magic: "AXIOM_MANIFEST";
    readonly schemaVersion: 2;
    readonly projectId: string;
    readonly projectRevision: number;
    readonly game: ProjectManifestDomainV2;
    readonly scene: ProjectManifestDomainV2;
    readonly asset: ProjectManifestDomainV2;
    readonly data: ProjectManifestDomainV2;
    readonly blobAuthority: ProjectManifestBlobAuthorityV2;
    readonly buildSettings: ProjectManifestBuildSettingsV2;
    readonly migration: ProjectManifestMigrationMetadataV2;
    readonly referenceClosure: ProjectManifestReferenceClosureV2;
}
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const SHA256 = /^[0-9a-f]{64}$/u;
const LIMITS = { maximumDepth: 16, maximumNodes: 300000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 } as const;
function exactObject(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null))
        throw new TypeError(`${label} must be a plain object`);
    const owned = value as Record<string, unknown>, actual = Object.keys(owned).sort(), expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
        throw new Error(`${label} fields are invalid`);
    for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(owned)))
        if (!("value" in descriptor) || !descriptor.enumerable)
            throw new TypeError(`${label} fields must be enumerable data properties`);
    return owned;
}
function domain(value:
unknown, allValues: Set<string>, allKeys: Set<string>, label: ProjectAuthoringDomain, expectedKind: ProjectStableIdKind): ProjectManifestDomainV2 {
    const owned = exactObject(value, ["rootIds"], `${label} manifest domain`), roots = owned["rootIds"];
    if (!Array.isArray(roots) || roots.length > 65535 || Object.keys(roots).length !== roots.length)
        throw new RangeError(`${label} manifest roots are invalid`);
    const ids: ProjectStableId[] = [];
    for (const candidate of roots) {
        const id = validateProjectStableId(candidate), key = projectStableIdKey(id);
        if (id.kind !== expectedKind || allValues.has(id.value) || allKeys.has(key))
            throw new RangeError(`${label} manifest root ID is invalid or duplicated`);
        allValues.add(id.value);
        allKeys.add(key);
        ids.push(id);
    }
    return Object.freeze({ rootIds: Object.freeze(ids) });
}
function blobAuthority(value: unknown): ProjectManifestBlobAuthorityV2 {
    const owned = exactObject(value, ["algorithm", "blobIds", "totalBytes"], "project blob authority");
    if (owned["algorithm"] !== "sha256" || !Array.isArray(owned["blobIds"])
        || owned["blobIds"].length > 262144 || Object.keys(owned["blobIds"]).length !== owned["blobIds"].length)
        throw new RangeError("project blob authority is invalid");
    const ids: string[] = [];
    for (const id of owned["blobIds"]) {
        if (typeof id !== "string" || !SHA256.test(id) || (ids.length > 0 && id <= ids[ids.length - 1]!))
            throw new RangeError("project blob IDs must be unique canonical SHA-256 digests");
        ids.push(id);
    }
    if (typeof owned["totalBytes"] !== "number" || !Number.isSafeInteger(owned["totalBytes"])
        || owned["totalBytes"] < 0 || (ids.length === 0) !== (owned["totalBytes"] === 0))
        throw new RangeError("project blob byte authority is invalid");
    return Object.freeze({ algorithm: "sha256", blobIds: Object.freeze(ids), totalBytes: owned["totalBytes"] });
}
function buildSettings(value: unknown, gameIds: readonly ProjectStableId[], sceneIds: readonly ProjectStableId[]): ProjectManifestBuildSettingsV2 {
    const owned = exactObject(value,
    ["target", "entryGameId", "startSceneId", "capabilityLock", "quality", "offline"], "project build settings"), lock = owned["capabilityLock"];
    if (owned["target"] !== "web" || owned["entryGameId"] !== null && (typeof owned["entryGameId"] !== "string"
        || !gameIds.some(id => id.value === owned["entryGameId"])) || owned["entryGameId"] === null && gameIds.length !== 0
        || owned["startSceneId"] !== null && (typeof owned["startSceneId"] !== "string"
            || !sceneIds.some(id => id.value === owned["startSceneId"]))
        || (owned["entryGameId"] === null) !== (owned["startSceneId"] === null)
        || !Array.isArray(lock) || lock.length > 65535 || Object.keys(lock).length !== lock.length
        || !["low", "balanced", "high"].includes(owned["quality"] as string)
        || typeof owned["offline"] !== "boolean")
        throw new RangeError("project build settings are invalid");
    const capabilityLock: ProjectManifestCapabilityLockEntryV2[] = [];
    for (const [index, candidate] of lock.entries()) {
        const entry = exactObject(candidate, ["contractId", "version", "evidenceHash"], `capability lock entry ${index}`);
        if (typeof entry["contractId"] !== "string" || !/^AX-(?:[A-Z0-9]+-)+\d+$/u.test(entry["contractId"])
            || typeof entry["version"] !== "string" || !/^\d+\.\d+\.\d+$/u.test(entry["version"])
            || typeof entry["evidenceHash"] !== "string" || !SHA256.test(entry["evidenceHash"])
            || capabilityLock.some(value => value.contractId === entry["contractId"]))
            throw new RangeError("project capability lock is invalid or duplicated");
        capabilityLock.push(Object.freeze({ contractId: entry["contractId"], version: entry["version"], evidenceHash: entry["evidenceHash"] }));
    }
    capabilityLock.sort((left, right) => left.contractId.localeCompare(right.contractId, "en"));
    return Object.freeze({ target: "web", entryGameId: owned["entryGameId"] as string | null,
        startSceneId: owned["startSceneId"] as string | null, capabilityLock: Object.freeze(capabilityLock),
        quality: owned["quality"] as "low" | "balanced" | "high", offline: owned["offline"] });
}
function migrationMetadata(value: unknown, revision: number): ProjectManifestMigrationMetadataV2 {
    const owned = exactObject(value, ["sourceSchemaVersion", "sourceHash", "migratedAtRevision"], "project migration metadata");
    const sourceVersion = owned["sourceSchemaVersion"], sourceHash = owned["sourceHash"], migrated = owned["migratedAtRevision"];
    if ((sourceVersion !== 1 && sourceVersion !== 2) || (sourceHash !== null
        && (typeof sourceHash !== "string" || !SHA256.test(sourceHash))) || typeof migrated !== "number"
        || !Number.isSafeInteger(migrated) || migrated < 0 || migrated > revision
        || (sourceVersion === 1 && sourceHash === null) || (sourceVersion === 2 && sourceHash !== null))
        throw new RangeError("project migration metadata is invalid");
    return Object.freeze({ sourceSchemaVersion: sourceVersion, sourceHash, migratedAtRevision: migrated });
}
function referenceClosure(value: unknown, revision: number): ProjectManifestReferenceClosureV2 {
    const owned = exactObject(value,
    ["digest", "domainRevisions"], "project reference closure"), source = exactObject(owned["domainRevisions"], ["game", "scene", "asset",
        "data"], "project domain revisions"), result = { game: source["game"], scene: source["scene"], asset: source["asset"], data: source["data"] };
    if (typeof owned["digest"] !== "string" || !SHA256.test(owned["digest"])
        || Object.values(result).some(item => typeof item !== "number" || !Number.isSafeInteger(item)
            || item < 0 || item > revision))
        throw new RangeError("project reference closure is invalid");
    return Object.freeze({ digest: owned["digest"], domainRevisions: Object.freeze(result) as ProjectDomainRevisions });
}
/** AX-PRJ-127 */
export function validateProjectManifestV2(value: unknown): ProjectManifestV2 {
    const clone = decodeCanonicalProjectValue(new TextEncoder().encode(canonicalizeProjectValue(value, LIMITS)), LIMITS);
    const owned = exactObject(clone, ["magic", "schemaVersion", "projectId", "projectRevision", "game", "scene", "asset", "data",
        "blobAuthority", "buildSettings", "migration", "referenceClosure"], "project manifest");
    if (owned["magic"] !== "AXIOM_MANIFEST" || owned["schemaVersion"] !== 2)
        throw new Error("project manifest schema is unsupported");
    if (typeof owned["projectId"] !== "string" || !UUID_V7.test(owned["projectId"]))
        throw new RangeError("project manifest ID is invalid");
    if (typeof owned["projectRevision"] !== "number" || !Number.isSafeInteger(owned["projectRevision"])
        || owned["projectRevision"] < 0)
        throw new RangeError("project manifest revision is invalid");
    const values = new Set<string>([owned["projectId"]]), keys = new Set<string>([`project:${owned["projectId"]}`]), game = domain(owned["game"], values, keys, "game", "game-document"), scene = domain(owned["scene"], values, keys, "scene", "scene"), asset = domain(owned["asset"], values, keys, "asset", "asset"), data = domain(owned["data"], values, keys, "data", "data-schema");
    return Object.freeze({ magic: "AXIOM_MANIFEST", schemaVersion: 2, projectId: owned["projectId"],
        projectRevision: owned["projectRevision"], game, scene, asset, data,
        blobAuthority: blobAuthority(owned["blobAuthority"]), buildSettings: buildSettings(owned["buildSettings"], game.rootIds, scene.rootIds),
        migration: migrationMetadata(owned["migration"], owned["projectRevision"]),
        referenceClosure: referenceClosure(owned["referenceClosure"], owned["projectRevision"]) });
}
/** AX-PRJ-128 */
export function encodeProjectManifestV2(value: ProjectManifestV2): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(validateProjectManifestV2(value), LIMITS));
}
/** AX-PRJ-129 */
export function decodeProjectManifestV2(bytes: Uint8Array): ProjectManifestV2 {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes)
        throw new RangeError("project manifest bytes are invalid");
    return validateProjectManifestV2(decodeCanonicalProjectValue(bytes.slice(), LIMITS));
}
