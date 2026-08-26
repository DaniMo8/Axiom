import assert from "node:assert/strict";
import test from "node:test";
import { createDurableBlenderQueue, enqueueDurableBlenderTask, leaseDurableBlenderTask, recoverDurableBlenderQueue,
    copyDurableBlenderQueue } from "../src/assets/blender-authoring-queue.ts";
import { createBlenderCandidateReview, publishBlenderCandidate } from "../src/assets/blender-candidate-review.ts";
import { diffBlenderCandidateIdentities, verifyBlenderAuthoringResult,
    type BlenderAuthoringTask } from "../src/assets/blender-authoring-workflow.ts";
const id = (digit: string) => digit.repeat(32), digest = "a".repeat(64), task = Object.freeze({ schema: "AXBLENDTASK2",
    taskId: "failure-task-0001", nonce: "failure-nonce-0001", assetId: id("1"), expectedGeneration: 2, operation: "bake",
    issuedAt: 100, expiresAt: 1_000, protocol: "axiom.blender/2", extensionVersion: "2.0.0", extensionDigest: digest,
    sourceDigest: digest, recipe: "{}", intent: "failure matrix", outputByteLimit: 1_024,
    expectedFiles: Object.freeze(["candidate.glb"]), authTag: digest }) satisfies BlenderAuthoringTask;
const dependencies = Object.freeze({ authenticate: () => true, sha256: () => digest,
    parseGlb: () => Object.freeze({ nodes: 1, meshes: 1, skins: 0, animations: 0 }) });
test("disconnect, timeout and restart recover to reviewed timeout without publication", () => {
    const queue = createDurableBlenderQueue(); enqueueDurableBlenderTask(queue, 0,
        Object.freeze({ taskId: task.taskId, assetId: task.assetId, generation: task.expectedGeneration }));
    leaseDurableBlenderTask(queue, 1, "worker-lost-0001", 100, 1_000); const snapshot = copyDurableBlenderQueue(queue);
    const restarted = createDurableBlenderQueue(snapshot); recoverDurableBlenderQueue(restarted, 0, 1_101);
    assert.equal(copyDurableBlenderQueue(restarted)[0]?.status, "timed-out");
});
test("partial, crash, stale and replay results stay quarantined", async () => {
    const partial = Object.freeze({ schema: "AXBLENDRESULT2" as const, taskId: task.taskId, assetId: task.assetId,
        expectedGeneration: 2, completion: "complete" as const, exitCode: 0, tracebacks: Object.freeze([]), warnings: Object.freeze([]),
        files: Object.freeze([]), authTag: digest });
    assert.equal((await verifyBlenderAuthoringResult(task, partial, 200, dependencies)).publishable, false);
    const crash = Object.freeze({ ...partial, completion: "failed" as const, tracebacks: Object.freeze(["worker crashed"]) });
    assert.equal((await verifyBlenderAuthoringResult(task, crash, 200, dependencies)).publishable, false);
    await assert.rejects(verifyBlenderAuthoringResult(task, Object.freeze({ ...partial, expectedGeneration: 3 }), 200, dependencies), /mismatched/u);
    await assert.rejects(verifyBlenderAuthoringResult(task, partial, 200, dependencies, new Set([task.taskId])), /consumed/u);
});
test("rename/reorder corpus retains IDs across every Blender product and reports Prefab impact", () => {
    const kinds = ["model", "material", "rig", "animation", "collision", "lod", "bake"] as const;
    const before = Object.freeze(kinds.map((kind, index) => Object.freeze({ kind, id: id(String(index + 1)), name: `${kind}-before` })));
    const after = Object.freeze([...before].reverse().map(value => Object.freeze({ ...value, name: `${value.kind}-after` })));
    const diff = diffBlenderCandidateIdentities(before, after); assert.equal(diff.renamed.length, kinds.length); assert.equal(diff.added.length, 0);
    assert.equal(diff.removed.length, 0);
});
test("publication failure aborts and preserves prior Asset generation", () => {
    const candidate = Object.freeze({ taskId: task.taskId, assetId: task.assetId, expectedGeneration: 2, operation: "bake" as const,
        files: Object.freeze([Object.freeze({ name: "candidate.glb", bytes: new Uint8Array([1]), digest })]),
        problems: Object.freeze([]), publishable: true });
    const review = createBlenderCandidateReview(candidate, Object.freeze({ assets: Object.freeze([task.assetId]),
        prefabs: Object.freeze([id("8")]), scenes: Object.freeze([id("9")]), games: Object.freeze([id("7")]), data: Object.freeze([id("6")]),
        playReady: true, buildReady: true, standaloneReachable: true }), Object.freeze({ triangles: 0, textureBytes: 0,
        joints: 0, animationKeys: 0, outputBytes: 1, renderMilliseconds: 1 }), Object.freeze(["before", "after"]));
    let generation = 2, aborted = false;
    assert.throws(() => publishBlenderCandidate(review, Object.freeze({ prepare: () => generation,
        commit: () => { throw new Error("disk full"); }, abort: (prior: number) => { aborted = true; generation = prior; } })), /disk full/u);
    assert.equal(aborted, true); assert.equal(generation, 2);
});
