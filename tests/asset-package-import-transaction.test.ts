import assert from "node:assert/strict";
import test from "node:test";
import { composeAssetExportPlan, prepareAssetExportPackage } from "../src/assets/asset-export-package.ts";
import { composeAssetPackageImportPlan } from "../src/assets/asset-package-import-plan.ts";
import { abortAssetPackageImport, commitAssetPackageImport,
prepareAssetPackageImport, type AssetPackageImportDestination, type AssetPackageImportSource } from "../src/app/asset-package-import-transaction.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
import { createAssetPackageRightsEvidence } from "../src/assets/asset-package-rights-evidence.ts";
import { createAssetProvenanceManifest } from "../src/assets/asset-provenance-manifest.ts";
import type { AssetCatalogRecord, AssetCatalogSnapshot } from "../src/assets/asset-catalog.ts";
const digest: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = (digit: string) => digit.repeat(32), hash = (digit: string) => digit.repeat(64);
async function fixture() {
    const dependencyBytes = new Uint8Array([1, 2]), rootBytes = new Uint8Array([3, 4, 5]);
    const dependency: AssetCatalogRecord = Object.freeze({ assetId: id("1"), displayName: "Bark", kind: "image",
        sourceHash: await sha256AssetBytes(dependencyBytes, digest), recipeHash: hash("a"), artifactKey: hash("b"),
        dependencyIds: Object.freeze([]) });
    const root: AssetCatalogRecord = Object.freeze({ assetId: id("2"), displayName: "Tree", kind: "model",
        sourceHash: await sha256AssetBytes(rootBytes, digest), recipeHash: hash("c"), artifactKey: hash("d"),
        dependencyIds: Object.freeze([dependency.assetId]) });
    const source = Object.freeze({ generation: 2, records: Object.freeze([dependency, root]) });
    const exportPlan = composeAssetExportPlan(source, Object.freeze({ assetIds: Object.freeze([root.assetId]),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 }));
    const bytes = (await prepareAssetExportPackage(exportPlan, source, assetId => assetId === dependency.assetId ? dependencyBytes : rootBytes, digest)).bytes;
    const destination: AssetCatalogSnapshot = Object.freeze({ generation: 7, records: Object.freeze([]) });
    const importPlan = await composeAssetPackageImportPlan(bytes, destination, Object.freeze({ remaps: Object.freeze([]) }), digest);
    const provenance = createAssetProvenanceManifest(1, Object.freeze([dependency, root].map(record => Object.freeze({
        assetId: record.assetId, sourceHash: record.sourceHash, origin: "created" as const, creator: "Test creator",
        sourceUri: null, licenseKind: "spdx" as const, licenseExpression: "CC0-1.0", attribution: null,
        redistributable: true, modificationsAllowed: true
    }))));
    const rights = await createAssetPackageRightsEvidence(bytes, provenance, digest);
    return { bytes, rights, destination, importPlan, dependency, root };
}
function ports(initial: AssetCatalogSnapshot, options: {
    failCatalogPrepare?: boolean;
    failCatalogCommit?: boolean;
    failSourcePrepare?: boolean;
    failSourceCommit?: boolean;
    failCatalogRollback?: boolean;
} = {}) {
    let catalog = [...initial.records], sourceRecords = new Map<string, Uint8Array>();
    const trace: string[] = [];
    const adapter: AssetPackageImportDestination<string, string> = Object.freeze({
        snapshot: () => Object.freeze({ generation: initial.generation, records: Object.freeze([...catalog]) }),
        prepareCatalog: async (_generation: number, records: readonly AssetCatalogRecord[]) => {
            trace.push("prepare:catalog");
            if (options.failCatalogPrepare)
                throw new Error("catalog prepare failed");
            const prior = [...catalog];
            return Object.freeze({ name: "catalog" as const,
                commit: async () => {
                    trace.push("commit:catalog");
                    if (options.failCatalogCommit)
                        throw new Error("catalog commit failed");
                    catalog = [...catalog, ...records];
                    return "catalog-token";
                },
                rollback: async () => {
                    trace.push("rollback:catalog");
                    catalog = prior;
                    if (options.failCatalogRollback)
                        throw new Error("catalog rollback failed");
                },
                abort: () => { trace.push("abort:catalog"); } });
        },
        prepareSources: async (sources: readonly AssetPackageImportSource[]) => {
            trace.push("prepare:sources");
            if (options.failSourcePrepare)
                throw new Error("source prepare failed");
            const staged = sources.map(source => Object.freeze({ ...source, bytes: source.bytes.slice() }));
            return Object.freeze({ name: "project" as const,
                commit: async () => {
                    trace.push("commit:sources");
                    if (options.failSourceCommit)
                        throw new Error("source commit failed");
                    sourceRecords = new Map(staged.map(source => [source.assetId, source.bytes.slice()]));
                    return "source-token";
                },
                rollback: async () => { trace.push("rollback:sources"); sourceRecords.clear(); },
                abort: () => { trace.push("abort:sources"); } });
        }
    });
    return { adapter, trace, catalog: () => catalog, sources: () => sourceRecords };
}
test("AX-APP-501–503 stage exact dependency-first sources and publish both owners once", async () => {
    const value = await fixture(), destination = ports(value.destination);
    const prepared = await prepareAssetPackageImport(value.bytes, value.rights, value.importPlan, destination.adapter, digest);
    value.bytes.fill(0);
    assert.deepEqual(destination.trace, ["prepare:sources", "prepare:catalog"]);
    const receipt = await commitAssetPackageImport(prepared);
    assert.deepEqual(receipt.importedAssetIds, [value.dependency.assetId, value.root.assetId]);
    assert.deepEqual(destination.trace, ["prepare:sources", "prepare:catalog", "commit:catalog", "commit:sources"]);
    assert.deepEqual(destination.catalog().map(record => record.assetId), [value.dependency.assetId, value.root.assetId]);
    assert.deepEqual([...destination.sources().keys()], [value.dependency.assetId, value.root.assetId]);
    assert.deepEqual([...destination.sources().get(value.dependency.assetId)!], [1, 2]);
    assert.deepEqual([...destination.sources().get(value.root.assetId)!], [3, 4, 5]);
    await assert.rejects(() => commitAssetPackageImport(prepared), /foreign or spent/u);
});
test("AX-APP-501 aborts staged sources when catalog preparation fails", async () => {
    const value = await fixture(), destination = ports(value.destination, { failCatalogPrepare: true });
    await assert.rejects(() => prepareAssetPackageImport(value.bytes, value.rights, value.importPlan, destination.adapter, digest), /catalog prepare/u);
    assert.deepEqual(destination.trace, ["prepare:sources", "prepare:catalog", "abort:sources"]);
    assert.equal(destination.catalog().length, 0);
    assert.equal(destination.sources().size, 0);
});
test("AX-APP-501 rejects missing or foreign rights evidence before either owner stages", async () => {
    const value = await fixture(), destination = ports(value.destination), changed = value.rights.slice();
    changed[changed.length - 1] ^= 1;
    await assert.rejects(() => prepareAssetPackageImport(value.bytes, changed, value.importPlan, destination.adapter, digest), /rights|canonical|JSON/u);
    assert.deepEqual(destination.trace, []);
});
test("AX-APP-502 leaves neither owner published when either commit fails", async () => {
    const value = await fixture();
    for (const options of [{ failCatalogCommit: true }, { failSourceCommit: true }]) {
        const destination = ports(value
            .destination, options), prepared = await prepareAssetPackageImport(value.bytes, value.rights, value.importPlan, destination.adapter, digest);
        await assert.rejects(() => commitAssetPackageImport(prepared), /commit failed/u);
        assert.equal(destination.catalog().length, 0);
        assert.equal(destination.sources().size, 0);
    }
});
test("AX-APP-502 reports rollback failure without hiding the publication failure", async () => {
    const value = await fixture(), destination = ports(value.destination, { failSourceCommit: true, failCatalogRollback: true });
    const prepared = await prepareAssetPackageImport(value.bytes, value.rights, value.importPlan, destination.adapter, digest);
    await assert.rejects(() => commitAssetPackageImport(prepared), (error: unknown) => error instanceof AggregateError
        && error.errors.length === 2 && /source commit/u.test(String(error.errors[0])) && /rollback/u.test(String(error.errors[1])));
});
test("AX-APP-503 abort is idempotent and publishes nothing", async () => {
    const value = await fixture(), destination = ports(value.destination);
    const prepared = await prepareAssetPackageImport(value.bytes, value.rights, value.importPlan, destination.adapter, digest);
    abortAssetPackageImport(prepared);
    abortAssetPackageImport(prepared);
    assert.deepEqual(destination.trace, ["prepare:sources", "prepare:catalog", "abort:sources", "abort:catalog"]);
    assert.equal(destination.catalog().length, 0);
    assert.equal(destination.sources().size, 0);
});
