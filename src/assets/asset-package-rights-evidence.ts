import { openVerifiedAssetPackage } from "./asset-export-package.ts";
import { resolveAssetPackageRights, type AssetProvenanceManifest, type AssetProvenanceRecord } from "./asset-provenance-manifest.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "./asset-source-store.ts";
export interface AssetPackageRightsEvidence {
    readonly format: "AXASSETPACKAGERIGHTSEVIDENCE1";
    readonly planId: string;
    readonly packageHash: string;
    readonly provenanceRevision: number;
    readonly records: readonly AssetProvenanceRecord[];
}
export interface VerifiedAssetPackageRightsReceipt {
    readonly planId: string;
    readonly packageHash: string;
    readonly provenanceRevision: number;
    readonly assetIds: readonly string[];
}
function ownEvidence(input: AssetPackageRightsEvidence): AssetPackageRightsEvidence {
    if (input === null || typeof input !== "object"
        || Object.getPrototypeOf(input) !== Object.prototype
        || Object.keys(input).join(",") !== "format,planId,packageHash,provenanceRevision,records"
        || input.format !== "AXASSETPACKAGERIGHTSEVIDENCE1"
        || !/^asset-export-[0-9a-f]{16}$/u.test(input.planId)
        || !/^[0-9a-f]{64}$/u.test(input.packageHash)
        || !Number.isSafeInteger(input.provenanceRevision) || input.provenanceRevision < 0
        || !Array.isArray(input.records) || input.records.length < 1 || input.records.length > 4096)
        throw new RangeError("Asset package rights evidence is invalid");
    const manifest = Object.freeze({ format: "AXASSETPROVENANCE1" as const,
        revision: input.provenanceRevision,
        records: Object.freeze(input.records.map(record => Object.freeze(record))) });
    const rights = resolveAssetPackageRights(manifest, Object.freeze(manifest.records.map(record => Object.freeze({
        assetId: record.assetId, sourceHash: record.sourceHash
    }))));
    if (!rights.packageReady || rights.records.length !== input.records.length)
        throw new RangeError("Asset package rights evidence contains unresolved rights");
    return Object.freeze({ format: input.format, planId: input.planId, packageHash: input.packageHash,
        provenanceRevision: input.provenanceRevision, records: rights.records });
}
/** AX-AST-135 */
export async function createAssetPackageRightsEvidence(packageBytes:
Uint8Array, manifest: AssetProvenanceManifest, adapter: AssetSha256Adapter): Promise<Uint8Array> {
    if (!(packageBytes instanceof Uint8Array))
        throw new TypeError("Asset package bytes are invalid");
    const packageSnapshot = packageBytes.slice(), opened = await openVerifiedAssetPackage(packageSnapshot, adapter);
    const request = Object.freeze(opened.records.map(record => Object.freeze({
        assetId: record.assetId, sourceHash: record.sourceHash
    })));
    const rights = resolveAssetPackageRights(manifest, request);
    if (!rights.packageReady || rights.records.length !== opened.records.length)
        throw new RangeError("Asset package rights are incomplete or forbid redistribution");
    const evidence = ownEvidence({ format: "AXASSETPACKAGERIGHTSEVIDENCE1", planId: opened.receipt.planId,
        packageHash: await sha256AssetBytes(packageSnapshot, adapter),
        provenanceRevision: rights.provenanceRevision, records: rights.records });
    return new TextEncoder().encode(JSON.stringify(evidence));
}
/** AX-AST-136 */
export async function verifyAssetPackageRightsEvidence(packageBytes:
Uint8Array, evidenceBytes: Uint8Array, adapter: AssetSha256Adapter): Promise<VerifiedAssetPackageRightsReceipt> {
    if (!(packageBytes instanceof Uint8Array))
        throw new TypeError("Asset package bytes are invalid");
    if (!(evidenceBytes instanceof Uint8Array) || evidenceBytes.byteLength < 100
        || evidenceBytes.byteLength > 16777216)
        throw new RangeError("Asset package rights evidence bytes are invalid");
    const packageSnapshot = packageBytes.slice(), evidenceSnapshot = evidenceBytes.slice();
    let parsed: AssetPackageRightsEvidence;
    try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(evidenceSnapshot)) as AssetPackageRightsEvidence;
    }
    catch {
        throw new TypeError("Asset package rights evidence JSON is invalid");
    }
    const evidence = ownEvidence(parsed), canonical = new TextEncoder().encode(JSON.stringify(evidence));
    if (canonical.length !== evidenceSnapshot.length
        || canonical.some((byte, index) => byte !== evidenceSnapshot[index]))
        throw new RangeError("Asset package rights evidence is not canonical");
    const opened = await openVerifiedAssetPackage(packageSnapshot, adapter);
    if (evidence.planId !== opened.receipt.planId
        || evidence.packageHash !== await sha256AssetBytes(packageSnapshot, adapter))
        throw new RangeError("Asset package rights evidence does not bind this package");
    const byId = new Map(evidence.records.map(record => [record.assetId, record] as const));
    for (const record of opened.records)
        if (byId.get(record.assetId)?.sourceHash !== record.sourceHash)
            throw new RangeError("Asset package rights evidence does not bind every source");
    if (byId.size !== opened.records.length)
        throw new RangeError("Asset package rights evidence contains foreign sources");
    return Object.freeze({ planId: evidence.planId, packageHash: evidence.packageHash,
        provenanceRevision: evidence.provenanceRevision,
        assetIds: Object.freeze(opened.records.map(record => record.assetId)) });
}
