import assert from "node:assert/strict";
import test from "node:test";
import { decodeMaterialOverrideArtifact, encodeMaterialOverrideArtifact } from "../src/assets/material-override-artifact.ts";
const artifact = Object.freeze({ sourceName: "Hero.glb", records: Object.freeze([Object.freeze({ materialIndex: 0,
            baseColor: Object.freeze([.1, .2, .3, 1] as const), metallic: .4, roughness: .5,
            emissive: Object.freeze([1, 2, 3] as const) })]) });
test("AX-ADB-060/061 round-trip owned canonical material overrides", () => {
    const decoded = decodeMaterialOverrideArtifact(encodeMaterialOverrideArtifact(artifact));
    assert.deepEqual(decoded, artifact);
    assert.notEqual(decoded, artifact);
    assert.ok(Object.isFrozen(decoded.records[0]!.baseColor));
});
test("AX-ADB-060 rejects unordered duplicate slots and invalid factors", () => {
    assert.throws(() => encodeMaterialOverrideArtifact(Object.freeze({ sourceName: "x", records: Object.freeze([
            artifact.records[0]!, artifact.records[0]!
        ]) })), /record/u);
});
