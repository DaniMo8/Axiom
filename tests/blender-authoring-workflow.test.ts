import assert from "node:assert/strict";
import test from "node:test";
import { bindBlenderClipChannels, createBlenderAuthoringTask, createBlenderClipContract, createPortableVfxRecipe,
    createReviewedHumanoidRigTemplate,
    diffBlenderCandidateIdentities,
    negotiateBlenderAuthoringBridge,
    preflightBlenderAuthoring, verifyBlenderAuthoringResult } from "../src/assets/blender-authoring-workflow.ts";

const digest = "a".repeat(64), assetId = "1".repeat(32);
const task = () => createBlenderAuthoringTask(Object.freeze({ taskId: "ryu-intro-task", nonce: "single-use-nonce",
    assetId, expectedGeneration: 3, operation: "animate", issuedAt: 100, expiresAt: 200,
    protocol: "axiom.blender/2" as const, extensionVersion: "2.0.0" as const, extensionDigest: digest, sourceDigest: digest,
    recipe: "{}", intent: "Author reviewed intro", outputByteLimit: 1024,
    expectedFiles: Object.freeze(["candidate.glb"]), authTag: digest }));

test("AX-AST-167 blocks animation before an unrigged source reaches Blender", () => {
    const result = preflightBlenderAuthoring("animate", Object.freeze({ nodes: 1, meshes: 1, skins: 0, animations: 0 }));
    assert.equal(result.allowed, false); assert.equal(result.problems[0]?.code, "source.rig-missing");
});
test("AX-AST-185 distinguishes articulated and presentation-only rig contracts", () => {
    assert.equal(createReviewedHumanoidRigTemplate("presentation-root").presentationOnly, true);
    assert.equal(createReviewedHumanoidRigTemplate("articulated-humanoid").bones.some(value => value.role === "hand.L"), true);
});
test("AX-AST-172/173 negotiate the exact Extension and preserve rename identity", () => {
    const lane = negotiateBlenderAuthoringBridge(Object.freeze({ protocol: "axiom.blender/2", extensionVersion: "2.0.0",
        extensionDigest: digest, supportedOperations: Object.freeze(["rig", "animate"] as const), maximumOutputBytes: 1024 }));
    assert.equal(lane.accepted, true);
    const before = Object.freeze([Object.freeze({ kind: "rig" as const, id: assetId, name: "Ryu Rig" })]);
    const after = Object.freeze([Object.freeze({ kind: "rig" as const, id: assetId, name: "Presentation Rig" })]);
    assert.equal(diffBlenderCandidateIdentities(before, after).renamed.length, 1);
});

test("AX-AST-169 rejects a traceback even when Blender exits zero", async () => {
    const result = Object.freeze({ schema: "AXBLENDRESULT2" as const, taskId: "ryu-intro-task", assetId,
        expectedGeneration: 3, completion: "complete" as const, exitCode: 0, tracebacks: Object.freeze(["Traceback"]),
        warnings: Object.freeze([]), files: Object.freeze([{ name: "candidate.glb", bytes: new Uint8Array([1]), digest }]), authTag: digest });
    const candidate = await verifyBlenderAuthoringResult(task(), result, 150,
        { authenticate: () => true, sha256: () => digest, parseGlb: () => Object.freeze({ nodes: 1, meshes: 1, skins: 0, animations: 0 }) });
    assert.equal(candidate.publishable, false); assert.equal(candidate.problems[0]?.code, "worker.traceback");
});

test("AX-AST-170/171 create portable VFX and explicit clip metadata", () => {
    assert.equal(createPortableVfxRecipe("lightning").runtimeLight, false);
    const clip = createBlenderClipContract(Object.freeze({ id: "2".repeat(32), name: "Intro", start: 1, end: 96,
        fps: 24, role: "intro", loop: false, rootMotion: false,
        events: Object.freeze([Object.freeze({ frame: 58, name: "projectile.release" })]) }));
    assert.equal(clip.events[0]?.frame, 58);
    const binding = bindBlenderClipChannels(clip, Object.freeze([Object.freeze({ action: "Intro", targetId: assetId,
        path: "rotation" as const })]));
    assert.equal(binding.channels[0]?.action, "Intro");
});
