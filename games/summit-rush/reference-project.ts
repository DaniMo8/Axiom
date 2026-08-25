import { createProjectBlobStore, destroyProjectBlobStore, publishProjectBlob } from "../../src/project/project-blob-store.ts";
import { encodeProjectBundleV2 } from "../../src/project/project-bundle-v2.ts";
import type { ProjectSha256Adapter } from "../../src/project/project-digest.ts";
import { validateProjectEnvelope } from "../../src/project/project-envelope.ts";
import { createProjectV1MigrationPlan } from "../../src/project/project-v1-migration-plan.ts";
import { finalizeProjectPackageV2 } from "../../src/project/project-package-v2.ts";
import { createProjectReferenceClosure } from "../../src/project/project-reference-closure.ts";

export const SUMMIT_RUSH_REFERENCE_IDS = Object.freeze({
    project: "0198f040-1000-7000-8000-000000000001",
    game: "0198f040-1000-7000-8000-000000000002",
    scene: "0198f040-1000-7000-8000-000000000003",
    asset: "0198f040-1000-7000-8000-000000000004",
    data: "0198f040-1000-7000-8000-000000000005",
    rider: "0198f040-1000-4000-8000-000000000006",
    camera: "0198f040-1000-4000-8000-000000000007",
    light: "0198f040-1000-4000-8000-000000000008",
    courseModel: "0198f040-1000-4000-8000-000000000009",
    riderTransform: "0198f040-1000-4000-8000-00000000000a",
    cameraComponent: "0198f040-1000-4000-8000-00000000000b",
    lightComponent: "0198f040-1000-4000-8000-00000000000c",
    modelComponent: "0198f040-1000-4000-8000-00000000000d",
    colliderComponent: "0198f040-1000-4000-8000-00000000000e",
});

export interface SummitRushReferenceProject {
    readonly fileName: "summit-rush.axiom2";
    readonly bytes: Uint8Array;
    readonly sourceAssetPath: "assets/workbench/summit_rush.glb";
}

/** Phase-1 fixture composition. This does not claim runtime or standalone integration. */
export async function buildSummitRushReferenceProject(
glbBytes: Uint8Array, adapter: ProjectSha256Adapter): Promise<SummitRushReferenceProject> {
    if (!(glbBytes instanceof Uint8Array) || glbBytes.byteLength < 20)
        throw new RangeError("Summit Rush source GLB is invalid");
    const digestResult = await adapter(glbBytes.slice());
    const digestBytes = digestResult instanceof Uint8Array ? digestResult : new Uint8Array(digestResult);
    const blobSha256 = Array.from(digestBytes, value => value.toString(16).padStart(2, "0")).join("");
    const ids = SUMMIT_RUSH_REFERENCE_IDS;
    const envelope = validateProjectEnvelope({
        magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: ids.project, revision: 1,
        worlds: [],
        assets: [{ id: ids.asset, name: "Summit Rush Course", kind: "model", payload: {
            assetId: ids.asset, sourcePath: "assets/workbench/summit_rush.glb", blobSha256,
            mime: "model/gltf-binary", importRecipe: "axiom.glb.direct/1", license: "Axiom project asset",
            provenance: "Existing Axiom Summit Rush vertical-slice GLB", dependencies: []
        } }],
        scenes: [{ id: ids.scene, name: "Powder Circuit", kind: "scene", payload: {
            sceneId: ids.scene, activeCameraEntityId: ids.camera,
            entities: [
                { entityId: ids.courseModel, name: "Course", parentId: null, components: [
                    { componentId: ids.modelComponent, kind: "model", assetId: ids.asset },
                    { componentId: ids.colliderComponent, kind: "collider", shape: "mesh", assetId: ids.asset }
                ] },
                { entityId: ids.rider, name: "Rider Spawn", parentId: null, components: [
                    { componentId: ids.riderTransform, kind: "spawn-point", position: [0, 118, 0] }
                ] },
                { entityId: ids.camera, name: "Race Camera", parentId: null, components: [
                    { componentId: ids.cameraComponent, kind: "camera", projection: "perspective", fieldOfViewDegrees: 55,
                        near: 0.1, far: 2000, position: [0, 121, -6] }
                ] },
                { entityId: ids.light, name: "Sun", parentId: null, components: [
                    { componentId: ids.lightComponent, kind: "directional-light", intensity: 1.05,
                        direction: [-0.35, -0.8, -0.45] }
                ] }
            ], walkableArea: { kind: "course-corridor", width: 144, startZ: 0, endZ: 900 }
        } }],
        gameplay: [{ id: ids.game, name: "Summit Rush", kind: "game", payload: {
            gameId: ids.game, startSceneId: ids.scene, playerSpawnEntityId: ids.rider,
            inputActions: [
                { id: "move.left", keys: ["ArrowLeft", "KeyA"] },
                { id: "move.right", keys: ["ArrowRight", "KeyD"] },
                { id: "move.brake", keys: ["KeyS"] },
                { id: "move.jump", keys: ["Space"] },
                { id: "game.restart", keys: ["KeyR"] }
            ],
            objective: { id: "objective.finish", kind: "reach-distance", dataSchemaId: ids.data,
                field: "courseLengthMeters", outcome: "win" },
            hud: [{ id: "hud.progress", kind: "text", binding: "runtime.courseProgress" }],
            audioPolicy: { enabled: true, captionsRequired: true }
        } }],
        data: [{ id: ids.data, name: "Race Settings", kind: "schema", payload: {
            dataSchemaId: ids.data, version: 1,
            fields: [
                { id: "courseLengthMeters", type: "number", value: 900 },
                { id: "trackWidthMeters", type: "number", value: 144 },
                { id: "finishMessage", type: "string", value: "Finish" }
            ]
        } }],
        extensions: { "axiom.project": { name: "Summit Rush", authoringDomains: ["game", "scene", "asset", "data"] } },
        blobs: [{ sha256: blobSha256, byteLength: glbBytes.byteLength, mime: "model/gltf-binary" }]
    });
    const plan = await createProjectV1MigrationPlan(envelope, adapter);
    const byKind = new Map(plan.documents.map(document => [`${document.id.kind}:${document.id.value}`, document.id]));
    const game = byKind.get(`game-document:${ids.game}`)!, scene = byKind.get(`scene:${ids.scene}`)!,
        asset = byKind.get(`asset:${ids.asset}`)!, data = byKind.get(`data-schema:${ids.data}`)!;
    const closure = await createProjectReferenceClosure(Object.freeze({ game: 1, scene: 1, asset: 1, data: 1 }),
        Object.freeze([game, scene, asset, data].map(id => Object.freeze({ id, revision: 1 }))), Object.freeze([
            Object.freeze({ source: game, target: scene, fieldPath: "/startSceneId" }),
            Object.freeze({ source: game, target: data, fieldPath: "/objective/dataSchemaId" }),
            Object.freeze({ source: scene, target: asset, fieldPath: "/entities/0/components/0/assetId" }),
            Object.freeze({ source: scene, target: data, fieldPath: "/walkableArea" })
        ]), adapter);
    const packageV2 = await finalizeProjectPackageV2(plan, closure, Object.freeze({ target: "web", entryGameId: ids.game,
        startSceneId: ids.scene, capabilityLock: Object.freeze([]), quality: "balanced", offline: true }), adapter);
    const store = createProjectBlobStore(1, Math.max(glbBytes.byteLength, 1));
    try {
        await publishProjectBlob(store, store.generation, glbBytes, "model/gltf-binary", adapter);
        const bytes = await encodeProjectBundleV2(packageV2, store, store.generation, adapter);
        return Object.freeze({ fileName: "summit-rush.axiom2", bytes,
            sourceAssetPath: "assets/workbench/summit_rush.glb" });
    }
    finally {
        destroyProjectBlobStore(store);
    }
}
