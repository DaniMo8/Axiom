import assert from "node:assert/strict";
import test from "node:test";
import { acquireProjectWriterFence, type ProjectWriterFence } from "../src/project/project-writer-fence.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", ownerA = "aa".repeat(16), ownerB = "bb".repeat(16);
test("AX-PRJ-013 acquires epoch one and renews the same owner without epoch churn", async () => {
    let stored: ProjectWriterFence | null = null;
    const cas = async (_id: string, expected: ProjectWriterFence | null, next: ProjectWriterFence): Promise<boolean> => {
        assert.deepEqual(expected, stored);
        if (expected !== null)
            assert.notEqual(expected, stored);
        stored = next;
        return true;
    };
    const first = await acquireProjectWriterFence(projectId, null, ownerA, 1000, 5000, cas);
    assert.equal(first.writable, true);
    assert.equal(first.fence!.epoch, 1);
    assert.equal(first.fence!.expiresAt, 6000);
    const renewed = await acquireProjectWriterFence(projectId, stored, ownerA, 2000, 5000, cas);
    assert.equal(renewed.fence!.epoch, 1);
    assert.equal(renewed.fence!.expiresAt, 7000);
    assert.ok(Object.isFrozen(renewed) && Object.isFrozen(renewed.fence));
});
test("AX-PRJ-013 denies a live foreign owner without CAS", async () => {
    const lease = { projectId, ownerToken: ownerA, epoch: 3, expiresAt: 9000 };
    let calls = 0;
    const result = await acquireProjectWriterFence(projectId, lease, ownerB, 8000, 1000, async () => { calls += 1; return true; });
    assert.deepEqual(result, { writable: false, fence: null });
    assert.equal(calls, 0);
});
test("AX-PRJ-013 defeats two-tab stale revival by monotonically fencing takeovers", async () => {
    let lease: ProjectWriterFence | null = null;
    const cas = async (_id: string, expected: ProjectWriterFence | null, next: ProjectWriterFence): Promise<boolean> => {
        if ((expected?.epoch ?? 0) !== (lease?.epoch ?? 0))
            return false;
        lease = next;
        return true;
    };
    const a1 = await acquireProjectWriterFence(projectId, lease, ownerA, 0, 1000, cas);
    assert.equal(a1.fence!.epoch, 1);
    const b2 = await acquireProjectWriterFence(projectId, lease, ownerB, 1000, 1000, cas);
    assert.equal(b2.fence!.epoch, 2);
    const staleA = await acquireProjectWriterFence(projectId, lease, ownerA, 1500, 1000, cas);
    assert.equal(staleA.writable, false);
    const a3 = await acquireProjectWriterFence(projectId, lease, ownerA, 2000, 1000, cas);
    assert.equal(a3.fence!.epoch, 3);
    assert.notEqual(a1.fence!.epoch, a3.fence!.epoch);
});
test("AX-PRJ-013 returns denial on CAS race and rejects malformed/accessor leases without callback", async () => {
    const race = await acquireProjectWriterFence(projectId, null, ownerA, 0, 1000, async () => false);
    assert.equal(race.writable, false);
    let getterCalls = 0, casCalls = 0;
    const hostile: Record<string, unknown> = { projectId, ownerToken: ownerA, epoch: 1, expiresAt: 0 };
    Object.defineProperty(hostile, "epoch", { enumerable: true, get() { getterCalls += 1; return 1; } });
    await assert.rejects(acquireProjectWriterFence(projectId, hostile, ownerB, 1, 1000, async () => { casCalls += 1; return true; }));
    assert.deepEqual([getterCalls, casCalls], [0, 0]);
});
test("AX-PRJ-013 rejects bounds, epoch overflow, non-boolean CAS, and frozen-argument mutation", async () => {
    await assert.rejects(acquireProjectWriterFence(projectId, null, ownerA, 0, 999, async () => true));
    const exhausted = { projectId, ownerToken: ownerA, epoch: Number.MAX_SAFE_INTEGER, expiresAt: 0 };
    await assert.rejects(acquireProjectWriterFence(projectId, exhausted, ownerB, 1, 1000, async () => true));
    await assert.rejects(acquireProjectWriterFence(projectId, null, ownerA, 0, 1000, async () => "yes" as unknown as boolean));
    await assert.rejects(acquireProjectWriterFence(projectId, null, ownerA, 0, 1000, async (_id, _prior, next) => {
        (next as {
            epoch: number;
        }).epoch = 9;
        return true;
    }));
});
