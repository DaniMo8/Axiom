import assert from "node:assert/strict";
import test from "node:test";
import { commitProjectCheckpoint } from "../src/project/project-checkpoint-commit.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { acquireProjectWriterFence } from "../src/project/project-writer-fence.ts";
import { bindIndexedDbProjectWriter, closeIndexedDbProjectStore, openIndexedDbProjectStore } from "../src/platform/indexeddb-project-store.ts";
import { FakeIndexedDbFactory as FakeFactory } from "./support/fake-indexeddb.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", entityId = "017f22e2-79b0-7000-8000-000000000001";
const ownerA = "aa".repeat(16), ownerB = "bb".repeat(16);
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const project = (revision: number) => validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision,
    worlds: [], assets: [], scenes: [{ id: entityId, name: `Scene ${revision}`, kind: "scene", payload: {} }],
    gameplay: [], data: [], extensions: {}, blobs: [] });
test("AX-PRJ-015 opens exact schema, exposes diagnostics, and closes idempotently", async () => {
    const factory = new FakeFactory(), store = await openIndexedDbProjectStore(factory as unknown as IDBFactory, "Axiom Test", 1);
    assert.equal(store.closed, false);
    assert.deepEqual([...factory.database!.records.keys()].sort(), ["generations", "heads", "leases"]);
    closeIndexedDbProjectStore(store);
    closeIndexedDbProjectStore(store);
    assert.equal(store.closed, true);
    await assert.rejects(store.readHead(projectId));
    assert.throws(() => closeIndexedDbProjectStore({} as typeof store));
});
test("AX-PRJ-015/016 persist two verified generations through a fence-bound writer", async () => {
    const store = await openIndexedDbProjectStore(new FakeFactory() as unknown as IDBFactory, "Axiom Persist", 1);
    const acquisition = await acquireProjectWriterFence(projectId, null, ownerA, 0, 5000, store.compareAndSwapFence);
    assert.deepEqual(await store.readFence(projectId), acquisition.fence);
    const writer = bindIndexedDbProjectWriter(store, acquisition.fence!);
    for (let revision = 0; revision < 3; revision += 1)
        await commitProjectCheckpoint(project(revision), revision, writer, sha);
    const head = await store.readHead(projectId);
    assert.deepEqual([head!.currentGeneration, head!.previousGeneration], [2, 1]);
    assert.equal((await store.readGeneration(projectId, 2, 67108864))!.revision, 2);
    assert.equal(await store.readGeneration(projectId, 0, 67108864), null);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-016 rejects a stale writer after exact epoch takeover", async () => {
    const store = await openIndexedDbProjectStore(new FakeFactory() as unknown as IDBFactory, "Axiom Fence", 1);
    const first = await acquireProjectWriterFence(projectId, null, ownerA, 0, 1000, store.compareAndSwapFence);
    const stale = bindIndexedDbProjectWriter(store, first.fence!);
    const second = await acquireProjectWriterFence(projectId, first.fence, ownerB, 1000, 1000, store.compareAndSwapFence);
    assert.equal(second.fence!.epoch, 2);
    await assert.rejects(commitProjectCheckpoint(project(0), 0, stale, sha), (error: unknown) => error instanceof Error && error.name === "ProjectFenceError");
    assert.equal(await store.readHead(projectId), null);
    closeIndexedDbProjectStore(store);
});
test("AX-PRJ-015 falls back from unsupported strict durability and retains correct commits", async () => {
    const store = await openIndexedDbProjectStore(new FakeFactory(true) as unknown as IDBFactory, "Axiom Default Durability", 1);
    const fence = (await acquireProjectWriterFence(projectId, null, ownerA, 0, 1000, store.compareAndSwapFence)).fence!;
    await commitProjectCheckpoint(project(0), 0, bindIndexedDbProjectWriter(store, fence), sha);
    assert.equal(store.strictDurability, false);
    assert.equal((await store.readHead(projectId))!.currentRevision, 0);
});
test("AX-PRJ-015 rejects invalid input and pre-abort without opening storage", async () => {
    const controller = new AbortController();
    controller.abort();
    const factory = new FakeFactory();
    await assert.rejects(openIndexedDbProjectStore(factory as unknown as IDBFactory, "Axiom Abort", 1, controller.signal));
    assert.equal(factory.database, null);
    await assert.rejects(openIndexedDbProjectStore(factory as unknown as IDBFactory, "", 1));
});
test("AX-PRJ-015 propagates quota/private-mode open denial without an owner", async () => {
    const denied = { open() { throw new DOMException("quota denied", "QuotaExceededError"); } };
    await assert.rejects(openIndexedDbProjectStore(denied as unknown as IDBFactory,
    "Axiom Denied", 1), (error: unknown) => error instanceof DOMException && error.name === "QuotaExceededError");
});
test("AX-PRJ-015 closes immediately on versionchange and invalidates writers", async () => {
    const factory = new FakeFactory(), store = await openIndexedDbProjectStore(factory as unknown as IDBFactory, "Axiom Upgrade", 1);
    factory.database!.dispatchEvent(new Event("versionchange"));
    assert.equal(store.closed, true);
    await assert.rejects(store.readHead(projectId));
});
