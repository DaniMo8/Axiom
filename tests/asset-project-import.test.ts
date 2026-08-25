import assert from "node:assert/strict";
import test from "node:test";
import { copyImportedAssetSource, createAssetImportManager, destroyAssetImportManager, readAssetImportSnapshot } from "../src/assets/asset-import-manager.ts";
import { coordinateAssetProjectImport, createProjectAssetImportManager } from "../src/app/asset-project-import.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace, copyWorkspaceProjectBlob, createProjectWorkspace, resolveWorkspaceProjectAssetId } from "../src/project/project-workspace.ts";
import { destroyBakedTexture, encodeBakedTextureArtifact, generateProceduralTexture } from "../src/assets/texture-baker.ts";
import { encodePhysicsAsset } from "../src/assets/physics-asset.ts";
const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const entropy = (bytes: Uint8Array) => bytes.fill(9);
const request = (assetId: string) => Object.freeze({ assetId, displayName: "Hero", kind: "model" as const,
    recipeHash: "2".repeat(64), dependencyIds: Object.freeze([]) });
test("AX-APP-071 publishes matching catalog, project manifest, and owned source", async () => {
    const manager = createAssetImportManager(4, 4, 5, 64);
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Coordinated");
    const bytes = new Uint8Array([1, 4, 9, 16]), assetId = "1".repeat(32);
    const result = await coordinateAssetProjectImport(manager, workspace, 0, request(assetId), bytes, "model/gltf-binary",
    "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", "01890f73-7b2c-7cc8-98c4-dc0c0c07398f", digest, async (candidate) => { candidate[0] = 0; });
    const record = readAssetImportSnapshot(manager).records[0]!, payload = workspace.project.assets
        .find(entry => entry.id === "01890f72-7b2c-7cc8-98c4-dc0c0c07398f")!.payload as Record<string, unknown>;
    assert.equal(result.sourceHash, record.sourceHash);
    assert.equal(payload["sourceHash"], record.sourceHash);
    assert.deepEqual(copyImportedAssetSource(manager, assetId), bytes);
    assert.deepEqual(copyWorkspaceProjectBlob(workspace, record.sourceHash), bytes);
    assert.equal(resolveWorkspaceProjectAssetId(workspace, assetId), "01890f72-7b2c-7cc8-98c4-dc0c0c07398f");
    const rebuilt = await createProjectAssetImportManager(workspace, 4, 4, 5, 64, digest, async () => undefined);
    assert.deepEqual(readAssetImportSnapshot(rebuilt), readAssetImportSnapshot(manager));
    assert.deepEqual(copyImportedAssetSource(rebuilt, assetId), bytes);
    destroyAssetImportManager(rebuilt);
    destroyAssetImportManager(manager);
    closeProjectWorkspace(workspace);
});
test("AX-APP-071/072 publish and rebuild canonical baked texture assets", async () => {
    const manager = createAssetImportManager(4, 4, 5, 4096);
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Texture");
    const texture = generateProceduralTexture(4, 4, 1, 1, "checker", "srgb", Object.freeze({ magFilter: 9729,
        minFilter: 9729, wrapS: 10497, wrapT: 10497 })), bytes = encodeBakedTextureArtifact(texture);
    destroyBakedTexture(texture);
    const assetId = "4".repeat(32), imageRequest = Object.freeze({ assetId, displayName: "Packed ORM", kind: "image" as const,
        recipeHash: "5".repeat(64), dependencyIds: Object.freeze([]) });
    await coordinateAssetProjectImport(manager, workspace, 0, imageRequest, bytes,
    "application/vnd.axiom.texture", "01890f77-7b2c-7cc8-98c4-dc0c0c07398f", "01890f78-7b2c-7cc8-98c4-dc0c0c07398f", digest, async () => undefined);
    assert.equal(workspace.project.assets.find(entry => entry.id === "01890f77-7b2c-7cc8-98c4-dc0c0c07398f")!.kind, "texture.axiom");
    const rebuilt = await createProjectAssetImportManager(workspace, 4, 4, 5, 4096, digest, async () => undefined);
    assert.deepEqual(copyImportedAssetSource(rebuilt, assetId), bytes);
    destroyAssetImportManager(rebuilt);
    destroyAssetImportManager(manager);
    closeProjectWorkspace(workspace);
});
test("AX-APP-071/072 publish and rebuild canonical physics assets", async () => {
    const manager = createAssetImportManager(4, 4, 5, 4096);
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Physics");
    const asset = { name: "Collider", shapes: [{ id: 0, kind: "sphere", position: [0, 0, 0],
                rotation: [0, 0, 0, 1], parameters: [.5, .5] }], body: { mass: 1, centerOfMass: [0, 0, 0],
            inertia: [1, 1, 1], friction: .5, restitution: 0 }, constraints: [], ragdoll: [] };
    const bytes = encodePhysicsAsset(asset), assetId = "6".repeat(32);
    const importRequest = Object.freeze({ assetId, displayName: "Collider", kind: "scene" as const,
        recipeHash: "7".repeat(64), dependencyIds: Object.freeze([]) });
    await coordinateAssetProjectImport(manager, workspace, 0, importRequest, bytes, "application/vnd.axiom.physics+json",
    "01890f79-7b2c-7cc8-98c4-dc0c0c07398f", "01890f7a-7b2c-7cc8-98c4-dc0c0c07398f", digest, async () => undefined);
    const rebuilt = await createProjectAssetImportManager(workspace, 4, 4, 5, 4096, digest, async () => undefined);
    assert.deepEqual(copyImportedAssetSource(rebuilt, assetId), bytes);
    destroyAssetImportManager(rebuilt);
    destroyAssetImportManager(manager);
    closeProjectWorkspace(workspace);
});
test("AX-APP-071 aborts catalog/source publication when validation or workspace commit fails", async () => {
    const manager = createAssetImportManager(4, 4, 5, 64);
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), entropy, "Failure");
    await assert.rejects(() => coordinateAssetProjectImport(manager,
    workspace, 0, request("2".repeat(32)), new Uint8Array([1]), "model/gltf-binary", "01890f74-7b2c-7cc8-98c4-dc0c0c07398f",
    "01890f75-7b2c-7cc8-98c4-dc0c0c07398f", digest, async () => { throw new Error("invalid GLB"); }), /invalid GLB/u);
    assert.deepEqual([manager.generation, manager.sourceCount, workspace.project.revision], [0, 0, 0]);
    await assert.rejects(() => coordinateAssetProjectImport(manager, workspace, 0, request("3".repeat(32)), new Uint8Array([2]),
    "model/gltf-binary", workspace.project.scenes[0]!.id, "01890f76-7b2c-7cc8-98c4-dc0c0c07398f", digest, async () => undefined), /ambiguous/u);
    assert.deepEqual([manager.generation, manager.sourceCount, workspace.project.revision], [0, 0, 0]);
    destroyAssetImportManager(manager);
    closeProjectWorkspace(workspace);
});
