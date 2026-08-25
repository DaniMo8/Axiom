import assert from "node:assert/strict";
import test from "node:test";
import { composeAssetExportPlan, prepareAssetExportPackage } from "../src/assets/asset-export-package.ts";
import { composeAssetPackageImportPlan, verifyAssetPackageImportPlanCurrent } from "../src/assets/asset-package-import-plan.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
import type { AssetCatalogRecord, AssetCatalogSnapshot } from "../src/assets/asset-catalog.ts";
const adapter: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = (digit: string) => digit.repeat(32), hash = (digit: string) => digit.repeat(64);
async function fixture() {
    const source = new Uint8Array([1, 2, 3]), sourceHash = await sha256AssetBytes(source, adapter);
    const record: AssetCatalogRecord = Object.freeze({ assetId: id("1"), displayName: "Tree", kind: "model",
        sourceHash, recipeHash: hash("a"), artifactKey: hash("b"), dependencyIds: Object.freeze([]) });
    const sourceCatalog: AssetCatalogSnapshot = Object.freeze({ generation: 1, records: Object.freeze([record]) });
    const plan = composeAssetExportPlan(sourceCatalog, Object.freeze({ assetIds: Object.freeze([record.assetId]),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 }));
    const prepared = await prepareAssetExportPackage(plan, sourceCatalog, () => source, adapter);
    return { record, prepared };
}
test("AX-AST-137 preserves free IDs and reuses only identical destination records", async () => {
    const { record, prepared } = await fixture(), empty = Object.freeze({ generation: 3, records: Object.freeze([]) });
    const imported = await composeAssetPackageImportPlan(prepared.bytes, empty, Object.freeze({ remaps: Object.freeze([]) }), adapter);
    assert.deepEqual(imported.records.map(row => [row.destinationAssetId, row.action]), [[id("1"), "import"]]);
    const identical = Object.freeze({ generation: 4, records: Object.freeze([record]) });
    const reused = await composeAssetPackageImportPlan(prepared.bytes, identical, Object.freeze({ remaps: Object.freeze([]) }), adapter);
    assert.equal(reused.records[0]!.action, "reuse-identical");
    verifyAssetPackageImportPlanCurrent(reused, identical);
    assert.throws(() => verifyAssetPackageImportPlanCurrent(reused, Object.freeze({ ...identical, generation: 5 })), /stale/u);
});
test("AX-AST-137 rejects collisions unless review supplies an unused stable-ID remap", async () => {
    const { record, prepared } = await fixture(), collision = Object.freeze({ generation: 3,
        records: Object.freeze([Object.freeze({ ...record, sourceHash: hash("c") })]) });
    await assert.rejects(composeAssetPackageImportPlan(prepared.bytes, collision, Object.freeze({ remaps: Object.freeze([]) }), adapter), /collision/u);
    const remapped = await composeAssetPackageImportPlan(prepared.bytes, collision, Object.freeze({
        remaps: Object.freeze([Object.freeze({ packageAssetId: id("1"), destinationAssetId: id("2") })])
    }), adapter);
    assert.deepEqual(remapped.records.map(row => [row.packageAssetId, row.destinationAssetId, row.action]), [[id("1"), id("2"), "import"]]);
});
