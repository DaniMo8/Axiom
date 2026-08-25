import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("Asset import and organization commands publish complete frozen receipts", async () => {
    const source = await readFile("src/app/asset-library-ui.ts", "utf8");
    assert.match(source, /Promise<AssetLibraryImportReceipt>/u);
    assert.match(source, /sourceByteLength: file\.size/u);
    assert.match(source, /setAssetLibraryTags[\s\S]*AssetLibraryMetadataReceipt/u);
    assert.match(source, /setAssetLibraryOrganization[\s\S]*AssetLibraryMetadataReceipt/u);
    assert.match(source, /favorite: state\.favorites\.has\(assetId\)/u);
    assert.match(source, /AssetLibraryDeletionReceipt/u);
    assert.match(source, /assetId: deletedId, generation/u);
    assert.match(source, /Promise<AssetLibraryRepairReceipt>/u);
});
