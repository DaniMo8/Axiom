import assert from "node:assert/strict";
import test from "node:test";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
import { readProjectDocumentDual } from "../src/project/project-dual-read.ts";
import { closeProjectWorkspace, createProjectWorkspace, commitWorkspaceWorldScene, configureWorkspaceProjectV2Persistence,
exportWorkspaceProject, exportWorkspaceProjectV2Candidate, openWorkspaceProject, saveWorkspaceProjectV2 } from "../src/project/project-workspace.ts";
import { closeIndexedDbProjectStore, openIndexedDbProjectStore } from "../src/platform/indexeddb-project-store.ts";
import { FakeIndexedDbFactory } from "./support/fake-indexeddb.ts";
const hash = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
const entropy = (bytes: Uint8Array) => bytes.fill(7);
function topology(plan: Awaited<ReturnType<typeof createProjectV1MigrationPlan>>, quality: "low" | "balanced" | "high") {
    const game = plan.documents.find(document => document.id.kind === "game-document")!.id;
    const scene = plan.documents.find(document => document.id.kind === "scene")!.id;
    return Object.freeze({
        edges: Object.freeze([Object.freeze({ source: game, target: scene, fieldPath: "/startSceneId" })]),
        buildSettings: Object.freeze({ target: "web" as const, entryGameId: game.value, startSceneId: scene.value,
            capabilityLock: Object.freeze([]), quality, offline: true }),
    });
}
test("AX-PRJ-154 exports the live workspace through reviewed v2 authorities without changing Save", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash, createProjectIdGenerator(),
    entropy, "V2 Candidate"), plan = await createProjectV1MigrationPlan(workspace.project, hash), resources = Object.freeze(plan
        .documents.map(document => Object.freeze({ id: document.id, revision: 0 }))), closure = await createProjectReferenceClosure(Object.freeze({
        game: 0, scene: 0, asset: 0, data: 0
    }), resources, topology(plan, "balanced").edges, hash), candidate = await exportWorkspaceProjectV2Candidate(workspace,
    closure, topology(plan, "balanced").buildSettings), reopened = await readProjectDocumentDual(candidate.bytes, hash);
    assert.equal(candidate.fileName, "V2 Candidate.axiom2");
    assert.equal(reopened.sourceSchemaVersion, 2);
    assert.equal(reopened.projectId, workspace.projectId);
    assert.equal(reopened.documents.length, 4);
    const replacement = await createProjectWorkspace(null, null, "bb".repeat(16),
    1001, 5000, hash, createProjectIdGenerator(), entropy, "Replacement"), opened = await openWorkspaceProject(replacement, candidate.bytes, 1002);
    assert.deepEqual(opened, workspace.project);
    assert.equal(replacement.projectId, workspace.projectId);
    closeProjectWorkspace(replacement);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-154 rejects stale or incomplete closure before returning bytes", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash, createProjectIdGenerator(), entropy, "Blocked"),
    closure = await createProjectReferenceClosure(Object.freeze({ game: 0, scene: 0, asset: 0, data: 0 }), Object.freeze([]), Object.freeze([]), hash);
    await assert.rejects(exportWorkspaceProjectV2Candidate(workspace,
    closure, Object.freeze({ target: "web", entryGameId: null, startSceneId: null, capabilityLock: Object.freeze([]),
        quality: "low", offline: true })), /omits/u);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-165/166 install reviewed authority and make v2 the portable Save path", async () => {
    const workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash, createProjectIdGenerator(), entropy, "V2 Save");
    assert.equal(workspace.v2PersistenceReady, true);
    await openWorkspaceProject(workspace, exportWorkspaceProject(workspace).bytes, 1001);
    await commitWorkspaceWorldScene(workspace, workspace.project.scenes[0]!.id, Object.freeze({ changed: true }), "01890f72-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.equal(workspace.v2PersistenceReady, true);
    assert.equal((await saveWorkspaceProjectV2(workspace)).fileName, "V2 Save.axiom2");
    const plan = await createProjectV1MigrationPlan(workspace.project, hash), ids = Object.freeze(plan.documents.map(document => document.id));
    const reviewed = topology(plan, "high");
    const context = await configureWorkspaceProjectV2Persistence(workspace,
    ids, reviewed.edges, reviewed.buildSettings);
    assert.equal(workspace.v2PersistenceReady, true);
    const saved = await saveWorkspaceProjectV2(workspace),
    replacement = await createProjectWorkspace(null, null, "bb".repeat(16), 1001, 5000, hash, createProjectIdGenerator(), entropy, "Replacement");
    assert.equal(saved.fileName, "V2 Save.axiom2");
    await openWorkspaceProject(replacement, saved.bytes, 1002);
    assert.equal(replacement.v2PersistenceReady, true);
    const repeated = await saveWorkspaceProjectV2(replacement);
    assert.deepEqual(repeated.bytes, saved.bytes);
    assert.equal(repeated.checkpointHash, saved.checkpointHash);
    assert.deepEqual(context.buildSettings, reviewed.buildSettings);
    closeProjectWorkspace(replacement);
    closeProjectWorkspace(workspace);
});
test("AX-PRJ-168/170 reopen a v2 workspace from durable checkpoint with Save authority intact", async () => {
    const source = await createProjectWorkspace(null, null, "aa"
        .repeat(16), 1000, 5000, hash, createProjectIdGenerator(), entropy, "Durable V2"), plan = await createProjectV1MigrationPlan(source.project, hash);
    await configureWorkspaceProjectV2Persistence(source, Object
        .freeze(plan.documents.map(document => document.id)), topology(plan, "balanced").edges, topology(plan, "balanced").buildSettings);
    const portable = await saveWorkspaceProjectV2(source),
    factory = new FakeIndexedDbFactory(), store = await openIndexedDbProjectStore(factory as unknown as IDBFactory, "Workspace V2 Recovery",
    1), durable = await createProjectWorkspace(store, null, "bb".repeat(16), 1001, 5000, hash, createProjectIdGenerator(), entropy, "Temporary");
    await openWorkspaceProject(durable, portable.bytes, 1002);
    const id = durable.projectId;
    assert.equal(durable.v2PersistenceReady, true);
    closeProjectWorkspace(durable);
    const recovered = await createProjectWorkspace(store, id, "cc".repeat(16), 1003, 5000, hash, createProjectIdGenerator(), entropy, "Unused");
    assert.equal(recovered.projectId, id);
    assert.equal(recovered.v2PersistenceReady, true);
    assert.deepEqual((await saveWorkspaceProjectV2(recovered)).bytes, portable.bytes);
    closeProjectWorkspace(recovered);
    closeProjectWorkspace(source);
    closeIndexedDbProjectStore(store);
});
