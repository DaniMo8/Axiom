import assert from "node:assert/strict";
import test from "node:test";
import { createAssetPackageImportReceipt } from "../src/assets/asset-package-import-receipt.ts";
import { sha256AssetBytes } from "../src/assets/asset-source-store.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace,
copyWorkspaceProjectBlob, createProjectWorkspace, prepareWorkspaceAssetPackageImport } from "../src/project/project-workspace.ts";
const digest = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const entropy = (bytes: Uint8Array): void => { bytes.fill(7); };
const id = (digit: string): string => digit.repeat(32), hash = (digit: string): string => digit.repeat(64);
const projectAssetId = "01890f50-7b2c-7cc8-98c4-dc0c0c07398f";
const receiptEntryId = "01890f51-7b2c-7cc8-98c4-dc0c0c07398f";
const commandId = "01890f52-7b2c-7cc8-98c4-dc0c0c07398f";
const rollbackCommandId = "01890f53-7b2c-7cc8-98c4-dc0c0c07398f";
async function request(workspaceRevision: number) {
    const sourceBytes = new Uint8Array([1, 2, 3, 4]), sourceHash = await sha256AssetBytes(sourceBytes, digest);
    const record = Object.freeze({ assetId: id("1"), displayName: "Package model", kind: "model" as const,
        sourceHash, recipeHash: hash("a"), artifactKey: hash("b"), dependencyIds: Object.freeze([]) });
    const receipt = await createAssetPackageImportReceipt(Object.freeze({ packagePlanId: "asset-export-1234567890abcdef",
        packageHash: hash("c"), rightsEvidenceHash: hash("d"), destinationGenerationBefore: 0,
        destinationGenerationAfter: 1, sourceCommitToken: "workspace.import.1", catalogCommitToken: "catalog.import.1",
        records: Object.freeze([Object.freeze({ packageAssetId: record.assetId,
                destinationAssetId: record.assetId, action: "imported" as const })]) }), digest);
    return Object.freeze({ expectedProjectRevision: workspaceRevision,
        entries: Object.freeze([Object.freeze({ record, sourceBytes, mime: "model/gltf-binary", projectAssetId })]),
        receipt, receiptEntryId, commandId, rollbackCommandId, commitToken: "workspace.import.1" });
}
test("AX-PRJ-135 prepares without mutation and commits assets, blobs, and receipt in one revision", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Package workspace");
    const before = workspace.project, prepared = await prepareWorkspaceAssetPackageImport(workspace, await request(before.revision));
    assert.equal(workspace.project, before);
    assert.equal(prepared.name, "catalog");
    const token = await prepared.commit();
    assert.equal(token, "workspace.import.1");
    assert.equal(workspace.project.revision, before.revision + 1);
    const imported = workspace.project.assets.find(value => value.id === projectAssetId)!;
    assert.equal(imported.kind, "model.gltf");
    const payload = imported.payload as Readonly<Record<string, unknown>>;
    assert.deepEqual(copyWorkspaceProjectBlob(workspace, payload["blobSha256"] as string), new Uint8Array([1, 2, 3, 4]));
    const evidence = workspace.project.assets.find(value => value.id === receiptEntryId)!;
    assert.equal(evidence.kind, "axiom.asset-package-import-receipts");
    assert.equal(((evidence.payload as {
        records: readonly unknown[];
    }).records).length, 1);
    await prepared.rollback(token);
    assert.equal(workspace.project.revision, before.revision + 2);
    assert.equal(workspace.project.assets.some(value => value.id === projectAssetId || value.id === receiptEntryId), false);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-135 abort and prepare failure leave exact workspace state", async () => {
    const workspace = await createProjectWorkspace(null, null, "bb".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Package abort");
    const before = workspace.project, prepared = await prepareWorkspaceAssetPackageImport(workspace, await request(before.revision));
    prepared.abort();
    assert.equal(workspace.project, before);
    prepared.abort();
    const invalid = await request(before.revision);
    await assert.rejects(prepareWorkspaceAssetPackageImport(workspace, Object.freeze({ ...invalid,
        entries: Object.freeze([Object.freeze({ ...invalid.entries[0]!, sourceBytes: new Uint8Array([9]) })]) })), /hash/u);
    assert.equal(workspace.project, before);
    closeProjectWorkspace(workspace);
});
