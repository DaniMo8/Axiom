import assert from "node:assert/strict";
import test from "node:test";
import { createNewProjectEnvelope, encodeProjectFile } from "../src/project/project-document.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "../src/project/project-envelope.ts";
import { checkpointProjectSession, checkpointProjectSessionV2, createProjectSession, createProjectSessionV2 } from "../src/project/project-session.ts";
import { closeIndexedDbProjectStore, openIndexedDbProjectStore } from "../src/platform/indexeddb-project-store.ts";
import { restoreProjectFromStore, restoreProjectV2FromStore } from "../src/project/project-store-restore.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectV2PersistenceContext, prepareProjectV2PersistenceSnapshot } from "../src/project/project-v2-persistence-snapshot.ts";
import { FakeIndexedDbFactory } from "./support/fake-indexeddb.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", sceneId = "017f22e2-79b0-7000-8000-000000000001";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
function revision(project: ProjectEnvelopeV1, value: number): ProjectEnvelopeV1 {
    const source = JSON.parse(new TextDecoder().decode(encodeProjectFile(project))) as Record<string, unknown>;
    source["revision"] = value;
    return validateProjectEnvelope(source);
}
test("AX-PRJ-025 returns explicit empty selection for absent project", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Restore Empty", 1);
    const result = await restoreProjectFromStore(store, projectId, sha);
    assert.deepEqual(result, { checkpoint: null, hash: null, generation: null, diagnostics: [] });
});
test("AX-PRJ-025 restores the verified current project with frozen ownership", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Restore Current", 1);
    const zero = createNewProjectEnvelope(projectId, sceneId, "Opening"), session = await createProjectSession(zero, store, "aa".repeat(16), 0, 1000, sha);
    await checkpointProjectSession(session, revision(zero, 1));
    const result = await restoreProjectFromStore(store, projectId, sha);
    assert.equal(result.checkpoint!.revision, 1);
    assert.equal(result.generation, 1);
    assert.deepEqual(result.diagnostics, []);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.checkpoint));
});
test("AX-PRJ-025 falls back from corrupt current and rejects when both generations corrupt", async () => {
    const factory = new FakeIndexedDbFactory();
    const store = await openIndexedDbProjectStore(factory as unknown as IDBFactory, "Restore Fallback", 1);
    const zero = createNewProjectEnvelope(projectId, sceneId, "Opening"), session = await createProjectSession(zero, store, "aa".repeat(16), 0, 1000, sha);
    await checkpointProjectSession(session, revision(zero, 1));
    const generations = factory.database!.records.get("generations")!;
    const current = generations.get(JSON.stringify([projectId, 1])) as {
        bytes: Uint8Array;
    };
    current.bytes = new Uint8Array([1, 2]);
    const fallback = await restoreProjectFromStore(store, projectId, sha);
    assert.equal(fallback.checkpoint!.revision, 0);
    assert.equal(fallback.generation, 0);
    assert.equal(fallback.diagnostics.length, 1);
    const previous = generations.get(JSON.stringify([projectId, 0])) as {
        bytes: Uint8Array;
    };
    previous.bytes = new Uint8Array([1, 2]);
    await assert.rejects(restoreProjectFromStore(store, projectId, sha));
});
test("AX-PRJ-025 propagates abort and rejects closed storage", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Restore Abort", 1);
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(restoreProjectFromStore(store, projectId, sha, controller.signal));
    closeIndexedDbProjectStore(store);
    await assert.rejects(restoreProjectFromStore(store, projectId, sha));
});
test("AX-PRJ-170 restores matching v2 context and falls back with its generation", async () => {
    const factory = new FakeIndexedDbFactory(), store = await openIndexedDbProjectStore(factory as unknown as IDBFactory,
    "Restore V2", 1), zero = createNewProjectEnvelope(projectId, sceneId, "V2"), prepare = async (project: ProjectEnvelopeV1) => {
        const plan = await createProjectV1MigrationPlan(project, sha), game = plan.documents.find(document => document.id.kind === "game-document")!.id,
            scene = plan.documents.find(document => document.id.kind === "scene")!.id, context = await createProjectV2PersistenceContext(project, 0,
            Object.freeze(plan.documents.map(document => document.id)), Object.freeze([Object.freeze({ source: game, target: scene,
                fieldPath: "/startSceneId" })]), Object.freeze({ target: "web" as const, entryGameId: game.value, startSceneId: scene.value,
                capabilityLock: Object.freeze([]), quality: "high" as const, offline: true }), sha);
        return prepareProjectV2PersistenceSnapshot(project, 0, context, sha);
    }, zeroSnapshot = await prepare(zero), session
    = await createProjectSessionV2(zero, zeroSnapshot, store, "aa".repeat(16), 0, 1000, sha), one = revision(zero, 1), oneSnapshot = await prepare(one);
    await checkpointProjectSessionV2(session, one, oneSnapshot);
    const current = await restoreProjectV2FromStore(store, projectId, sha);
    assert.equal(current?.project.revision, 1);
    assert.equal(current?.context.buildSettings.quality, "high");
    const generations = factory.database!.records.get("generations")!, record = generations.get(JSON.stringify([projectId, 1])) as {
        bytes: Uint8Array;
    };
    record.bytes = new Uint8Array([1, 2]);
    const fallback = await restoreProjectV2FromStore(store, projectId, sha);
    assert.equal(fallback?.project.revision, 0);
    assert.equal(fallback?.generation, 0);
    assert.equal(fallback?.context.referenceClosure.digest, zeroSnapshot.packageV2.referenceClosure.digest);
    assert.equal(fallback?.diagnostics.length, 1);
});
