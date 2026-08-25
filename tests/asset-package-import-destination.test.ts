import assert from "node:assert/strict";
import test from "node:test";
import { createAssetImportManager, destroyAssetImportManager, readAssetImportSnapshot } from "../src/assets/asset-import-manager.ts";
import { deriveAssetArtifactKey } from "../src/assets/asset-catalog.ts";
import { composeAssetExportPlan, prepareAssetExportPackage } from "../src/assets/asset-export-package.ts";
import { composeAssetPackageImportPlan } from "../src/assets/asset-package-import-plan.ts";
import { createAssetPackageRightsEvidence } from "../src/assets/asset-package-rights-evidence.ts";
import { createAssetProvenanceManifest } from "../src/assets/asset-provenance-manifest.ts";
import { sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
import { createAssetPackageImportDestinationAdapter } from "../src/app/asset-package-import-destination.ts";
import { commitAssetPackageImport, prepareAssetPackageImport } from "../src/app/asset-package-import-transaction.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace,
copyWorkspaceProjectBlob, createProjectWorkspace, exportWorkspaceProject, openWorkspaceProject } from "../src/project/project-workspace.ts";
const digest: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const assetId = "1".repeat(32), hash = (digit: string) => digit.repeat(64);
const entropy = (bytes: Uint8Array): void => { bytes.fill(9); };
async function fixture() {
    const source = new Uint8Array([1, 2, 3, 4]), sourceHash = await sha256AssetBytes(source, digest);
    const recipeHash = hash("a"), artifactKey = await deriveAssetArtifactKey(sourceHash, recipeHash, Object.freeze([]), digest);
    const catalog = Object.freeze({ generation: 1, records: Object.freeze([Object.freeze({ assetId,
                displayName: "Package model", kind: "model" as const, sourceHash, recipeHash,
                artifactKey, dependencyIds: Object.freeze([]) })]) });
    const exportPlan = composeAssetExportPlan(catalog, Object.freeze({ assetIds: Object.freeze([assetId]),
        dependencyPolicy: "include-required" as const, maximumPackageBytes: 65536 }));
    const prepared = await prepareAssetExportPackage(exportPlan, catalog, () => source, digest);
    const provenance = createAssetProvenanceManifest(1, Object.freeze([Object.freeze({ assetId, sourceHash,
            origin: "created" as const, creator: "Creator", sourceUri: null, licenseKind: "spdx" as const,
            licenseExpression: "CC0-1.0", attribution: null, redistributable: true, modificationsAllowed: true })]));
    const rights = await createAssetPackageRightsEvidence(prepared.bytes, provenance, digest);
    return { packageBytes: prepared.bytes, rights };
}
function ids(): () => string { let value = 1; return () => `01890f50-7b2c-7cc8-98c4-dc0c0c07${(value++).toString(16).padStart(4, "0")}`; }
test("AX-APP-508 imports one package generation and round-trips durable source and receipt", async () => {
    const { packageBytes, rights } = await fixture(), manager = createAssetImportManager(16, 32, 17, 1048576);
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Package destination");
    const plan = await composeAssetPackageImportPlan(packageBytes, readAssetImportSnapshot(manager), Object.freeze({ remaps: Object.freeze([]) }), digest);
    const nextId = ids(), destination = createAssetPackageImportDestinationAdapter(Object.freeze({ manager, workspace, plan,
        packageBytes, rightsEvidenceBytes: rights, digest, validator: async () => { }, generateProjectId: nextId }));
    const prepared = await prepareAssetPackageImport(packageBytes, rights, plan, destination, digest);
    await commitAssetPackageImport(prepared);
    assert.equal(readAssetImportSnapshot(manager).generation, 1);
    const durable = workspace.project.assets.find(value => value.kind === "model.gltf")!;
    const payload = durable.payload as Record<string, unknown>;
    assert.deepEqual(copyWorkspaceProjectBlob(workspace, payload["blobSha256"] as string), new Uint8Array([1, 2, 3, 4]));
    assert.equal(workspace.project.assets.some(value => value.kind === "axiom.asset-package-import-receipts"), true);
    const reusePlan = await composeAssetPackageImportPlan(packageBytes,
    readAssetImportSnapshot(manager), Object.freeze({ remaps: Object.freeze([]) }), digest), revisionBeforeReuse = workspace.project.revision;
    const reuseDestination = createAssetPackageImportDestinationAdapter(Object.freeze({ manager, workspace,
        plan: reusePlan, packageBytes, rightsEvidenceBytes: rights, digest, validator: async () => { }, generateProjectId: nextId }));
    const reusePrepared = await prepareAssetPackageImport(packageBytes, rights, reusePlan, reuseDestination, digest);
    await commitAssetPackageImport(reusePrepared);
    assert.equal(readAssetImportSnapshot(manager).generation, 1);
    assert.equal(workspace.project.revision, revisionBeforeReuse + 1);
    const receiptAsset = workspace.project.assets.find(value => value.kind === "axiom.asset-package-import-receipts")!;
    assert.equal((receiptAsset.payload as {
        records: readonly unknown[];
    }).records.length, 2);
    const exported = exportWorkspaceProject(workspace),
    reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Reopened");
    await openWorkspaceProject(reopened, exported.bytes, 1001);
    assert.equal(reopened.project.assets.some(value => value.kind === "axiom.asset-package-import-receipts"), true);
    assert.deepEqual(copyWorkspaceProjectBlob(reopened, payload["blobSha256"] as string), new Uint8Array([1, 2, 3, 4]));
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
    destroyAssetImportManager(manager);
});
test("AX-APP-508 rolls durable workspace back when live batch publication becomes unavailable", async () => {
    const { packageBytes, rights } = await fixture(), manager = createAssetImportManager(16, 32, 17, 1048576);
    const workspace = await createProjectWorkspace(null,
    null, "cc".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Rollback destination"), before = workspace.project;
    const plan = await composeAssetPackageImportPlan(packageBytes, readAssetImportSnapshot(manager), Object.freeze({ remaps: Object.freeze([]) }), digest);
    const destination = createAssetPackageImportDestinationAdapter(Object.freeze({ manager, workspace, plan,
        packageBytes, rightsEvidenceBytes: rights, digest, validator: async () => { }, generateProjectId: ids() }));
    const prepared = await prepareAssetPackageImport(packageBytes, rights, plan, destination, digest);
    destroyAssetImportManager(manager);
    await assert.rejects(commitAssetPackageImport(prepared), /closed|foreign/u);
    assert.equal(workspace.project.revision, before.revision + 2);
    assert.deepEqual(workspace.project.assets, before.assets);
    closeProjectWorkspace(workspace);
});
