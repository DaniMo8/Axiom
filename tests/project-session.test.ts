import assert from "node:assert/strict";
import test from "node:test";
import { createNewProjectEnvelope, encodeProjectFile } from "../src/project/project-document.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "../src/project/project-envelope.ts";
import { closeIndexedDbProjectStore, openIndexedDbProjectStore } from "../src/platform/indexeddb-project-store.ts";
import { checkpointProjectSession, checkpointProjectSessionV2, closeProjectSession,
createProjectSession, createProjectSessionV2, snapshotProjectSession, stageProjectSessionBlob } from "../src/project/project-session.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectV2PersistenceContext, prepareProjectV2PersistenceSnapshot } from "../src/project/project-v2-persistence-snapshot.ts";
import { decodeProjectPackageV2 } from "../src/project/project-package-v2.ts";
import { FakeIndexedDbFactory } from "./support/fake-indexeddb.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", sceneId = "017f22e2-79b0-7000-8000-000000000001";
const projectIdB = "017f22e2-79b0-7000-8000-000000000002", sceneIdB = "017f22e2-79b0-7000-8000-000000000003";
const ownerA = "aa".repeat(16), ownerB = "bb".repeat(16);
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const hex = (bytes: Uint8Array): string => Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
function revision(project: ProjectEnvelopeV1, value: number): ProjectEnvelopeV1 {
    const source = JSON.parse(new TextDecoder().decode(encodeProjectFile(project))) as Record<string, unknown>;
    source["revision"] = value;
    return validateProjectEnvelope(source);
}
function topology(plan: Awaited<ReturnType<typeof createProjectV1MigrationPlan>>, quality: "high") {
    const game = plan.documents.find(document => document.id.kind === "game-document")!.id;
    const scene = plan.documents.find(document => document.id.kind === "scene")!.id;
    return Object.freeze({ edges: Object.freeze([Object.freeze({ source: game, target: scene, fieldPath: "/startSceneId" })]),
        settings: Object.freeze({ target: "web" as const, entryGameId: game.value, startSceneId: scene.value,
            capabilityLock: Object.freeze([]), quality, offline: true }) });
}
test("AX-PRJ-021/023 creates a writable checkpointed opaque session", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Session Writable", 1);
    const project = createNewProjectEnvelope(projectId, sceneId, "Opening");
    const session = await createProjectSession(project, store, ownerA, 0, 5000, sha);
    assert.equal(session.writable, true);
    assert.equal(session.closed, false);
    assert.equal(session.lastCheckpoint!.revision, 0);
    assert.equal(snapshotProjectSession(session).projectId, projectId);
    assert.ok(Object.isFrozen(session));
    assert.equal((await store.readHead(projectId))!.currentRevision, 0);
    closeProjectSession(session);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-021 returns explicit read-only session for a live foreign lease without writing", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Session Readonly", 1);
    const project = createNewProjectEnvelope(projectId, sceneId, "Opening");
    const first = await createProjectSession(project, store, ownerA, 0, 5000, sha);
    const second = await createProjectSession(project, store, ownerB, 1, 5000, sha);
    assert.equal(second.writable, false);
    assert.equal(second.lastCheckpoint, null);
    assert.equal((await store.readHead(projectId))!.currentGeneration, 0);
    await assert.rejects(checkpointProjectSession(second, revision(project, 1)), /read-only/);
    closeProjectSession(first);
    closeProjectSession(second);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-022 checkpoints newer state and is failure-atomic after stale takeover", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Session Stale", 1);
    const zero = createNewProjectEnvelope(projectId, sceneId, "Opening"), one = revision(zero, 1), two = revision(zero, 2);
    const first = await createProjectSession(zero, store, ownerA, 0, 1000, sha);
    const second = await createProjectSession(one, store, ownerB, 1000, 1000, sha);
    assert.equal(second.lastCheckpoint!.revision, 1);
    await assert.rejects(checkpointProjectSession(first, two), (error: unknown) => error instanceof Error && error.name === "ProjectFenceError");
    assert.equal(snapshotProjectSession(first).revision, 0);
    assert.equal(first.lastCheckpoint!.revision, 0);
    assert.equal((await store.readHead(projectId))!.currentRevision, 1);
});
test("AX-PRJ-021 isolates distinct projects sharing one store", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Session Isolation", 1);
    const first = await createProjectSession(createNewProjectEnvelope(projectId, sceneId, "A"), store, ownerA, 0, 1000, sha);
    const second = await createProjectSession(createNewProjectEnvelope(projectIdB, sceneIdB, "B"), store, ownerB, 0, 1000, sha);
    assert.equal(first.writable, true);
    assert.equal(second.writable, true);
    assert.equal((await store.readHead(projectId))!.currentRevision, 0);
    assert.equal((await store.readHead(projectIdB))!.currentRevision, 0);
});
test("AX-PRJ-024 is idempotent and closed/foreign/aborted sessions reject", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Session Close", 1);
    const project = createNewProjectEnvelope(projectId, sceneId, "Opening"), session = await createProjectSession(project, store, ownerA, 0, 1000, sha);
    closeProjectSession(session);
    closeProjectSession(session);
    assert.equal(session.closed, true);
    assert.throws(() => snapshotProjectSession(session));
    assert.throws(() => closeProjectSession({} as typeof session));
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(createProjectSession(project, store, ownerB, 1000, 1000, sha, controller.signal));
});
test("AX-PRJ-045 stages exact immutable bytes, deduplicates, and rejects hostile ownership", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory, "Session Blob", 1);
    const project = createNewProjectEnvelope(projectId, sceneId, "Blob"), session = await createProjectSession(project, store, ownerA, 0, 1000, sha);
    const bytes = new Uint8Array([1, 2, 3]), digest = hex(await sha(bytes));
    const descriptor = Object.freeze({ sha256: digest, byteLength: bytes.length, mime: "model/gltf-binary" });
    await stageProjectSessionBlob(session, descriptor, bytes);
    bytes.fill(0);
    await stageProjectSessionBlob(session, descriptor, new Uint8Array([1, 2, 3]));
    assert.deepEqual((await store.readBlob(projectId, digest, 3))!.bytes, new Uint8Array([1, 2, 3]));
    await assert
        .rejects(() => stageProjectSessionBlob(session, Object.freeze({ ...descriptor, sha256: "f".repeat(64) }), new Uint8Array([1, 2, 3])), /digest/u);
    const readOnly = await createProjectSession(project, store, ownerB, 1, 1000, sha);
    await assert.rejects(() => stageProjectSessionBlob(readOnly, descriptor, new Uint8Array([1, 2, 3])), /unavailable/u);
    closeProjectSession(session);
    await assert.rejects(() => stageProjectSessionBlob(session, descriptor, new Uint8Array([1, 2, 3])), /closed/u);
    closeProjectSession(readOnly);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-168/169 retain v2 authority across initial and later session checkpoints", async () => {
    const store = await openIndexedDbProjectStore(new FakeIndexedDbFactory() as unknown as IDBFactory,
    "Session V2", 1), zero = createNewProjectEnvelope(projectId, sceneId, "V2"), zeroPlan = await createProjectV1MigrationPlan(zero,
    sha), zeroContext = await createProjectV2PersistenceContext(zero, 0, Object.freeze(zeroPlan.documents.map(document =>
    document.id)), topology(zeroPlan, "high").edges, topology(zeroPlan, "high").settings, sha), zeroSnapshot = await prepareProjectV2PersistenceSnapshot(zero,
        0, zeroContext, sha), session = await createProjectSessionV2(zero, zeroSnapshot, store, ownerA, 0, 1000, sha);
    assert.equal(session.v2Context?.referenceClosure.digest, zeroContext.referenceClosure.digest);
    assert.deepEqual((await store.readGeneration(projectId, 0, 67108864))?.bytes, zeroSnapshot.checkpointBytes);
    const one = revision(zero, 1), onePlan = await createProjectV1MigrationPlan(one,
    sha), oneContext = await createProjectV2PersistenceContext(one, 0, Object.freeze(onePlan.documents.map(document => document
        .id)), topology(onePlan, "high").edges, zeroContext.buildSettings, sha), oneSnapshot
        = await prepareProjectV2PersistenceSnapshot(one, 0, oneContext, sha);
    await assert.rejects(() => checkpointProjectSession(session, one), /legacy Project writer is retired/u);
    await checkpointProjectSessionV2(session, one, oneSnapshot);
    const stored = await store.readGeneration(projectId, 1, 67108864);
    assert.equal((await decodeProjectPackageV2(stored!.bytes, sha)).manifest.projectRevision, 1);
    assert.equal(session.v2Context?.projectRevision, 1);
    assert.equal(snapshotProjectSession(session).revision, 1);
    closeProjectSession(session);
    closeIndexedDbProjectStore(store);
});
