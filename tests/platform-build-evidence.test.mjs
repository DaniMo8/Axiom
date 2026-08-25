import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import test from "node:test";
import { hashBuildTree, mergePlatformBuildEvidence } from "../tools/platform-build-evidence.mjs";

test("AX-TOOL-CAP-037 hashes a build tree independent of directory enumeration order", async () => {
    const root = await mkdtemp(resolve(tmpdir(), "axiom-build-evidence-")), dist = resolve(root, "dist");
    await mkdir(resolve(dist, "nested"), { recursive: true }); await writeFile(resolve(dist, "z.js"), "z");
    await writeFile(resolve(dist, "nested/a.js"), "a");
    const first = await hashBuildTree(root, "dist"), repeat = await hashBuildTree(root, "dist");
    assert.equal(first.treeSha256, repeat.treeSha256); assert.deepEqual(first.files.map(value => value.path), ["nested/a.js", "z.js"]);
});

test("AX-TOOL-CAP-038 merges exactly three deterministic platform receipts", () => {
    const digest = "a".repeat(64), lock = "b".repeat(64), rows = Object.freeze(["windows", "linux", "macos"].map(platform =>
        Object.freeze({ format: "AXPLATFORMBUILDEVIDENCE1", platform, nodeVersion: "v22", firstBuildSha256: digest,
            repeatBuildSha256: digest, lockSha256: lock })));
    assert.deepEqual(mergePlatformBuildEvidence(rows).platforms.map(value => value.platform), ["linux", "macos", "windows"]);
    assert.throws(() => mergePlatformBuildEvidence(Object.freeze(rows.slice(0, 2))), /invalid/u);
});
