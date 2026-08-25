import assert from "node:assert/strict";
import test from "node:test";
import { composeAssetExportPlan, prepareAssetExportPackage } from "../src/assets/asset-export-package.ts";
import { createAssetPackageRightsEvidence, verifyAssetPackageRightsEvidence } from "../src/assets/asset-package-rights-evidence.ts";
import { createAssetProvenanceManifest } from "../src/assets/asset-provenance-manifest.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
import type { AssetCatalogSnapshot } from "../src/assets/asset-catalog.ts";
const adapter: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const assetId = "1".repeat(32), recipeHash = "a".repeat(64), artifactKey = "b".repeat(64);
async function fixture() {
    const source = new Uint8Array([1, 2, 3]), sourceHash = await sha256AssetBytes(source, adapter);
    const snapshot: AssetCatalogSnapshot = Object.freeze({ generation: 4, records: Object.freeze([Object.freeze({
                assetId, displayName: "Licensed model", kind: "model" as const, sourceHash, recipeHash,
                artifactKey, dependencyIds: Object.freeze([])
            })]) });
    const plan = composeAssetExportPlan(snapshot, Object.freeze({ assetIds: Object.freeze([assetId]),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 }));
    const prepared = await prepareAssetExportPackage(plan, snapshot, () => source, adapter);
    const provenance = createAssetProvenanceManifest(8, Object.freeze([Object.freeze({ assetId, sourceHash,
            origin: "third-party" as const, creator: "Artist", sourceUri: "https://example.test/model",
            licenseKind: "spdx" as const, licenseExpression: "CC-BY-4.0", attribution: "Artist",
            redistributable: true, modificationsAllowed: true })]));
    return { prepared, provenance };
}
async function multiFixture() {
    const ids = ["1".repeat(32), "2".repeat(32)], sources = [new Uint8Array([1, 2]), new Uint8Array([3, 4])];
    const hashes = await Promise.all(sources.map(source => sha256AssetBytes(source, adapter)));
    const snapshot: AssetCatalogSnapshot = Object.freeze({ generation: 5, records: Object
            .freeze(ids.map((id, index) => Object.freeze({ assetId: id, displayName: `Asset ${index}`, kind: "model" as const, sourceHash: hashes[index]!,
            recipeHash, artifactKey: `${index}`.repeat(64), dependencyIds: Object.freeze([]) }))) });
    const plan = composeAssetExportPlan(snapshot, Object.freeze({ assetIds: Object.freeze([...ids].reverse()),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 }));
    const prepared = await prepareAssetExportPackage(plan, snapshot, id => sources[ids.indexOf(id)]!, adapter);
    const provenance = createAssetProvenanceManifest(13, Object.freeze([...ids].reverse().map(id => {
        const index = ids.indexOf(id);
        return Object.freeze({ assetId: id, sourceHash: hashes[index]!, origin: "created" as const, creator: "Artist",
            sourceUri: null, licenseKind: "proprietary" as const, licenseExpression: "Project-owned", attribution: null,
            redistributable: true, modificationsAllowed: true });
    })));
    return { prepared, provenance, ids };
}
test("AX-AST-135/136 bind canonical ready rights to exact package and source bytes", async () => {
    const { prepared, provenance } = await fixture();
    const evidence = await createAssetPackageRightsEvidence(prepared.bytes, provenance, adapter);
    const receipt = await verifyAssetPackageRightsEvidence(prepared.bytes, evidence, adapter);
    assert.equal(receipt.planId, prepared.planId);
    assert.equal(receipt.provenanceRevision, 8);
    assert.deepEqual(receipt.assetIds, [assetId]);
    const changed = prepared.bytes.slice();
    changed[changed.length - 1] ^= 1;
    await assert.rejects(verifyAssetPackageRightsEvidence(changed, evidence, adapter), /hash|bind/u);
});
test("AX-AST-135 rejects unknown or non-redistributable package rights", async () => {
    const { prepared, provenance } = await fixture(), row = provenance.records[0]!;
    const blocked = createAssetProvenanceManifest(9, Object.freeze([Object.freeze({ ...row,
            licenseKind: "unknown" as const, licenseExpression: null, attribution: null,
            redistributable: false, modificationsAllowed: false })]));
    await assert.rejects(createAssetPackageRightsEvidence(prepared.bytes, blocked, adapter), /incomplete|forbid/u);
});
test("AX-AST-136 rejects malformed, non-canonical, and structurally extended evidence", async () => {
    const { prepared, provenance } = await fixture();
    const evidence = await createAssetPackageRightsEvidence(prepared.bytes, provenance, adapter);
    await assert.rejects(verifyAssetPackageRightsEvidence(new Uint8Array(prepared.bytes), new Uint8Array([0xff, 0xfe]), adapter), /bytes|JSON/u);
    const parsed = JSON.parse(new TextDecoder().decode(evidence));
    const spaced = new TextEncoder().encode(JSON.stringify(parsed, null, 2));
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, spaced, adapter), /canonical/u);
    const extended = new TextEncoder().encode(JSON.stringify({ ...parsed, unreviewed: true }));
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, extended, adapter), /invalid/u);
});
test("AX-AST-136 rejects plan, source, and foreign-record substitutions", async () => {
    const { prepared, provenance } = await fixture();
    const evidence = await createAssetPackageRightsEvidence(prepared.bytes, provenance, adapter);
    const parsed = JSON.parse(new TextDecoder().decode(evidence));
    const plan = new TextEncoder().encode(JSON.stringify({ ...parsed, planId: `asset-export-${"0".repeat(16)}` }));
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, plan, adapter), /bind/u);
    const source = new TextEncoder()
        .encode(JSON.stringify({ ...parsed, records: parsed.records.map((record: object) => ({ ...record, sourceHash: "0".repeat(64) })) }));
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, source, adapter), /source|rights/u);
    const foreign = new TextEncoder().encode(JSON.stringify({ ...parsed, records: [...parsed.records,
            { ...parsed.records[0], assetId: "2".repeat(32) }] }));
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, foreign, adapter), /foreign|source|rights/u);
});
test("AX-AST-135/136 snapshot caller bytes before asynchronous hashing", async () => {
    const { prepared, provenance } = await fixture();
    const createInput = prepared.bytes.slice();
    let createMutated = false;
    const createAdapter: AssetSha256Adapter = async (bytes) => {
        if (!createMutated) {
            createMutated = true;
            createInput.fill(0);
        }
        await Promise.resolve();
        return crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    };
    const evidence = await createAssetPackageRightsEvidence(createInput, provenance, createAdapter);
    const verifyInput = prepared.bytes.slice(), verifyEvidence = evidence.slice();
    let verifyMutated = false;
    const verifyAdapter: AssetSha256Adapter = async (bytes) => {
        if (!verifyMutated) {
            verifyMutated = true;
            verifyInput.fill(0);
            verifyEvidence.fill(0);
        }
        await Promise.resolve();
        return crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
    };
    const receipt = await verifyAssetPackageRightsEvidence(verifyInput, verifyEvidence, verifyAdapter);
    assert.equal(receipt.planId, prepared.planId);
    assert.ok(Object.isFrozen(receipt));
    assert.ok(Object.isFrozen(receipt.assetIds));
});
test("AX-AST-135/136 are deterministic and leave ordinary caller inputs unchanged", async () => {
    const { prepared, provenance } = await fixture();
    const packageBefore = prepared.bytes.slice(), provenanceBefore = JSON.stringify(provenance);
    const left = await createAssetPackageRightsEvidence(prepared.bytes, provenance, adapter);
    const right = await createAssetPackageRightsEvidence(prepared.bytes.slice(), provenance, adapter);
    assert.deepEqual(left, right);
    const leftReceipt = await verifyAssetPackageRightsEvidence(prepared.bytes, left, adapter);
    const rightReceipt = await verifyAssetPackageRightsEvidence(prepared.bytes.slice(), right.slice(), adapter);
    assert.deepEqual(leftReceipt, rightReceipt);
    assert.deepEqual(prepared.bytes, packageBefore);
    assert.equal(JSON.stringify(provenance), provenanceBefore);
    assert.deepEqual(left, right);
});
test("AX-AST-136 enforces exact evidence byte boundaries and adapter failure atomicity", async () => {
    const { prepared, provenance } = await fixture();
    const evidence = await createAssetPackageRightsEvidence(prepared.bytes, provenance, adapter);
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, "not bytes" as unknown as Uint8Array, adapter), /bytes/u);
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, new Uint8Array(99), adapter), /bytes/u);
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, new Uint8Array(16777217), adapter), /bytes/u);
    const failing: AssetSha256Adapter = async () => { throw new Error("sha unavailable"); };
    await assert.rejects(createAssetPackageRightsEvidence(prepared.bytes, provenance, failing), /sha unavailable/u);
    await assert.rejects(verifyAssetPackageRightsEvidence(prepared.bytes, evidence, failing), /sha unavailable/u);
    assert.deepEqual(await verifyAssetPackageRightsEvidence(prepared
        .bytes, evidence, adapter), await verifyAssetPackageRightsEvidence(prepared.bytes, evidence, adapter));
});
test("AX-AST-135 distinguishes missing, stale, and unattributed third-party rights", async () => {
    const { prepared, provenance } = await fixture(), row = provenance.records[0]!;
    const missing = createAssetProvenanceManifest(10, Object.freeze([]));
    await assert.rejects(createAssetPackageRightsEvidence(prepared.bytes, missing, adapter), /incomplete|forbid/u);
    const stale = createAssetProvenanceManifest(11, Object.freeze([Object.freeze({ ...row, sourceHash: "0".repeat(64) })]));
    await assert.rejects(createAssetPackageRightsEvidence(prepared.bytes, stale, adapter), /incomplete|forbid/u);
    const unattributed = createAssetProvenanceManifest(12, Object.freeze([Object.freeze({ ...row, attribution: null })]));
    await assert.rejects(createAssetPackageRightsEvidence(prepared.bytes, unattributed, adapter), /incomplete|forbid/u);
});
test("AX-AST-135/136 preserve complete canonical multi-record package order", async () => {
    const { prepared, provenance, ids } = await multiFixture();
    const evidence = await createAssetPackageRightsEvidence(prepared.bytes, provenance, adapter);
    const parsed = JSON.parse(new TextDecoder().decode(evidence));
    const receipt = await verifyAssetPackageRightsEvidence(prepared.bytes, evidence, adapter);
    assert.deepEqual(parsed.records.map((record: {
        assetId: string;
    }) => record.assetId), ids);
    assert.deepEqual(receipt.assetIds, ids);
    assert.equal(new Set(receipt.assetIds).size, 2);
});
