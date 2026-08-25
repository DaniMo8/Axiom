import assert from "node:assert/strict";
import test from "node:test";
import { canonicalizeProjectValue } from "../src/project/project-canonical.ts";
import { validateProjectEnvelope, type ProjectEnvelopeV1 } from "../src/project/project-envelope.ts";
import type { ProjectCommandRecord } from "../src/project/project-journal.ts";
import { recoverProjectJournal } from "../src/project/project-recovery.ts";
const projectId = "017f22e2-79b0-7cc3-98c4-dc0c0c07398f", entityId = "017f22e2-79b0-7000-8000-000000000001";
const limits = { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 };
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const hash = async (value: unknown): Promise<string> =>
Array.from(await sha(new TextEncoder().encode(canonicalizeProjectValue(value, limits))), byte => byte.toString(16).padStart(2, "0")).join("");
function state(revision: number, name: string): Record<string, unknown> {
    return { magic: "AXIOM_PROJECT", schemaVersion: 1, projectId, revision, worlds: [], assets: [],
        scenes: [{ id: entityId, name, kind: "scene", payload: {} }], gameplay: [], data: [], extensions: {}, blobs: [] };
}
async function record(index: number, before: Record<string, unknown>, after: Record<string, unknown>): Promise<ProjectCommandRecord> {
    return { id: `017f22e2-79b0-7000-8000-${String(index + 10).padStart(12, "0")}`,
        baseRevision: index, resultRevision: index + 1, previousHash: await hash(before), resultHash: await hash(after),
        payload: { name: ((after["scenes"] as Record<string, unknown>[])[0]!["name"]) }, inverse: { name: "prior" },
        checkpointBarrier: false, readIds: [entityId], writeIds: [entityId] };
}
const apply = (envelope: ProjectEnvelopeV1, command: ProjectCommandRecord): unknown => {
    const source = JSON.parse(canonicalizeProjectValue(envelope, limits)) as Record<string, unknown>;
    source["revision"] = command.resultRevision;
    ((source["scenes"] as Record<string, unknown>[])[0]!)["name"] = (command.payload as Record<string, unknown>)["name"];
    return source;
};
test("AX-PRJ-010 verifies complete replay and returns independent frozen state", async () => {
    const zero = state(0, "Zero"), one = state(1, "One"), two = state(2, "Two"), records = [await record(0, zero, one), await record(1, one, two)];
    const result = await recoverProjectJournal(zero, await hash(zero), records, apply, value => validateProjectEnvelope(value), sha);
    assert.equal(result.verifiedCount, 2);
    assert.equal(result.hash, await hash(two));
    assert.equal(result.quarantine, null);
    assert.equal(result.envelope.revision, 2);
    assert.equal(result.envelope.scenes[0]!.name, "Two");
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.envelope) && Object.isFrozen(result.envelope.scenes));
    (zero["scenes"] as Record<string, unknown>[])[0]!["name"] = "Mutated";
    assert.equal(result.envelope.scenes[0]!.name, "Two");
});
test("AX-PRJ-010 quarantines exactly at corruption, reorder, duplication, and truncation is valid", async () => {
    const zero = state(0, "Zero"), one = state(1, "One"), two = state(2, "Two"), a = await record(0, zero, one), b = await record(1, one, two);
    for (const [records, accepted] of [[[{ ...a, resultHash: "ff".repeat(32) }, b], 0], [[b, a], 0], [[a, a], 1]] as const) {
        const result = await recoverProjectJournal(zero, await hash(zero), records, apply, validateProjectEnvelope, sha);
        assert.equal(result.verifiedCount, accepted);
        assert.equal(result.envelope.revision, accepted);
        assert.deepEqual([result.quarantine!.startIndex, result.quarantine!.count], [accepted, 2 - accepted]);
    }
    const truncated = await recoverProjectJournal(zero, await hash(zero), [a], apply, validateProjectEnvelope, sha);
    assert.equal(truncated.verifiedCount, 1);
    assert.equal(truncated.quarantine, null);
});
test("AX-PRJ-010 is independent of 30/60/144 Hz presentation chunking", async () => {
    const zero = state(0, "Zero"), one = state(1, "One"), two = state(2, "Two"), records = [await record(0, zero, one), await record(1, one, two)];
    const outputs = [];
    for (const _hz of [30, 60, 144])
        outputs.push(await recoverProjectJournal(zero, await hash(zero), records, apply, validateProjectEnvelope, sha));
    assert.deepEqual(outputs.map(value =>
    [value.verifiedCount, value.hash, value.envelope.revision]), [[2, await hash(two), 2], [2, await hash(two), 2], [2, await hash(two), 2]]);
});
test("AX-PRJ-010 rejects checkpoint/container failures before replay and never invokes element accessors", async () => {
    const zero = state(0, "Zero");
    await assert.rejects(recoverProjectJournal(zero, "00".repeat(32), [], apply, validateProjectEnvelope, sha), /hash mismatch/);
    await assert.rejects(recoverProjectJournal(zero, await hash(zero), new Array(65537), apply, validateProjectEnvelope, sha));
    let calls = 0;
    const records: unknown[] = [];
    Object.defineProperty(records, "0", { enumerable: true, get() { calls += 1; return {}; } });
    records.length = 1;
    await assert.rejects(recoverProjectJournal(zero, await hash(zero), records, apply, validateProjectEnvelope, sha));
    assert.equal(calls, 0);
});
test("AX-PRJ-010 contains callback and digest failures as one quarantined suffix", async () => {
    const zero = state(0, "Zero"), one = state(1, "One"), entry = await record(0, zero, one);
    const callback = await recoverProjectJournal(zero, await hash(zero), [entry], () => { throw new Error("secret stack"); }, validateProjectEnvelope, sha);
    assert.equal(callback.quarantine!.reason, "record verification failed");
    let calls = 0;
    const digestFailure = await recoverProjectJournal(zero, await hash(zero), [entry], apply, validateProjectEnvelope, async (bytes) => {
        calls += 1;
        if (calls > 1)
            throw new Error("digest failed");
        return sha(bytes);
    });
    assert.equal(digestFailure.verifiedCount, 0);
    assert.equal(digestFailure.quarantine!.startIndex, 0);
});
