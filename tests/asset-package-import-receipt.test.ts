import assert from "node:assert/strict";
import test from "node:test";
import { createAssetPackageImportReceipt, decodeAssetPackageImportReceipt,
encodeAssetPackageImportReceipt, verifyAssetPackageImportReceipt } from "../src/assets/asset-package-import-receipt.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
const adapter: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = "1".repeat(32);
async function fixture() {
    const packageBytes = new Uint8Array([1, 2, 3]), rightsBytes = new Uint8Array([4, 5, 6]);
    const input = Object.freeze({ packagePlanId: "asset-export-1234567890abcdef",
        packageHash: await sha256AssetBytes(packageBytes, adapter),
        rightsEvidenceHash: await sha256AssetBytes(rightsBytes, adapter), destinationGenerationBefore: 8,
        destinationGenerationAfter: 9, sourceCommitToken: "source:9", catalogCommitToken: "catalog:9",
        records: Object.freeze([Object.freeze({ packageAssetId: id, destinationAssetId: id,
                action: "imported" as const })]) });
    return { packageBytes, rightsBytes, input };
}
test("AX-AST-139–142 canonically round-trip and bind exact package import evidence", async () => {
    const { packageBytes, rightsBytes, input } = await fixture();
    const receipt = await createAssetPackageImportReceipt(input, adapter), bytes = encodeAssetPackageImportReceipt(receipt);
    assert.deepEqual(await decodeAssetPackageImportReceipt(bytes, adapter), receipt);
    const verified = await verifyAssetPackageImportReceipt(receipt, packageBytes, rightsBytes, adapter);
    assert.equal(verified.imported, 1);
    assert.equal(verified.reused, 0);
    const changed = packageBytes.slice();
    changed[0] ^= 1;
    await assert.rejects(verifyAssetPackageImportReceipt(receipt, changed, rightsBytes, adapter), /bind/u);
});
test("AX-AST-139–141 reject generation gaps, duplicate identity, and canonical corruption", async () => {
    const { input } = await fixture();
    await assert.rejects(createAssetPackageImportReceipt(Object.freeze({ ...input,
        destinationGenerationAfter: 10 }), adapter), /invalid/u);
    await assert.rejects(createAssetPackageImportReceipt(Object.freeze({ ...input, records: Object.freeze([
            input.records[0]!, input.records[0]!
        ]) }), adapter), /duplicated/u);
    const receipt = await createAssetPackageImportReceipt(input, adapter), bytes = encodeAssetPackageImportReceipt(receipt);
    const corrupt = bytes.slice();
    corrupt[corrupt.length - 2] ^= 1;
    await assert.rejects(decodeAssetPackageImportReceipt(corrupt, adapter), /JSON|canonical|invalid/u);
});
test("AX-AST-139 records an identical-reuse-only import without inventing a generation", async () => {
    const { input } = await fixture(), receipt = await createAssetPackageImportReceipt(Object.freeze({ ...input,
        destinationGenerationAfter: input.destinationGenerationBefore,
        records: Object.freeze([Object.freeze({ packageAssetId: id, destinationAssetId: id,
                action: "reused-identical" as const })]) }), adapter);
    assert.equal(receipt.destinationGenerationAfter, receipt.destinationGenerationBefore);
});
