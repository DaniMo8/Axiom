import assert from "node:assert/strict";
import test from "node:test";
import { createBlenderCandidateReview, publishBlenderCandidate,
    rejectBlenderCandidate } from "../src/assets/blender-candidate-review.ts";
const assetId = "1".repeat(32), bytes = new Uint8Array([1, 2, 3]), candidate = Object.freeze({ taskId: "candidate-task-01",
    assetId, expectedGeneration: 4, operation: "animate" as const, files: Object.freeze([Object.freeze({ name: "candidate.glb",
        bytes, digest: "a".repeat(64) })]), problems: Object.freeze([]), publishable: true });
const review = () => createBlenderCandidateReview(candidate, Object.freeze({ assets: Object.freeze([assetId]), prefabs: Object.freeze([]),
    scenes: Object.freeze(["scene.1"]), games: Object.freeze(["game.1"]), data: Object.freeze([]), playReady: true,
    buildReady: true, standaloneReachable: true }), Object.freeze({ triangles: 10, textureBytes: 0, joints: 1,
    animationKeys: 2, outputBytes: 3, renderMilliseconds: 20 }), Object.freeze(["preview://before", "preview://after"]));
test("candidate review publishes only through the Asset transaction and never places in Scene", () => {
    let committed = false; const receipt = publishBlenderCandidate(review(), Object.freeze({ prepare: (id: string, generation: number) => ({ id, generation }),
        commit: (prepared: { id: string; generation: number }) => { committed = true; return Object.freeze({ assetId: prepared.id,
            generation: prepared.generation + 1, receiptId: "receipt.1" }); },
        abort: () => { throw new Error("successful publication must not abort"); } }));
    assert.equal(committed, true); assert.equal(receipt.generation, 5); assert.equal("sceneId" in receipt, false);
});
test("publication failure aborts exact preparation and rejection does not call an adapter", () => {
    const prepared = {}, aborted: unknown[] = [];
    assert.throws(() => publishBlenderCandidate(review(), Object.freeze({ prepare: () => prepared,
        commit: () => { throw new Error("publication failed"); }, abort: (value: object) => aborted.push(value) })), /publication failed/u);
    assert.deepEqual(aborted, [prepared]); assert.equal(rejectBlenderCandidate(review(), "Needs articulated hands.").decision, "rejected");
});
