import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeProjectValue } from "../src/project/project-canonical.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import type { ProjectCheckpointGeneration, ProjectCheckpointHead } from "../src/project/project-checkpoint-selection.ts";
import { commitPreparedProjectV2Checkpoint, commitProjectCheckpoint, type ProjectPersistenceAdapter } from "../src/project/project-checkpoint-commit.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectV2PersistenceContext, prepareProjectV2PersistenceSnapshot } from "../src/project/project-v2-persistence-snapshot.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", entityId = "017f22e2-79b0-7000-8000-000000000001";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
function state(revision: number) {
    return validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision,
        worlds: [], assets: [], scenes: [{ id: entityId, name: `Scene ${revision}`, kind: "scene", payload: {} }],
        gameplay: [], data: [], extensions: {}, blobs: [] });
}
class MemoryAdapter implements ProjectPersistenceAdapter {
    head: ProjectCheckpointHead | null = null;
    records = new Map<number, ProjectCheckpointGeneration>();
    fail = "";
    cleanupCalls: number[] = [];
    async readHead(): Promise<unknown> {
        if (this.fail === "readHead")
            throw new Error();
        return this.head;
    }
    async stageGeneration(record: ProjectCheckpointGeneration): Promise<void> {
        if (this.fail === "stage")
            throw new Error();
        this.records.set(record.generation, { ...record, bytes: record.bytes.slice() });
    }
    async readGeneration(_id: string, generation: number): Promise<unknown> {
        if (this.fail === "read")
            throw new Error();
        const value = this.records.get(generation)!;
        return { ...value, bytes: value.bytes.slice() };
    }
    async publishHead(expected: ProjectCheckpointHead | null, next: ProjectCheckpointHead): Promise<boolean> {
        if (this.fail === "publishThrow")
            throw new Error();
        if (this.fail === "cas")
            return false;
        if (expected !== this.head && canonicalizeProjectValue(expected, { maximumDepth: 128, maximumNodes: 4000000,
            maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 }) !== canonicalizeProjectValue(this
            .head, { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 }))
            return false;
        this.head = next;
        return true;
    }
    async cleanupGeneration(_id: string, generation: number): Promise<void> {
        this.cleanupCalls.push(generation);
        if (this.fail === "cleanup")
            throw new Error();
        this.records.delete(generation);
    }
}
test("AX-PRJ-012 stages, verifies, publishes, rotates two generations, and cleans the third", async () => {
    const adapter = new MemoryAdapter();
    for (let revision = 0; revision < 3; revision += 1) {
        const receipt = await commitProjectCheckpoint(state(revision), revision, adapter, sha);
        assert.deepEqual([receipt.revision, receipt.generation], [revision, revision]);
        assert.ok(Object.isFrozen(receipt));
    }
    assert.equal(adapter.head!.currentGeneration, 2);
    assert.equal(adapter.head!.previousGeneration, 1);
    assert.deepEqual(adapter.cleanupCalls, [0]);
    assert.deepEqual([...adapter.records.keys()].sort(), [1, 2]);
});
test("AX-PRJ-012 preserves old authoritative head across every pre-publication failure", async () => {
    for (const failure of ["readHead", "stage", "read", "publishThrow", "cas"]) {
        const adapter = new MemoryAdapter();
        await commitProjectCheckpoint(state(0), 0, adapter, sha);
        const old = adapter.head;
        adapter.fail = failure;
        await assert.rejects(commitProjectCheckpoint(state(1), 1, adapter, sha));
        assert.equal(adapter.head, old, failure);
    }
});
test("AX-PRJ-012 rejects readback corruption and cutoff mismatch before publication", async () => {
    const adapter = new MemoryAdapter();
    adapter.readGeneration = async (_id, generation) => {
        const value = adapter.records.get(generation)!;
        const bytes = value.bytes.slice();
        bytes[0] ^= 1;
        return { ...value, bytes };
    };
    await assert.rejects(commitProjectCheckpoint(state(0), 0, adapter, sha));
    assert.equal(adapter.head, null);
    await assert.rejects(commitProjectCheckpoint(state(1), 0, new MemoryAdapter(), sha), /cutoff/);
});
test("AX-PRJ-012 treats cleanup failure as advisory after publication", async () => {
    const adapter = new MemoryAdapter();
    await commitProjectCheckpoint(state(0), 0, adapter, sha);
    await commitProjectCheckpoint(state(1), 1, adapter, sha);
    adapter.fail = "cleanup";
    const receipt = await commitProjectCheckpoint(state(2), 2, adapter, sha);
    assert.equal(receipt.generation, 2);
    assert.equal(adapter.head!.currentGeneration, 2);
});
test("AX-PRJ-012 honors abort before work and does not publish", async () => {
    const controller = new AbortController();
    controller.abort();
    const adapter = new MemoryAdapter();
    await assert.rejects(commitProjectCheckpoint(state(0),
    0, adapter, sha, controller.signal), (error: unknown) => error instanceof DOMException && error.name === "AbortError");
    assert.equal(adapter.head, null);
});
test("AX-PRJ-167 checkpoints the exact prepared v2 bytes and hash", async () => {
    const project = state(0), plan = await createProjectV1MigrationPlan(project,
    sha), context = await createProjectV2PersistenceContext(project, 0, Object.freeze(plan.documents.map(document =>
    document.id)), Object.freeze([]), Object.freeze({ target: "web", entryGameId: null, startSceneId: null, capabilityLock: Object.freeze([]),
        quality: "balanced", offline: true }), sha), snapshot = await prepareProjectV2PersistenceSnapshot(project,
        0, context, sha), adapter = new MemoryAdapter(), receipt = await commitPreparedProjectV2Checkpoint(snapshot, adapter, sha);
    assert.equal(receipt.hash, snapshot.checkpointHash);
    assert.equal(adapter.head?.currentHash, snapshot.checkpointHash);
    assert.deepEqual(adapter.records.get(0)?.bytes, snapshot.checkpointBytes);
    const corrupt = Object.freeze({ ...snapshot, checkpointHash: "0".repeat(64) });
    await assert.rejects(commitPreparedProjectV2Checkpoint(corrupt, new MemoryAdapter(), sha), /hash/u);
});
