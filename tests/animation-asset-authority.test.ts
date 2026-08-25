import assert from "node:assert/strict";
import test from "node:test";
import { compileAnimationAsset,
decodeAnimationAssetArtifact, encodeAnimationAssetArtifact, sampleAnimationAssetTrack } from "../src/animation/animation-asset-authority.ts";
test("AX-ANI-039-042 compile, sample and round-trip an Animation Asset", () => {
    const id = "1".repeat(32), asset = compileAnimationAsset(Object.freeze({
        clips: Object.freeze([Object.freeze({ id, name: "Run", duration: 2, trimStart: 0, trimEnd: 2, loop: true, additive: false,
                referenceClipId: null, blendSeconds: .2, rootMotionAxes: 5, mask: Object.freeze({ hips: 1 }), events: Object.freeze([Object.freeze({ time: 1,
                        name: "Footstep" })]), tracks: Object.freeze([Object.freeze({ binding: "hips.position.x", keys: Object.freeze([Object.freeze({ time: 0,
                                value: 0, curve: "linear" as const }), Object.freeze({ time: 2, value: 4, curve: "linear" as const })]) })]) })]),
        retargetProfileId: null, stateGraphId: null
    }));
    assert.equal(sampleAnimationAssetTrack(asset, id, "hips.position.x", 1), 2);
    assert.equal(decodeAnimationAssetArtifact(encodeAnimationAssetArtifact(asset)).clips[0]!.events[0]!.name, "Footstep");
});
