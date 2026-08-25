import test from "node:test";
import assert from "node:assert/strict";
import { createAssetProvenanceManifest, decodeAssetProvenanceManifest,
encodeAssetProvenanceManifest, resolveAssetPackageRights, type AssetProvenanceRecord } from "../src/assets/asset-provenance-manifest.ts";
const A = "1".repeat(32), B = "2".repeat(32), H = "a".repeat(64), H2 = "b".repeat(64);
const row = (assetId = A, sourceHash = H): AssetProvenanceRecord => Object.freeze({ assetId, sourceHash,
    origin: "third-party", creator: "Artist", sourceUri: "https://example.test/a",
    licenseKind: "spdx", licenseExpression: "CC-BY-4.0", attribution: "Artist, CC BY 4.0", redistributable: true, modificationsAllowed: true });
test("AX-AST-131–133 own, sort, and canonically round-trip provenance", () => {
    const input = Object.freeze([row(B, H2), row()]), manifest = createAssetProvenanceManifest(7, input);
    const bytes = encodeAssetProvenanceManifest(manifest);
    assert.deepEqual(manifest.records.map(v => v.assetId), [A, B]);
    assert.deepEqual(decodeAssetProvenanceManifest(bytes), manifest);
    const padded = new Uint8Array(bytes.length + 1);
    padded.set(bytes);
    padded[padded.length - 1] = 32;
    assert.throws(() => decodeAssetProvenanceManifest(padded), /JSON|canonical/u);
});
test("AX-AST-134 deterministically permits complete rights and blocks unsafe claims", () => {
    const ready = createAssetProvenanceManifest(2, Object.freeze([row(B, H2), row()]));
    const request = Object.freeze([Object.freeze({ assetId: B, sourceHash: H2 }),
        Object.freeze({ assetId: A, sourceHash: H })]);
    assert.equal(resolveAssetPackageRights(ready, request).packageReady, true);
    const unknown = createAssetProvenanceManifest(3, Object.freeze([Object.freeze({ ...row(),
            licenseKind: "unknown", licenseExpression: null, attribution: null, redistributable: false, modificationsAllowed: false })]));
    const blocked = resolveAssetPackageRights(unknown, Object.freeze([Object.freeze({ assetId: A, sourceHash: H }),
        Object.freeze({ assetId: B, sourceHash: H2 })]));
    assert.deepEqual(blocked.findings.map(v => v.code), ["ATTRIBUTION_MISSING", "LICENSE_UNKNOWN",
        "REDISTRIBUTION_FORBIDDEN", "PROVENANCE_MISSING"]);
    const stale = resolveAssetPackageRights(unknown, Object.freeze([Object.freeze({ assetId: A, sourceHash: H2 })]));
    assert.deepEqual(stale.findings.map(v => v.code), ["SOURCE_CHANGED"]);
});
test("AX-AST-131 rejects unsafe URI, malformed license, duplicates, and accessor records", () => {
    assert.throws(() => createAssetProvenanceManifest(0, Object.freeze([Object.freeze({ ...row(), sourceUri: "file:///secret" })])), /invalid/u);
    const malformed = Object.freeze({ ...row(), licenseExpression: "MIT OR (Apache-2.0)" });
    assert.throws(() => createAssetProvenanceManifest(0, Object.freeze([malformed])), /invalid/u);
    assert.throws(() => createAssetProvenanceManifest(0, Object.freeze([row(), row()])), /duplicated/u);
    const accessor = Object.freeze(Object.defineProperty({}, "assetId", { get: () => A })) as AssetProvenanceRecord;
    assert.throws(() => createAssetProvenanceManifest(0, Object.freeze([accessor])), /plain object/u);
});
