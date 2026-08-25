import {
abortPreparedAssetImport, commitPreparedAssetImport, createAssetImportManager, destroyAssetImportManager, prepareAssetImport, readPreparedAssetImport,
type AssetImportManager, type AssetImportRequest, type AssetImportResult, type AssetImportValidator } from "../assets/asset-import-manager.ts";
import { decodeBakedTextureArtifact, destroyBakedTexture } from "../assets/texture-baker.ts";
import { decodeRigProfile, destroyRigProfile } from "../assets/rig-profile.ts";
import { decodePhysicsAsset } from "../assets/physics-asset.ts";
import type { AssetSha256Adapter } from "../assets/asset-source-store.ts";
import { commitWorkspaceProjectAssetImport, copyWorkspaceProjectBlob, type ProjectWorkspace } from "../project/project-workspace.ts";
import "./asset-package-import-transaction.ts";
/** AX-APP-071 */
export async function coordinateAssetProjectImport(manager: AssetImportManager,
workspace: ProjectWorkspace, expectedGeneration: number, request: AssetImportRequest, sourceBytes: Uint8Array, mime: string, projectAssetId:
string, commandId: string, digest: AssetSha256Adapter, validator: AssetImportValidator, signal?: AbortSignal): Promise<AssetImportResult> {
    const supported = request.kind === "model" && mime === "model/gltf-binary"
        || request.kind === "image" && mime === "application/vnd.axiom.texture"
        || request.kind === "animation" && mime === "application/vnd.axiom.rig+json"
        || request.kind === "scene" && mime === "application/vnd.axiom.physics+json";
    if (!supported)
        throw new RangeError("project import kind and MIME are unsupported or inconsistent");
    const prepared = await prepareAssetImport(manager, expectedGeneration, request, sourceBytes, digest, validator);
    try {
        const snapshot = readPreparedAssetImport(prepared);
        await commitWorkspaceProjectAssetImport(workspace, snapshot.record, sourceBytes, mime, projectAssetId, commandId, signal);
        return commitPreparedAssetImport(prepared);
    }
    catch (error) {
        abortPreparedAssetImport(prepared);
        throw error;
    }
}
/** AX-APP-072 */
export async function createProjectAssetImportManager(workspace: ProjectWorkspace, maximumEntries: number, maximumEdges:
number, maximumSources: number, byteBudget: number, digest: AssetSha256Adapter, validator: AssetImportValidator): Promise<AssetImportManager> {
    if (typeof digest !== "function" || typeof validator !== "function")
        throw new TypeError("asset manager rebuild callbacks are invalid");
    const manager = createAssetImportManager(maximumEntries, maximumEdges, maximumSources, byteBudget);
    try {
        for (const asset of workspace.project.assets) {
            if (asset.kind !== "model.gltf" && asset.kind !== "texture.axiom" && asset.kind !== "animation.axiom"
                && asset.kind !== "scene.axiom")
                continue;
            const payload = asset.payload;
            if (typeof payload !== "object" || payload === null || Array.isArray(payload))
                throw new TypeError("project model asset payload is invalid");
            const record = payload as Record<string, unknown>, dependenciesValue = record["dependencyIds"] ?? Object.freeze([]);
            if (!Array.isArray(dependenciesValue))
                throw new TypeError("project asset dependencies are invalid");
            const dependencies = Object.freeze([...dependenciesValue]) as readonly string[];
            const sourceKey = record["sourceKey"], sourceHash = record["sourceHash"], recipeHash = record["recipeHash"];
            const artifactKey = record["artifactKey"], blobSha256 = record["blobSha256"], mime = record["mime"];
            if (typeof sourceKey !== "string" || typeof sourceHash !== "string" || typeof recipeHash !== "string"
                || typeof artifactKey !== "string" || typeof blobSha256 !== "string"
                || asset.kind === "model.gltf" && mime !== "model/gltf-binary"
                || asset.kind === "texture.axiom" && mime !== "application/vnd.axiom.texture"
                || asset.kind === "animation.axiom" && mime !== "application/vnd.axiom.rig+json"
                || asset.kind === "scene.axiom" && mime !== "application/vnd.axiom.physics+json"
                || sourceHash !== blobSha256 || sourceHash !== workspace.project.blobs.find(blob => blob.sha256 === blobSha256)?.sha256)
                throw new RangeError("project model asset payload is inconsistent");
            const request = Object.freeze({ assetId: sourceKey, displayName: asset.name,
                kind: asset.kind === "model.gltf" ? "model" as const
                    : asset.kind === "texture.axiom" ? "image" as const
                        : asset.kind === "animation.axiom" ? "animation" as const : "scene" as const,
                recipeHash, dependencyIds: dependencies });
            const assetValidator: AssetImportValidator = asset.kind === "model.gltf" ? validator
                : asset.kind === "texture.axiom" ? async (bytes) => {
                    const texture = decodeBakedTextureArtifact(bytes);
                    destroyBakedTexture(texture);
                }
                    : asset.kind === "animation.axiom" ? async (bytes) => {
                        const profile = decodeRigProfile(bytes);
                        destroyRigProfile(profile);
                    }
                        : async (bytes) => { decodePhysicsAsset(bytes); };
            const prepared
            = await prepareAssetImport(manager, manager.generation, request, copyWorkspaceProjectBlob(workspace, blobSha256), digest, assetValidator);
            try {
                const snapshot = readPreparedAssetImport(prepared);
                if (snapshot.record.sourceHash !== sourceHash || snapshot.record.artifactKey !== artifactKey)
                    throw new Error("project asset derivation differs from durable metadata");
                commitPreparedAssetImport(prepared);
            }
            catch (error) {
                abortPreparedAssetImport(prepared);
                throw error;
            }
        }
        return manager;
    }
    catch (error) {
        destroyAssetImportManager(manager);
        throw error;
    }
}
