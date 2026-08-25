import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { applyBlenderPull, prepareBlenderPull, reconcileBlenderPull, type BlenderIdentity,
type BlenderPullResult, type BlenderPullTask } from "../experiments/blender-staged-pull-authority-lab.ts";

const hash = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const assetId = "a".repeat(32), oldDigest = "b".repeat(64), auth = "c".repeat(64);
const identity = (kind: "node" | "bone" | "clip", value: string, name: string): BlenderIdentity =>
    Object.freeze({ kind, id: value.repeat(32), assetId, name });
const now = 1_800_000_000_000;
const task = (): BlenderPullTask => Object.freeze({ schema: "AXBLENDTASK1", taskId: "task_123456789012", sessionId: "session_123456789",
    nonce: "nonce_12345678901", assetId, operation: "pull-changes", baseRevision: 7, baseDigest: oldDigest,
    issuedAt: now - 1000, expiresAt: now + 60_000, authTag: auth });
const bytes = new Uint8Array(64).fill(7), identities = Object.freeze([identity("node", "1", "Renamed Hero"),
    identity("bone", "2", "spine"), identity("clip", "3", "Walk")]);
const result = (): BlenderPullResult => Object.freeze({ schema: "AXBLENDRESULT1", taskId: task().taskId,
    sessionId: task().sessionId, assetId, baseRevision: 7, baseDigest: oldDigest, blenderRevision: 8, status: "ok",
    errorCode: null, errorMessage: null, glbDigest: hash(bytes), identities, authTag: auth });
const owner = () => Object.freeze({ assetId, revision: 7, digest: oldDigest,
    identities: Object.freeze([identity("node", "1", "Hero"), identity("clip", "4", "Old Walk")]) });
const deps = Object.freeze({ verifyTask: async () => true, verifyResult: async () => true, sha256: async (value: Uint8Array) => hash(value) });

test("authenticated staged pull owns bytes and preserves stable identity across rename", async () => {
    const input = new Uint8Array(bytes), candidate = await prepareBlenderPull(task(), result(), input, owner(), now, new Set(), deps);
    input.fill(99);
    assert.equal(candidate.glbBytes[0], 7);
    assert.deepEqual(candidate.diff.node.retained, ["1".repeat(32)]);
    assert.deepEqual(candidate.diff.clip.added, ["3".repeat(32)]);
    assert.deepEqual(candidate.diff.clip.removed, ["4".repeat(32)]);
    assert.deepEqual(candidate.diff.bone.added, ["2".repeat(32)]);
});

test("task authentication, expiry, stale owner, result authentication and digest are hard gates", async () => {
    await assert.rejects(prepareBlenderPull(task(), result(), bytes, owner(), now, new Set(),
        Object.freeze({ ...deps, verifyTask: async () => false })), /unauthenticated/u);
    await assert.rejects(prepareBlenderPull(Object.freeze({ ...task(), expiresAt: now - 1 }), result(), bytes, owner(), now,
        new Set(), deps), /expired/u);
    await assert.rejects(prepareBlenderPull(task(), result(), bytes, Object.freeze({ ...owner(), revision: 8 }), now,
        new Set(), deps), /stale/u);
    await assert.rejects(prepareBlenderPull(task(), result(), bytes, owner(), now, new Set(),
        Object.freeze({ ...deps, verifyResult: async () => false })), /unauthenticated/u);
    const wrong = Object.freeze({ ...result(), glbDigest: "d".repeat(64) });
    await assert.rejects(prepareBlenderPull(task(), wrong, bytes, owner(), now, new Set(), deps), /digest-mismatch/u);
});

test("malformed, duplicate and cross-Asset identities cannot stage", async () => {
    const duplicate = Object.freeze({ ...result(), identities: Object.freeze([identities[0]!, identities[0]!]) });
    await assert.rejects(prepareBlenderPull(task(), duplicate, bytes, owner(), now, new Set(), deps), /duplicate/u);
    const crossAsset = Object.freeze({ ...result(), identities: Object.freeze([Object.freeze({ ...identities[0]!, assetId: "e".repeat(32) })]) });
    await assert.rejects(prepareBlenderPull(task(), crossAsset, bytes, owner(), now, new Set(), deps), /identity/u);
    const noNode = Object.freeze({ ...result(), identities: Object.freeze([identities[1]!]) });
    await assert.rejects(prepareBlenderPull(task(), noNode, bytes, owner(), now, new Set(), deps), /node-missing/u);
});

test("authenticated error receipt is actionable but never stages", async () => {
    const error = Object.freeze({ ...result(), status: "error" as const, errorCode: "blender.export.failed",
        errorMessage: "Shape key export failed", glbDigest: null, identities: Object.freeze([]) });
    await assert.rejects(prepareBlenderPull(task(), error, new Uint8Array(), owner(), now, new Set(), deps),
        /blender\.export\.failed:Shape key export failed/u);
});

test("apply is one-use, revision fenced, and recovery accepts only prior or next", async () => {
    const candidate = await prepareBlenderPull(task(), result(), bytes, owner(), now, new Set(), deps), used = new Set<string>();
    const persisted: string[] = [], applied = applyBlenderPull(candidate, owner(), used, journal => persisted.push(journal.candidateId));
    assert.deepEqual(persisted, [candidate.candidateId]);
    assert.equal(reconcileBlenderPull(applied.journal, owner()), "prior");
    assert.equal(reconcileBlenderPull(applied.journal, applied.owner), "next");
    assert.throws(() => applyBlenderPull(candidate, owner(), used, () => undefined), /used/u);
    assert.throws(() => reconcileBlenderPull(applied.journal, Object.freeze({ ...owner(), revision: 99 })), /ambiguous/u);
});

test("prepare remains bounded on a representative 16 MiB and 10,000-identity corpus", async () => {
    const large = Object.freeze(Array.from({ length: 10_000 }, (_, index) => Object.freeze({ kind: "node" as const,
        id: index.toString(16).padStart(32, "0"), assetId, name: `Node ${index}` })));
    const largeBytes = new Uint8Array(16 << 20).fill(7), largeResult = Object.freeze({ ...result(),
        glbDigest: hash(largeBytes), identities: large });
    const samples: number[] = [];
    for (let index = 0; index < 12; index++) {
        const start = performance.now();
        await prepareBlenderPull(task(), largeResult, largeBytes, owner(), now, new Set(), deps);
        if (index >= 2) samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    const p95 = samples[Math.ceil(samples.length * .95) - 1]!;
    assert.ok(p95 < 250, `P95 ${p95.toFixed(3)} ms exceeded 250 ms`);
});

test("journal persistence failure leaves the one-use ledger untouched", async () => {
    const candidate = await prepareBlenderPull(task(), result(), bytes, owner(), now, new Set(), deps), used = new Set<string>();
    assert.throws(() => applyBlenderPull(candidate, owner(), used, () => { throw new Error("disk unavailable"); }), /disk unavailable/u);
    assert.equal(used.has(candidate.taskId), false);
});

test("caller mutation during authentication cannot change the staged GLB snapshot", async () => {
    const mutable = new Uint8Array(bytes), expected = hash(mutable);
    const candidate = await prepareBlenderPull(task(), Object.freeze({ ...result(), glbDigest: expected }), mutable,
        owner(), now, new Set(), Object.freeze({ ...deps, verifyTask: async () => { mutable.fill(99); return true; } }));
    assert.equal(candidate.glbBytes[0], 7);
    assert.equal(candidate.nextDigest, expected);
});

test("forged and reentrant candidates cannot apply", async () => {
    const candidate = await prepareBlenderPull(task(), result(), bytes, owner(), now, new Set(), deps), used = new Set<string>();
    assert.throws(() => applyBlenderPull(Object.freeze({ ...candidate }), owner(), used, () => undefined), /unauthorized/u);
    assert.throws(() => applyBlenderPull(candidate, owner(), used, () => {
        applyBlenderPull(candidate, owner(), used, () => undefined);
    }), /used/u);
    assert.equal(used.size, 0);
});
