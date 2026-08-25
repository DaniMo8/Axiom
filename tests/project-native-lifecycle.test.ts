import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { decodeProjectBundleV2 } from "../src/project/project-bundle-v2.ts";
import { closeProjectWorkspace, createProjectWorkspace, newWorkspaceProject,
openWorkspaceProject, saveWorkspaceProjectV2 } from "../src/project/project-workspace.ts";

const hash = async (bytes: Uint8Array): Promise<Uint8Array> =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
const entropy = (bytes: Uint8Array): void => { bytes.fill(7); };

function authoredRootIds(project: Awaited<ReturnType<typeof createProjectWorkspace>>["project"]): readonly string[] {
    return Object.freeze([project.gameplay[0]!.id, project.scenes[0]!.id, project.assets[0]!.id, project.data[0]!.id]);
}

test("new projects begin as native v2 projects with exactly four authored roots", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash,
        createProjectIdGenerator(), entropy, "Native Project");

    assert.equal(workspace.v2PersistenceReady, false);
    assert.deepEqual([workspace.project.gameplay.length, workspace.project.scenes.length,
        workspace.project.assets.length, workspace.project.data.length], [1, 1, 1, 1]);
    const rootIds = authoredRootIds(workspace.project);
    assert.equal(new Set([workspace.projectId, ...rootIds]).size, 5);

    const saved = await saveWorkspaceProjectV2(workspace), bundle = await decodeProjectBundleV2(saved.bytes, hash);
    assert.equal(workspace.v2PersistenceReady, true);
    assert.equal(bundle.packageV2.manifest.schemaVersion, 2);
    assert.deepEqual(bundle.packageV2.manifest.game.rootIds.map(id => id.value), [rootIds[0]]);
    assert.deepEqual(bundle.packageV2.manifest.scene.rootIds.map(id => id.value), [rootIds[1]]);
    assert.deepEqual(bundle.packageV2.manifest.asset.rootIds.map(id => id.value), [rootIds[2]]);
    assert.deepEqual(bundle.packageV2.manifest.data.rootIds.map(id => id.value), [rootIds[3]]);
    assert.equal(bundle.packageV2.manifest.buildSettings.entryGameId, rootIds[0]);
    assert.equal(bundle.packageV2.manifest.buildSettings.startSceneId, rootIds[1]);
    closeProjectWorkspace(workspace);
});

test("native project and domain IDs survive Save and reopen", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash,
        createProjectIdGenerator(), entropy, "First"), created = await newWorkspaceProject(workspace, "Saved Native", 1001),
        expectedProjectId = created.projectId, expectedRootIds = authoredRootIds(created), saved = await saveWorkspaceProjectV2(workspace),
        reopened = await createProjectWorkspace(null, null, "bb".repeat(16), 1002, 5000, hash,
            createProjectIdGenerator(), entropy, "Replacement");

    await openWorkspaceProject(reopened, saved.bytes, 1003);
    assert.equal(reopened.projectId, expectedProjectId);
    assert.deepEqual(authoredRootIds(reopened.project), expectedRootIds);
    assert.equal(reopened.v2PersistenceReady, true);
    closeProjectWorkspace(reopened);
    closeProjectWorkspace(workspace);
});
