import assert from "node:assert/strict";
import test from "node:test";
import { appendProjectCommand, createProjectJournal, snapshotProjectJournal, type ProjectCommandRecord } from "../src/project/project-journal.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f";
const entityA = "017f22e2-79b0-7000-8000-000000000001";
const entityB = "017f22e2-79b0-7000-8000-000000000002";
const hashA = "aa".repeat(32), hashB = "bb".repeat(32), hashC = "cc".repeat(32);
function command(overrides: Partial<ProjectCommandRecord> = {}): ProjectCommandRecord {
    return { id: "017f22e2-79b0-7000-8000-000000000010", baseRevision: 4, resultRevision: 5,
        previousHash: hashA, resultHash: hashB, payload: { op: "rename", value: "Hero" }, inverse: { value: "Old" },
        checkpointBarrier: false, readIds: [entityA], writeIds: [entityB], ...overrides };
}
test("AX-PRJ-008/009/014 own, publish, and snapshot commands without aliases", () => {
    const journal = createProjectJournal(projectId, 4, hashA, 4, 8192), source = command();
    assert.ok(Object.isFrozen(journal));
    assert.equal(appendProjectCommand(journal, source), 1);
    (source.payload as Record<string, string>)["value"] = "Mutated";
    const first = snapshotProjectJournal(journal, 0, 1), second = snapshotProjectJournal(journal, 0, 1);
    assert.equal((first[0]!.payload as Record<string, string>)["value"], "Hero");
    assert.notEqual(first[0], second[0]);
    assert.notEqual(first[0]!.payload, second[0]!.payload);
    assert.ok(Object.isFrozen(first) && Object.isFrozen(first[0]) && Object.isFrozen(first[0]!.payload));
    assert.equal(journal.count, 1);
    assert.equal(journal.currentRevision, 5);
    assert.equal(journal.currentHash, hashB);
    assert.ok(journal.retainedBytes > 0);
});
test("AX-PRJ-009 advances an exact revision/hash chain and returns live facade counters", () => {
    const journal = createProjectJournal(projectId, 4, hashA, 2, 8192);
    appendProjectCommand(journal, command());
    appendProjectCommand(journal, command({ id: "017f22e2-79b0-7000-8000-000000000011", baseRevision: 5,
        resultRevision: 6, previousHash: hashB, resultHash: hashC }));
    assert.deepEqual([journal.count, journal.currentRevision, journal.currentHash], [2, 6, hashC]);
    assert.deepEqual(snapshotProjectJournal(journal, 1, 65536).map(value => value.id), ["017f22e2-79b0-7000-8000-000000000011"]);
    assert.deepEqual(snapshotProjectJournal(journal, 2, 0), []);
});
test("AX-PRJ-008 rejects malformed creation inputs", () => {
    const candidates: unknown[][] = [["bad", 4, hashA, 1, 1024], [projectId, -1, hashA, 1, 1024],
        [projectId, 4, "bad", 1, 1024], [projectId, 4, hashA, 0, 1024], [projectId, 4, hashA, 65537, 1024],
        [projectId, 4, hashA, 1, 1023], [projectId, 4, hashA, 1, 67108865]];
    for (const args of candidates)
        assert.throws(() => createProjectJournal(...args as [
            string,
            number,
            string,
            number,
            number
        ]));
});
test("AX-PRJ-009 rejects divergence, duplicates, capacity, bytes, and malformed sets atomically", () => {
    const mutations: Array<Partial<ProjectCommandRecord>> = [
        { baseRevision: 3 }, { resultRevision: 6 }, { previousHash: hashC },
        { readIds: [entityB, entityA] }, { readIds: [entityA, entityA] }, { writeIds: ["bad"] },
        { checkpointBarrier: true }, { inverse: null },
    ];
    for (const change of mutations) {
        const journal = createProjectJournal(projectId, 4, hashA, 1, 4096);
        assert.throws(() => appendProjectCommand(journal, command(change)));
        assert.deepEqual([journal.count, journal.currentRevision, journal.currentHash, journal.retainedBytes], [0, 4, hashA, 0]);
    }
    const journal = createProjectJournal(projectId, 4, hashA, 1, 4096), entry = command();
    appendProjectCommand(journal, entry);
    assert.throws(() => appendProjectCommand(journal, entry));
    const small = createProjectJournal(projectId, 4, hashA, 2, 1024);
    assert.throws(() => appendProjectCommand(small, command({ payload: { text: "x".repeat(2000) } })), /byte/);
    assert.equal(small.count, 0);
});
test("AX-PRJ-009 rejects accessor, unknown-key, unsupported payload, and decorated-array attacks without invocation", () => {
    let calls = 0;
    const accessor = command() as unknown as Record<string, unknown>;
    Object.defineProperty(accessor, "payload", { enumerable: true, get() { calls += 1; return {}; } });
    const journal = createProjectJournal(projectId, 4, hashA, 2, 8192);
    assert.throws(() => appendProjectCommand(journal, accessor as unknown as ProjectCommandRecord));
    assert.equal(calls, 0);
    assert.equal(journal.count, 0);
    assert.throws(() => appendProjectCommand(journal, { ...command(), extra: true } as unknown as ProjectCommandRecord));
    assert.throws(() => appendProjectCommand(journal, command({ payload: undefined })));
    const decorated = [entityA] as string[];
    Object.defineProperty(decorated, "extra", { value: true, enumerable: true });
    assert.throws(() => appendProjectCommand(journal, command({ readIds: decorated })));
    assert.equal(journal.count, 0);
});
test("AX-PRJ-014 rejects foreign journals and invalid ranges", () => {
    const journal = createProjectJournal(projectId, 4, hashA, 1, 4096);
    assert.throws(() => snapshotProjectJournal({ ...journal }, 0, 1));
    assert.throws(() => snapshotProjectJournal(journal, -1, 1));
    assert.throws(() => snapshotProjectJournal(journal, 1, 1));
    assert.throws(() => snapshotProjectJournal(journal, 0, 65537));
});
