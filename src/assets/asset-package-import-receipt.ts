import { sha256AssetBytes, type AssetSha256Adapter } from "./asset-source-store.ts";
export interface AssetPackageImportReceiptRecord {
    readonly packageAssetId: string;
    readonly destinationAssetId: string;
    readonly action: "imported" | "reused-identical";
}
export interface AssetPackageImportReceiptInput {
    readonly packagePlanId: string;
    readonly packageHash: string;
    readonly rightsEvidenceHash: string;
    readonly destinationGenerationBefore: number;
    readonly destinationGenerationAfter: number;
    readonly sourceCommitToken: string;
    readonly catalogCommitToken: string;
    readonly records: readonly AssetPackageImportReceiptRecord[];
}
export interface AssetPackageImportReceipt extends AssetPackageImportReceiptInput {
    readonly format: "AXASSETPACKAGEIMPORTRECEIPT1";
    readonly receiptId: string;
}
export interface AssetPackageImportReceiptVerification {
    readonly receiptId: string;
    readonly packagePlanId: string;
    readonly imported: number;
    readonly reused: number;
    readonly destinationGenerationAfter: number;
}
const ID = /^[0-9a-f]{32}$/u, HASH = /^[0-9a-f]{64}$/u;
function ownInput(input: AssetPackageImportReceiptInput): AssetPackageImportReceiptInput {
    if (input === null || typeof input !== "object" || !Object.isFrozen(input)
        || Object.keys(input).join(",") !== "packagePlanId,packageHash,rightsEvidenceHash,destinationGenerationBefore," +
            "destinationGenerationAfter,sourceCommitToken,catalogCommitToken,records"
        || !/^asset-export-[0-9a-f]{16}$/u.test(input.packagePlanId)
        || !HASH.test(input.packageHash) || !HASH.test(input.rightsEvidenceHash)
        || !Number.isSafeInteger(input.destinationGenerationBefore) || input.destinationGenerationBefore < 0
        || !Number.isSafeInteger(input.destinationGenerationAfter)
        || !/^[A-Za-z0-9._:-]{1,128}$/u.test(input.sourceCommitToken)
        || !/^[A-Za-z0-9._:-]{1,128}$/u.test(input.catalogCommitToken)
        || !Array.isArray(input.records) || !Object.isFrozen(input.records)
        || input.records.length < 1 || input.records.length > 4096)
        throw new RangeError("Asset package import receipt input is invalid");
    const records = input.records.map(record => {
        if (!Object.isFrozen(record)
            || Object.keys(record).join(",") !== "packageAssetId,destinationAssetId,action"
            || !ID.test(record.packageAssetId) || !ID.test(record.destinationAssetId)
            || !["imported", "reused-identical"].includes(record.action))
            throw new RangeError("Asset package import receipt record is invalid");
        return Object.freeze({ ...record });
    });
    if (new Set(records.map(record => record.packageAssetId)).size !== records.length
        || new Set(records.map(record => record.destinationAssetId)).size !== records.length)
        throw new RangeError("Asset package import receipt identity is duplicated");
    const imported = records.some(record => record.action === "imported");
    if (input.destinationGenerationAfter !== input.destinationGenerationBefore + (imported ? 1 : 0))
        throw new RangeError("Asset package import receipt generation outcome is invalid");
    return Object.freeze({ ...input, records: Object.freeze(records) });
}
function bodyBytes(input: AssetPackageImportReceiptInput): Uint8Array {
    return new TextEncoder().encode(JSON.stringify(input));
}
/** AX-AST-139 */
export async function createAssetPackageImportReceipt(input: AssetPackageImportReceiptInput, adapter: AssetSha256Adapter): Promise<AssetPackageImportReceipt> {
    const owned = ownInput(input), receiptId = await sha256AssetBytes(bodyBytes(owned), adapter);
    return Object.freeze({ format: "AXASSETPACKAGEIMPORTRECEIPT1" as const, receiptId, ...owned });
}
/** AX-AST-140 */
export function encodeAssetPackageImportReceipt(receipt: AssetPackageImportReceipt): Uint8Array {
    if (!Object.isFrozen(receipt) || receipt.format !== "AXASSETPACKAGEIMPORTRECEIPT1"
        || !HASH.test(receipt.receiptId))
        throw new RangeError("Asset package import receipt is invalid");
    ownInput(Object.freeze({ packagePlanId: receipt.packagePlanId, packageHash: receipt.packageHash,
        rightsEvidenceHash: receipt.rightsEvidenceHash,
        destinationGenerationBefore: receipt.destinationGenerationBefore,
        destinationGenerationAfter: receipt.destinationGenerationAfter,
        sourceCommitToken: receipt.sourceCommitToken, catalogCommitToken: receipt.catalogCommitToken,
        records: receipt.records }));
    return new TextEncoder().encode(JSON.stringify(receipt));
}
/** AX-AST-141 */
export async function decodeAssetPackageImportReceipt(bytes: Uint8Array, adapter: AssetSha256Adapter): Promise<AssetPackageImportReceipt> {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 300 || bytes.byteLength > 4194304)
        throw new RangeError("Asset package import receipt bytes are invalid");
    let value: AssetPackageImportReceipt;
    try {
        value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.slice())) as AssetPackageImportReceipt;
    }
    catch {
        throw new TypeError("Asset package import receipt JSON is invalid");
    }
    if (value === null || typeof value !== "object"
        || Object.keys(value).join(",") !== "format,receiptId,packagePlanId,packageHash,rightsEvidenceHash," +
            "destinationGenerationBefore,destinationGenerationAfter,sourceCommitToken,catalogCommitToken,records")
        throw new RangeError("Asset package import receipt document is invalid");
    const input = ownInput(Object.freeze({ packagePlanId: value.packagePlanId, packageHash: value.packageHash,
        rightsEvidenceHash: value.rightsEvidenceHash,
        destinationGenerationBefore: value.destinationGenerationBefore,
        destinationGenerationAfter: value.destinationGenerationAfter,
        sourceCommitToken: value.sourceCommitToken, catalogCommitToken: value.catalogCommitToken,
        records: Object.freeze(value.records.map(record => Object.freeze(record))) }));
    const receipt = await createAssetPackageImportReceipt(input, adapter), canonical = encodeAssetPackageImportReceipt(receipt);
    if (receipt.receiptId !== value.receiptId || canonical.length !== bytes.length
        || canonical.some((byte, index) => byte !== bytes[index]))
        throw new RangeError("Asset package import receipt is not canonical or authentic");
    return receipt;
}
/** AX-AST-142 */
export async function verifyAssetPackageImportReceipt(receipt: AssetPackageImportReceipt,
packageBytes: Uint8Array, rightsEvidenceBytes: Uint8Array, adapter: AssetSha256Adapter): Promise<AssetPackageImportReceiptVerification> {
    const decoded = await decodeAssetPackageImportReceipt(encodeAssetPackageImportReceipt(receipt), adapter);
    const packageHash = await sha256AssetBytes(packageBytes.slice(), adapter);
    const rightsHash = await sha256AssetBytes(rightsEvidenceBytes.slice(), adapter);
    if (decoded.packageHash !== packageHash || decoded.rightsEvidenceHash !== rightsHash)
        throw new RangeError("Asset package import receipt does not bind supplied evidence");
    return Object.freeze({ receiptId: decoded.receiptId, packagePlanId: decoded.packagePlanId,
        imported: decoded.records.filter(record => record.action === "imported").length,
        reused: decoded.records.filter(record => record.action === "reused-identical").length,
        destinationGenerationAfter: decoded.destinationGenerationAfter });
}
