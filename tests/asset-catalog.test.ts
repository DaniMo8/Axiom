import assert from "node:assert/strict";
import test from "node:test";
import { createAssetCatalog, deriveAssetArtifactKey, destroyAssetCatalog,
publishAssetCatalogRecord, readAssetCatalogSnapshot, type AssetCatalogKind, type AssetCatalogRecord } from "../src/assets/asset-catalog.ts";
import type { AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
const nodeSha256: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const hash = (digit: string): string => digit.repeat(64);
const id = (value: number): string => value.toString(16).padStart(32, "0");
function record(assetId: string, dependencies: readonly string[] = Object.freeze([]), name = "Asset", kind: AssetCatalogKind = "model"): AssetCatalogRecord {
    return Object.freeze({ assetId, displayName: name, kind, sourceHash: hash("1"), recipeHash: hash("2"),
        artifactKey: hash("3"), dependencyIds: Object.freeze([...dependencies]) });
}
test("ADB-011 derives a versioned ordered artifact key without retaining inputs", async () => {
    const dependencies = Object.freeze([hash("3"), hash("4")]);
    const expected = "0dbb5c1f8d96cfdf47c7af5837bbd6b07a63362c809b8dbe7d5250f7789df213";
    assert.equal(await deriveAssetArtifactKey(hash("1"), hash("2"), dependencies, nodeSha256), expected);
    assert.notEqual(await deriveAssetArtifactKey(hash("1"), hash("2"), Object.freeze([...dependencies].reverse()), nodeSha256), expected);
});
test("ADB-011 rejects malformed, excessive, sparse, and accessor dependency lists", async () => {
    await assert.rejects(deriveAssetArtifactKey("A".repeat(64), hash("2"), Object.freeze([]), nodeSha256), RangeError);
    await assert.rejects(deriveAssetArtifactKey(hash("1"), hash("2"), Object.freeze(new Array(257).fill(hash("3"))), nodeSha256), RangeError);
    const sparse = new Array<string>(1);
    Object.freeze(sparse);
    await assert.rejects(deriveAssetArtifactKey(hash("1"), hash("2"), sparse, nodeSha256), TypeError);
    const accessor: string[] = [];
    Object.defineProperty(accessor, "0", { get: () => hash("3"), enumerable: true });
    accessor.length = 1;
    Object.freeze(accessor);
    await assert.rejects(deriveAssetArtifactKey(hash("1"), hash("2"), accessor, nodeSha256), TypeError);
});
test("ADB-012/013 append and replace records in stable order", () => {
    const catalog = createAssetCatalog(4, 4);
    assert.equal(Object.isFrozen(catalog), true);
    assert.equal(publishAssetCatalogRecord(catalog, 0, record(id(1))), 1);
    assert.equal(publishAssetCatalogRecord(catalog, 1, record(id(2), Object.freeze([id(1)]), "Second")), 2);
    assert.equal(publishAssetCatalogRecord(catalog, 2, record(id(1), Object.freeze([]), "First renamed")), 3);
    const snapshot = readAssetCatalogSnapshot(catalog);
    assert.deepEqual(snapshot.records.map((entry) => entry.assetId), [id(1), id(2)]);
    assert.deepEqual(snapshot.records.map((entry) => entry.displayName), ["First renamed", "Second"]);
    assert.deepEqual([catalog.entryCount, catalog.edgeCount, catalog.generation], [2, 1, 3]);
});
test("ADB-013 rejects missing, self, duplicate, and cyclic dependencies atomically", () => {
    const catalog = createAssetCatalog(4, 4);
    publishAssetCatalogRecord(catalog, 0, record(id(1)));
    const invalid = [record(id(2), Object.freeze([id(9)])), record(id(2), Object.freeze([id(2)])),
        record(id(2), Object.freeze([id(1), id(1)]))];
    for (const candidate of invalid)
        assert.throws(() => publishAssetCatalogRecord(catalog, 1, candidate), RangeError);
    publishAssetCatalogRecord(catalog, 1, record(id(2), Object.freeze([id(1)])));
    assert.throws(() => publishAssetCatalogRecord(catalog, 2, record(id(1), Object.freeze([id(2)]))), RangeError);
    assert.deepEqual([catalog.entryCount, catalog.edgeCount, catalog.generation], [2, 1, 2]);
});
test("ADB-013 enforces entry, edge, and stale-generation ceilings", () => {
    const entries = createAssetCatalog(1, 1);
    publishAssetCatalogRecord(entries, 0, record(id(1)));
    assert.throws(() => publishAssetCatalogRecord(entries, 0, record(id(1))), RangeError);
    assert.throws(() => publishAssetCatalogRecord(entries, 1, record(id(2))), RangeError);
    const edges = createAssetCatalog(2, 0);
    publishAssetCatalogRecord(edges, 0, record(id(1)));
    assert.throws(() => publishAssetCatalogRecord(edges, 1, record(id(2), Object.freeze([id(1)]))), RangeError);
    assert.deepEqual([edges.entryCount, edges.edgeCount, edges.generation], [1, 0, 1]);
});
test("ADB-013 validates frozen data-only metadata and Unicode", () => {
    const catalog = createAssetCatalog(2, 1);
    assert.throws(() => publishAssetCatalogRecord(catalog, 0, { ...record(id(1)) }), TypeError);
    assert.throws(() => publishAssetCatalogRecord(catalog, 0, record(id(1), Object.freeze([]), " é ")), RangeError);
    assert.throws(() => publishAssetCatalogRecord(catalog, 0, record(id(1), Object.freeze([]), "bad\u0000name")), RangeError);
    publishAssetCatalogRecord(catalog, 0, record(id(1), Object.freeze([]), "é"));
    assert.equal(readAssetCatalogSnapshot(catalog).records[0]!.displayName, "é");
});
test("ADB-014 snapshots are deeply frozen and survive replacement and destruction", () => {
    const catalog = createAssetCatalog(2, 1);
    publishAssetCatalogRecord(catalog, 0, record(id(1)));
    const first = readAssetCatalogSnapshot(catalog);
    assert.equal(Object.isFrozen(first), true);
    assert.equal(Object.isFrozen(first.records), true);
    assert.equal(Object.isFrozen(first.records[0]!.dependencyIds), true);
    publishAssetCatalogRecord(catalog, 1, record(id(1), Object.freeze([]), "Changed"));
    destroyAssetCatalog(catalog);
    assert.equal(first.records[0]!.displayName, "Asset");
    assert.equal(catalog.closed, true);
    assert.deepEqual([catalog.entryCount, catalog.edgeCount, catalog.generation], [0, 0, 0]);
});
test("ADB-013 validates a maximum-depth catalog iteratively", () => {
    const catalog = createAssetCatalog(4096, 4095);
    for (let index = 0; index < 4096; index += 1) {
        const dependencies = index === 0 ? Object.freeze([]) : Object.freeze([id(index)]);
        publishAssetCatalogRecord(catalog, index, record(id(index + 1), dependencies));
    }
    assert.deepEqual([catalog.entryCount, catalog.edgeCount, catalog.generation], [4096, 4095, 4096]);
    destroyAssetCatalog(catalog);
    destroyAssetCatalog(catalog);
    assert.throws(() => readAssetCatalogSnapshot(catalog), TypeError);
    assert.throws(() => destroyAssetCatalog(Object.freeze({}) as typeof catalog), TypeError);
});
