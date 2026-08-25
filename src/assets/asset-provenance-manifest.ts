export type AssetLicenseKind = "spdx" | "custom" | "proprietary" | "unknown";
export interface AssetProvenanceRecord {
    readonly assetId: string;
    readonly sourceHash: string;
    readonly origin: "created" | "generated" | "third-party";
    readonly creator: string;
    readonly sourceUri: string | null;
    readonly licenseKind: AssetLicenseKind;
    readonly licenseExpression: string | null;
    readonly attribution: string | null;
    readonly redistributable: boolean;
    readonly modificationsAllowed: boolean;
}
export interface AssetProvenanceManifest {
    readonly format: "AXASSETPROVENANCE1";
    readonly revision: number;
    readonly records: readonly AssetProvenanceRecord[];
}
export interface AssetRightsRequest {
    readonly assetId: string;
    readonly sourceHash: string;
}
export interface AssetRightsFinding {
    readonly assetId: string;
    readonly code: "PROVENANCE_MISSING" | "SOURCE_CHANGED" | "LICENSE_UNKNOWN" | "REDISTRIBUTION_FORBIDDEN" | "ATTRIBUTION_MISSING";
    readonly message: string;
}
export interface AssetPackageRights {
    readonly format: "AXASSETPACKAGERIGHTS1";
    readonly provenanceRevision: number;
    readonly records: readonly AssetProvenanceRecord[];
    readonly findings: readonly AssetRightsFinding[];
    readonly packageReady: boolean;
}
const ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u, CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
const SPDX_TERM = "[A-Za-z0-9][A-Za-z0-9.+-]*(?: WITH [A-Za-z0-9][A-Za-z0-9.+-]*)?";
const SPDX = new RegExp(`^${SPDX_TERM}(?: (?:AND|OR) ${SPDX_TERM})*$`, "u");
function bounded(value: unknown, maximum: number, nullable: boolean): string | null {
    if (nullable && value === null)
        return null;
    if (typeof value !== "string" || value.length < 1 || value.length > maximum
        || value !== value.normalize("NFC") || value.trim() !== value || CONTROL.test(value))
        throw new RangeError("Asset provenance text is invalid");
    return value;
}
function own(input: AssetProvenanceRecord): AssetProvenanceRecord {
    if (!Object.isFrozen(input) || Object.getPrototypeOf(input) !== Object.prototype
        || Object.keys(input).join(",") !== "assetId,sourceHash,origin,creator,sourceUri,licenseKind,"
            + "licenseExpression,attribution,redistributable,modificationsAllowed")
        throw new TypeError("Asset provenance record must be an exact frozen plain object");
    const creator = bounded(input.creator, 256, false)!, sourceUri = bounded(input.sourceUri, 2048, true);
    const expression = bounded(input.licenseExpression, 256, true), attribution = bounded(input.attribution, 4096, true);
    if (!ID.test(input.assetId) || !HASH.test(input.sourceHash) || !["created", "generated", "third-party"].includes(input.origin)
        || !["spdx", "custom", "proprietary", "unknown"].includes(input.licenseKind) || typeof input.redistributable !== "boolean"
        || typeof input.modificationsAllowed !== "boolean" || (sourceUri !== null && !/^(?:https:\/\/|urn:)[^\s]+$/u.test(sourceUri))
        || (input.licenseKind === "spdx" ? expression === null || !SPDX.test(expression)
            : input.licenseKind === "unknown" ? expression !== null : expression === null)
        || (input.licenseKind === "unknown" && (input.redistributable || input.modificationsAllowed)))
        throw new RangeError("Asset provenance record is invalid");
    return Object.freeze({ ...input, creator, sourceUri, licenseExpression: expression, attribution });
}
function records(input: readonly AssetProvenanceRecord[], maximum: number): readonly AssetProvenanceRecord[] {
    if (!Array.isArray(input) || !Object.isFrozen(input) || input.length > maximum)
        throw new RangeError("Asset provenance records are invalid");
    const result = input.map(own).sort((a, b) => a.assetId.localeCompare(b.assetId));
    if (result.some((value, index) => index > 0 && result[index - 1]!.assetId === value.assetId))
        throw new RangeError("Asset provenance identity is duplicated");
    return Object.freeze(result);
}
/** AX-AST-131 */
export function createAssetProvenanceManifest(revision: number, input: readonly AssetProvenanceRecord[]): AssetProvenanceManifest {
    if (!Number.isSafeInteger(revision) || revision < 0)
        throw new RangeError("Asset provenance revision is invalid");
    return Object.freeze({ format: "AXASSETPROVENANCE1" as const, revision, records: records(input, 100000) });
}
/** AX-AST-132 */
export function encodeAssetProvenanceManifest(manifest: AssetProvenanceManifest): Uint8Array {
    const owned = createAssetProvenanceManifest(manifest.revision, manifest.records);
    if (!Object.isFrozen(manifest) || manifest.format !== owned.format
        || Object.keys(manifest).join(",") !== "format,revision,records")
        throw new RangeError("Asset provenance manifest is invalid");
    return new TextEncoder().encode(JSON.stringify(owned));
}
/** AX-AST-133 */
export function decodeAssetProvenanceManifest(bytes: Uint8Array): AssetProvenanceManifest {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 50 || bytes.byteLength > 67108864)
        throw new RangeError("Asset provenance bytes are invalid");
    let value: AssetProvenanceManifest;
    try {
        value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.slice())) as AssetProvenanceManifest;
    }
    catch {
        throw new TypeError("Asset provenance JSON is invalid");
    }
    if (value === null || typeof value !== "object" || !Array.isArray(value.records))
        throw new RangeError("Asset provenance document is invalid");
    const candidates = Object.freeze(value.records.map(record => Object.freeze(record)));
    const manifest = createAssetProvenanceManifest(value.revision, candidates);
    const canonical = encodeAssetProvenanceManifest(manifest);
    if (value.format !== manifest.format || canonical.length !== bytes.length || canonical.some((byte, index) => byte !== bytes[index]))
        throw new RangeError("Asset provenance document is not canonical");
    return manifest;
}
/** AX-AST-134 */
export function resolveAssetPackageRights(manifest: AssetProvenanceManifest, request: readonly AssetRightsRequest[]): AssetPackageRights {
    const authority = createAssetProvenanceManifest(manifest.revision, manifest.records);
    if (!Object.isFrozen(manifest) || manifest.format !== authority.format
        || !Array.isArray(request) || !Object.isFrozen(request) || request.length < 1 || request.length > 4096)
        throw new RangeError("Asset package rights input is invalid");
    const wanted = request.map(value => {
        if (!Object.isFrozen(value) || Object.keys(value).join(",") !== "assetId,sourceHash"
            || !ID.test(value.assetId) || !HASH.test(value.sourceHash))
            throw new RangeError("Asset package rights request is invalid");
        return value;
    }).sort((a, b) => a.assetId.localeCompare(b.assetId));
    if (wanted.some((value, index) => index > 0 && wanted[index - 1]!.assetId === value.assetId))
        throw new RangeError("Asset package rights request is duplicated");
    const byId = new Map(authority.records.map(value => [value.assetId, value] as const));
    const included: AssetProvenanceRecord[] = [], findings: AssetRightsFinding[] = [];
    const add = (assetId: string, code: AssetRightsFinding["code"], message: string): void => {
        findings.push(Object.freeze({ assetId, code, message }));
    };
    for (const value of wanted) {
        const item = byId.get(value.assetId);
        if (!item) {
            add(value.assetId, "PROVENANCE_MISSING", "Asset provenance is missing.");
            continue;
        }
        if (item.sourceHash !== value.sourceHash) {
            add(value.assetId, "SOURCE_CHANGED", "Asset source changed after provenance review.");
            continue;
        }
        included.push(item);
        if (item.licenseKind === "unknown")
            add(value.assetId, "LICENSE_UNKNOWN", "Asset license is unknown.");
        if (!item.redistributable)
            add(value.assetId, "REDISTRIBUTION_FORBIDDEN", "Asset license does not permit redistribution.");
        if (item.origin === "third-party" && item.attribution === null)
            add(value.assetId, "ATTRIBUTION_MISSING", "Third-party asset attribution is missing.");
    }
    findings.sort((a, b) => a.assetId.localeCompare(b.assetId) || a.code.localeCompare(b.code));
    return Object.freeze({ format: "AXASSETPACKAGERIGHTS1" as const,
        provenanceRevision: authority.revision, records: Object.freeze(included),
        findings: Object.freeze(findings), packageReady: findings.length === 0 });
}
