import assert from "node:assert/strict";
import test from "node:test";
import type { RigAnimationOverrideSnapshot } from "../src/assets/rig-animation-override.ts";
import { encodeRigAnimationOverrideArtifact, verifyRigAnimationOverrideArtifact } from "../src/assets/rig-animation-artifact.ts";
const sha = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
const snapshot = (): RigAnimationOverrideSnapshot => Object.freeze({ baseAssetId: "1".repeat(32), topologyHash: "2".repeat(64),
    restHash: "3".repeat(64), generation: 7, joints: Object.freeze([Object.freeze({ joint: 0, name: "Hips Ω",
            translation: Object.freeze([.125, 0, 0]), rotation: Object.freeze([0, 0, 0, 1]), scale: Object.freeze([1, 1, 1]) })]),
    clips: Object.freeze([Object.freeze({ clip: 0, startSeconds: .25, endSeconds: 1, loop: true, rootMotionAxes: 5 })]),
    masks: Object.freeze([Object.freeze({ clip: 0, joint: 0, weight: .5 })]),
    events: Object.freeze([Object.freeze({ eventId: "4".repeat(32), clip: 0, timeSeconds: .5, name: "Footstep" })]) });
test("M22 artifact lab is deterministic, immutable, and round-trips Unicode", async () => {
    const source = snapshot(), first = await encodeRigAnimationOverrideArtifact(source, sha), second = await encodeRigAnimationOverrideArtifact(source, sha);
    assert.deepEqual(first, second);
    assert.match(first.fileName, /\.axiom-animation\.json$/u);
    const verified = await verifyRigAnimationOverrideArtifact(first.bytes, sha);
    assert.deepEqual(verified.snapshot, source);
    assert.equal(verified.digest, first.digest);
    assert.ok(Object.isFrozen(verified.snapshot));
    first.bytes[0] = 0;
    const third = await encodeRigAnimationOverrideArtifact(source, sha);
    assert.notEqual(third.bytes[0], 0);
});
test("M22 artifact lab rejects tamper, order, malformed adapters, and noncanonical bytes", async () => {
    const encoded = await encodeRigAnimationOverrideArtifact(snapshot(), sha), tampered = encoded.bytes.slice();
    tampered[tampered.length - 10] ^= 1;
    await assert.rejects(verifyRigAnimationOverrideArtifact(tampered, sha));
    const unordered = { ...snapshot(), joints: Object.freeze([snapshot().joints[0]!, { ...snapshot().joints[0]!, joint: 0 }]) };
    await assert.rejects(encodeRigAnimationOverrideArtifact(unordered, sha));
    await assert.rejects(encodeRigAnimationOverrideArtifact(snapshot(), async () => new Uint8Array(31)));
    const spaced = new TextEncoder().encode(new TextDecoder().decode(encoded.bytes).replace("{", "{ "));
    await assert.rejects(verifyRigAnimationOverrideArtifact(spaced, sha));
});
test("M22 artifact lab isolates a mutating digest adapter and rejects Unicode/range corruption", async () => {
    const mutatingSha = async (bytes: Uint8Array): Promise<Uint8Array> => { const result = await sha(bytes); bytes.fill(255); return result; };
    const encoded = await encodeRigAnimationOverrideArtifact(snapshot(), mutatingSha);
    assert.deepEqual((await verifyRigAnimationOverrideArtifact(encoded.bytes, mutatingSha)).snapshot, snapshot());
    await assert.rejects(encodeRigAnimationOverrideArtifact({ ...snapshot(), joints: Object.freeze([
            Object.freeze({ ...snapshot().joints[0]!, name: "e\u0301" })
        ]) }, sha));
    await assert.rejects(encodeRigAnimationOverrideArtifact({ ...snapshot(), masks: Object.freeze([
            Object.freeze({ clip: 0, joint: 0, weight: 1.1 })
        ]) }, sha));
});
test("M22 artifact lab accepts the 1024-joint boundary deterministically", async () => {
    const joints = Object.freeze(Array.from({ length: 1024 }, (_, joint) => Object.freeze({ joint, name: "",
        translation: Object.freeze([0, 0, 0]), rotation: Object.freeze([0, 0, 0, 1]), scale: Object.freeze([1, 1, 1]) })));
    const maximum = Object.freeze({ ...snapshot(), joints }) as RigAnimationOverrideSnapshot;
    const encoded = await encodeRigAnimationOverrideArtifact(maximum, sha);
    assert.equal((await verifyRigAnimationOverrideArtifact(encoded.bytes, sha)).snapshot.joints.length, 1024);
});
