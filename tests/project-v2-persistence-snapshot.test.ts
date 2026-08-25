import assert from "node:assert/strict";
import test from "node:test";
import { createNewProjectEnvelope } from "../src/project/project-document.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { decodeProjectPackageV2 } from "../src/project/project-package-v2.ts";
import { createProjectV2PersistenceContext, prepareProjectV2PersistenceSnapshot } from "../src/project/project-v2-persistence-snapshot.ts";
const projectId = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", sceneId = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f",
hash = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
function topology(plan: Awaited<ReturnType<typeof createProjectV1MigrationPlan>>, quality: "balanced" | "low") {
    const game = plan.documents.find(document => document.id.kind === "game-document")!.id;
    const scene = plan.documents.find(document => document.id.kind === "scene")!.id;
    return Object.freeze({ edges: Object.freeze([Object.freeze({ source: game, target: scene, fieldPath: "/startSceneId" })]),
        settings: Object.freeze({ target: "web" as const, entryGameId: game.value, startSceneId: scene.value,
            capabilityLock: Object.freeze([]), quality, offline: true }) });
}
test("AX-PRJ-163/164 prepare one exact v2 authority for Save and checkpoint", async () => {
    const project = createNewProjectEnvelope(projectId,
    sceneId, "Persistence"), plan = await createProjectV1MigrationPlan(project, hash), ids = Object.freeze(plan.documents.map(document => document
        .id)), context = await createProjectV2PersistenceContext(project, 0, ids, topology(plan, "balanced").edges,
        topology(plan, "balanced").settings, hash), first = await prepareProjectV2PersistenceSnapshot(project, 0, context, hash), second
        = await prepareProjectV2PersistenceSnapshot(project, 0, context, hash), decoded = await decodeProjectPackageV2(first.checkpointBytes, hash);
    assert.deepEqual(first.checkpointBytes, second.checkpointBytes);
    assert.equal(first.checkpointHash, second.checkpointHash);
    assert.equal(decoded.manifest.referenceClosure.digest, context.referenceClosure.digest);
    assert.deepEqual(decoded.manifest.buildSettings, context.buildSettings);
    assert.ok(Object.isFrozen(context));
    assert.ok(Object.isFrozen(first));
});
test("AX-PRJ-164 rejects revision and blob-generation drift before publication", async () => {
    const project = createNewProjectEnvelope(projectId, sceneId, "Stale"), plan = await createProjectV1MigrationPlan(project,
    hash), context = await createProjectV2PersistenceContext(project, 4, Object.freeze(plan.documents.map(document =>
    document.id)), topology(plan, "low").edges, topology(plan, "low").settings, hash);
    await assert.rejects(prepareProjectV2PersistenceSnapshot(project, 5, context, hash), /stale/u);
    await assert.rejects(prepareProjectV2PersistenceSnapshot(Object.freeze({ ...project, revision: 1 }), 4, context, hash), /stale/u);
});
