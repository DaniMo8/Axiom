import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import test from "node:test";
import { buildSummitReferenceStandalone } from "../tools/build-summit-reference-standalone.mjs";
test("AX-TOOL-BLD-005 emits a deterministic offline project release set", async () => {
    const directory = "dist/phase1-summit-release-test";
    try {
        const first = await buildSummitReferenceStandalone(process.cwd(), `${directory}/summit-rush.html`);
        const html = await readFile(first.path), manifestBytes = await readFile(first.manifestPath),
        licenses = await readFile(first.licensesPath, "utf8"), report = await readFile(first.reportPath, "utf8");
        const manifest = JSON.parse(manifestBytes.toString("utf8"));
        assert.equal(createHash("sha256").update(html).digest("hex"), manifest.artifactSha256);
        assert.equal(manifest.format, "AXSUMMITRELEASE1");
        assert.equal(manifest.runtimeModules, 61);
        assert.equal(manifest.reachableBlobs.length, 1);
        assert.match(licenses, /License: Axiom project asset/u);
        assert.match(report, /Network required: no/u);
        const second = await buildSummitReferenceStandalone(process.cwd(), `${directory}/summit-rush.html`);
        assert.deepEqual(second, first);
        assert.deepEqual(await readFile(second.manifestPath), manifestBytes);
    }
    finally { await rm(directory, { recursive: true, force: true }); }
});
