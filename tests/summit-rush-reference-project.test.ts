import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildSummitRushReferenceProject, SUMMIT_RUSH_REFERENCE_IDS } from "../games/summit-rush/reference-project.ts";
import { destroyProjectBlobStore } from "../src/project/project-blob-store.ts";
import { decodeProjectBundleV2, encodeProjectBundleV2 } from "../src/project/project-bundle-v2.ts";
import { projectStableIdKey } from "../src/project/project-domain-identity.ts";
import { readProjectDocumentDual } from "../src/project/project-dual-read.ts";
import { compileGameIr } from "../src/project/compiled-game-ir.ts";
import { createNormalizedProjectPlayFork, destroyNormalizedProjectPlayFork,
serviceNormalizedProjectPlayEntry } from "../src/project/project-normalized-play.ts";
import { bindCompiledSummitRushRuntime } from "../src/app/summit-rush-compiled-runtime.ts";

const hash = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const glbPath = decodeURIComponent(new URL("../assets/workbench/summit_rush.glb", import.meta.url).pathname.replace(/^\//u, ""));

test("Phase 1 Summit Rush fixture owns four native domains and round-trips stable IDs", async () => {
    const glb = new Uint8Array(await readFile(glbPath));
    const first = await buildSummitRushReferenceProject(glb, hash);
    const second = await buildSummitRushReferenceProject(glb, hash);
    assert.equal(first.fileName, "summit-rush.axiom2");
    assert.deepEqual(first.bytes, second.bytes);
    const reopened = await decodeProjectBundleV2(first.bytes, hash);
    try {
        const manifest = reopened.packageV2.manifest;
        assert.equal(manifest.schemaVersion, 2);
        assert.equal(manifest.projectId, SUMMIT_RUSH_REFERENCE_IDS.project);
        assert.deepEqual([manifest.game.rootIds.length, manifest.scene.rootIds.length,
            manifest.asset.rootIds.length, manifest.data.rootIds.length], [1, 1, 1, 1]);
        assert.equal(manifest.buildSettings.entryGameId, SUMMIT_RUSH_REFERENCE_IDS.game);
        assert.equal(manifest.buildSettings.startSceneId, SUMMIT_RUSH_REFERENCE_IDS.scene);
        assert.equal(manifest.blobAuthority.totalBytes, glb.byteLength);
        const keys = reopened.packageV2.referenceClosure.resources.map(resource => projectStableIdKey(resource.id));
        assert.deepEqual(keys.sort(), [
            `asset:${SUMMIT_RUSH_REFERENCE_IDS.asset}`, `data-schema:${SUMMIT_RUSH_REFERENCE_IDS.data}`,
            `game-document:${SUMMIT_RUSH_REFERENCE_IDS.game}`, `scene:${SUMMIT_RUSH_REFERENCE_IDS.scene}`
        ].sort());
        assert.equal(reopened.packageV2.referenceClosure.edges.length, 4);
        const normalized = await readProjectDocumentDual(first.bytes, hash);
        assert.equal(normalized.sourceSchemaVersion, 2);
        assert.equal(normalized.projectId, SUMMIT_RUSH_REFERENCE_IDS.project);
        assert.deepEqual(normalized.documents.map(document => projectStableIdKey(document.id)).sort(), keys.sort());
        const authoredBefore = JSON.stringify(normalized), fork = await createNormalizedProjectPlayFork(normalized,
        SUMMIT_RUSH_REFERENCE_IDS.game, hash), play = serviceNormalizedProjectPlayEntry(fork), ir = await compileGameIr(normalized,
        reopened.packageV2.referenceClosure, manifest.buildSettings, Object.freeze([]), hash), binding = bindCompiledSummitRushRuntime(ir);
        assert.equal(play.authoredMutationCount, 0);
        assert.equal(play.discardRequired, true);
        assert.equal(binding.format, "AXSUMMITRUNTIME1");
        destroyNormalizedProjectPlayFork(fork);
        assert.equal(fork.closed, true);
        assert.equal(JSON.stringify(normalized), authoredBefore);
        const scene = normalized.documents.find(document => document.id.kind === "scene")!;
        const sceneText = JSON.stringify(scene.payload);
        for (const id of [SUMMIT_RUSH_REFERENCE_IDS.rider, SUMMIT_RUSH_REFERENCE_IDS.camera,
            SUMMIT_RUSH_REFERENCE_IDS.light, SUMMIT_RUSH_REFERENCE_IDS.courseModel,
            SUMMIT_RUSH_REFERENCE_IDS.cameraComponent, SUMMIT_RUSH_REFERENCE_IDS.colliderComponent])
            assert.match(sceneText, new RegExp(id, "u"));
        const rebuilt = await encodeProjectBundleV2(reopened.packageV2, reopened.blobs, reopened.blobs.generation, hash);
        assert.deepEqual(rebuilt, first.bytes);
    }
    finally {
        destroyProjectBlobStore(reopened.blobs);
    }
});
