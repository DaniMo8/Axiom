import assert from "node:assert/strict";
import test from "node:test";
import { createBlenderAuthoringTask, createBlenderClipContract, createPortableVfxRecipe,
    preflightBlenderAuthoring, verifyBlenderAuthoringResult } from "../src/assets/blender-authoring-workflow.ts";

const digest = "a".repeat(64), assetId = "1".repeat(32);
const task = () => createBlenderAuthoringTask(Object.freeze({ taskId: "ryu-intro-task", nonce: "single-use-nonce",
    assetId, expectedGeneration: 3, operation: "animate", issuedAt: 100, expiresAt: 200,
    intent: "Author reviewed intro", outputByteLimit: 1024, expectedFiles: Object.freeze(["candidate.glb"]), authTag: digest }));

test("AX-AST-167 blocks animation before an unrigged source reaches Blender", () => {
    const result = preflightBlenderAuthoring("animate", Object.freeze({ nodes: 1, meshes: 1, skins: 0, animations: 0 }));
    assert.equal(result.allowed, false); assert.equal(result.problems[0]?.code, "source.rig-missing");
});

test("AX-AST-169 rejects a traceback even when Blender exits zero", async () => {
    const result = Object.freeze({ schema: "AXBLENDRESULT2" as const, taskId: "ryu-intro-task", assetId,
        expectedGeneration: 3, completion: "complete" as const, exitCode: 0, tracebacks: Object.freeze(["Traceback"]),
        warnings: Object.freeze([]), files: Object.freeze([{ name: "candidate.glb", bytes: new Uint8Array([1]), digest }]), authTag: digest });
    const candidate = await verifyBlenderAuthoringResult(task(), result, 150,
        { authenticate: () => true, sha256: () => digest });
    assert.equal(candidate.publishable, false); assert.equal(candidate.problems[0]?.code, "worker.traceback");
});

test("AX-AST-170/171 create portable VFX and explicit clip metadata", () => {
    assert.equal(createPortableVfxRecipe("lightning").runtimeLight, false);
    const clip = createBlenderClipContract(Object.freeze({ id: "2".repeat(32), name: "Intro", start: 1, end: 96,
        fps: 24, role: "intro", loop: false, rootMotion: false,
        events: Object.freeze([Object.freeze({ frame: 58, name: "projectile.release" })]) }));
    assert.equal(clip.events[0]?.frame, 58);
});
