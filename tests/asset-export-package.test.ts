import assert from "node:assert/strict";
import test from "node:test";
import { composeAssetExportPlan, openVerifiedAssetPackage, prepareAssetExportPackage, verifyAssetExportPackage } from "../src/assets/asset-export-package.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
import type { AssetCatalogRecord, AssetCatalogSnapshot } from "../src/assets/asset-catalog.ts";
const digest: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = (digit: string): string => digit.repeat(32), hash = (digit: string): string => digit.repeat(64);
async function fixture(): Promise<{
    snapshot: AssetCatalogSnapshot;
    sources: Map<string, Uint8Array>;
}> {
    const sources = new Map([[id("1"), new Uint8Array([1, 2, 3])], [id("2"), new Uint8Array([4,
                5, 6, 7])]]), make = async (assetId: string, dependencies: readonly string[]): Promise<AssetCatalogRecord> => Object.freeze({ assetId,
        displayName: `Asset ${assetId[0]}`, kind: "model" as const, sourceHash: await sha256AssetBytes(sources.get(assetId)!, digest),
        recipeHash: hash("a"), artifactKey: hash(assetId[0] === "1" ? "b" : "c"), dependencyIds: Object.freeze([...dependencies]) });
    return { sources, snapshot: Object.freeze({ generation: 2, records: Object.freeze([
                await make(id("1"), Object.freeze([])), await make(id("2"), Object.freeze([id("1")]))
            ]) }) };
}
test("AX-AST-127 plans deterministic dependency-first complete and selected-only packages", async () => {
    const { snapshot } = await fixture(), include = composeAssetExportPlan(snapshot, Object.freeze({
        assetIds: Object.freeze([id("2")]), dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536
    }));
    assert.deepEqual(include.records.map(value => value.assetId), [id("1"), id("2")]);
    assert.deepEqual(include.records.map(value => value.selected), [false, true]);
    assert.equal(include.selfContained, true);
    const partial = composeAssetExportPlan(snapshot, Object.freeze({ assetIds: Object.freeze([id("2")]),
        dependencyPolicy: "selected-only" as const, maximumPackageBytes: 65536 }));
    assert.deepEqual(partial.records.map(value => value.assetId), [id("2")]);
    assert.deepEqual(partial.findings.map(value => value.code), ["DEPENDENCY_EXCLUDED"]);
    assert.equal(partial.selfContained, false);
    assert.equal(composeAssetExportPlan(snapshot, Object.freeze({ assetIds: Object.freeze([id("2")]),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 })).planId, include.planId);
});
test("AX-AST-128/129 encode and independently verify exact owned package bytes", async () => {
    const { snapshot, sources } = await fixture(), plan = composeAssetExportPlan(snapshot, Object.freeze({
        assetIds: Object.freeze([id("2")]), dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536
    })), prepared = await prepareAssetExportPackage(plan,
    snapshot, assetId => sources.get(assetId)!, digest), receipt = await verifyAssetExportPackage(prepared.bytes, digest);
    assert.deepEqual(receipt.assetIds, [id("1"), id("2")]);
    assert.equal(receipt.payloadBytes, 7);
    assert.equal(receipt.selfContained, true);
    sources.get(id("1"))![0] = 99;
    assert.equal((await verifyAssetExportPackage(prepared.bytes, digest)).payloadBytes, 7);
    const corrupt = prepared.bytes.slice();
    corrupt[corrupt.length - 1] ^= 255;
    await assert.rejects(verifyAssetExportPackage(corrupt, digest), /hash/u);
});
test("AX-AST-127–129 reject missing selection, drift, wrong source, corruption, and byte overflow", async () => {
    const { snapshot, sources } = await fixture(), request = Object.freeze({ assetIds: Object.freeze([id("2")]),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 }), plan = composeAssetExportPlan(snapshot, request);
    assert.throws(() => composeAssetExportPlan(snapshot, Object.freeze({ ...request, assetIds: Object.freeze([id("9")]) })), /missing/u);
    await assert.rejects(prepareAssetExportPackage(plan, Object.freeze({ ...snapshot, generation: 3 }), assetId => sources.get(assetId)!, digest), /stale/u);
    await assert.rejects(prepareAssetExportPackage(plan, snapshot, () => new Uint8Array([9]), digest), /hash/u);
    const tiny = composeAssetExportPlan(snapshot, Object.freeze({ ...request, maximumPackageBytes: 1024 }));
    await assert.rejects(prepareAssetExportPackage(tiny, snapshot, assetId => sources.get(assetId)!, digest), /envelope|budget/u);
    await assert.rejects(verifyAssetExportPackage(new Uint8Array(20), digest), /magic/u);
});
test("AX-AST-130 opens only a fully verified package and transfers owned source bytes", async () => {
    const { snapshot, sources } = await fixture(), plan = composeAssetExportPlan(snapshot, Object.freeze({
        assetIds: Object.freeze([id("2")]), dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536
    })), prepared = await prepareAssetExportPackage(plan,
    snapshot, assetId => sources.get(assetId)!, digest), opened = await openVerifiedAssetPackage(prepared.bytes, digest);
    assert.equal(opened.format, "AXASSETOPENED1");
    assert.deepEqual(opened.records.map(record => record.assetId), [id("1"), id("2")]);
    assert.deepEqual([...opened.records[0]!.sourceBytes], [1, 2, 3]);
    prepared.bytes.fill(0);
    sources.get(id("1"))!.fill(8);
    assert.deepEqual([...opened.records[0]!.sourceBytes], [1, 2, 3]);
    const corrupt = opened.records[1]!.sourceBytes.slice();
    corrupt[0] ^= 255;
    assert.deepEqual([...opened.records[1]!.sourceBytes], [4, 5, 6, 7]);
});
