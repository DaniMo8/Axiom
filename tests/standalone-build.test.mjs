import test from "node:test";
import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import { buildStandaloneAxiom, verifyStandaloneRelease } from "../tools/build-standalone.mjs";
test("TOOL-BLD-001 creates a deterministic self-contained Axiom HTML", async () => {
    const first = "dist/standalone-test-a.html",
    second = "dist/standalone-test-b.html", hash = "dist/standalone-test.sha256", manifest = "dist/standalone-test.manifest.json";
    try {
        const a = await buildStandaloneAxiom(process.cwd(), first, hash, manifest), b = await buildStandaloneAxiom(process
            .cwd(), second), aBytes = await readFile(first), bBytes = await readFile(second),
            text = aBytes.toString("utf8"), witness = JSON.parse(await readFile(manifest, "utf8")), hashText = await readFile(hash, "utf8");
        assert.deepEqual(a, b);
        assert.ok(Object.isFrozen(a));
        assert.deepEqual(aBytes, bBytes);
        assert.ok(a.moduleCount >= 187);
        assert.equal(a.sha256.length, 64);
        assert.equal(a.inputSha256.length, 64);
        assert.equal(a.reproducible, true);
        assert.equal(witness.schema, "axiom.reproducibility.v1");
        assert.equal(witness.independentBuilds, 2);
        assert.equal(witness.artifactSha256, a.sha256);
        assert.equal(witness.inputSha256, a.inputSha256);
        assert.deepEqual([...witness.inputs].map(input => input.id), [...witness.inputs].map(input => input.id).sort());
        assert.equal(hashText, `${a.sha256}  standalone-test-a.html\n`);
        assert.match(text, /type="importmap"/u);
        assert.match(text, /__axiomEmbeddedFetcher/u);
        assert.match(text, /sources=new Map/u);
        assert.equal(text.includes("AxiomTitle.glb"), false);
        assert.equal(text.includes("embedded asset already transferred"), false);
        assert.equal(text.includes('<link rel="stylesheet" href="./styles.css">'), false);
        assert.equal(text.includes('import(".\/dist\/src\/app\/main.js")'), false);
        const importMap
        = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/u.exec(text)[1]), mainUrl = importMap.imports["axiom/dist/src/app/main.js"],
        hubUrl = importMap.imports["axiom/dist/src/app/frontend-hub.js"], mainSource = Buffer.from(mainUrl.slice(mainUrl
            .indexOf(",") + 1), "base64").toString("utf8"), hubSource = Buffer.from(hubUrl.slice(hubUrl.indexOf(",") + 1), "base64").toString("utf8");
        assert.equal(mainSource.includes("AxiomTitle.glb"), false);
        assert.equal(hubSource.includes("AxiomTitle.glb"), false);
        assert.equal(text.includes("animation.glb"), false);
        assert.ok(text.length > 3000000);
        const verified = await verifyStandaloneRelease(process.cwd(), first, hash, manifest);
        assert.deepEqual(verified, Object.freeze({ bytes: a.bytes, sha256: a.sha256, moduleCount: a.moduleCount,
            inputSha256: a.inputSha256, inputCount: witness.inputs.length, reproducible: true }));
    }
    finally {
        await rm(first, { force: true });
        await rm(second, { force: true });
        await rm(hash, { force: true });
        await rm(manifest, { force: true });
    }
});
test("TOOL-BLD-001 rejects output path escape before publication",
async () => { await assert.rejects(() => buildStandaloneAxiom(process.cwd(), "../escaped.html"), /escapes workspace/); });
test("TOOL-BLD-001 preserves the authoritative output on pre-abort", async () => {
    const output = "dist/standalone-abort-preservation.html", prior = Buffer.from("prior-authoritative-bytes", "utf8"), controller = new AbortController();
    await writeFile(output, prior);
    controller.abort();
    try {
        await assert.rejects(() => buildStandaloneAxiom(process
            .cwd(), output, undefined, undefined, Object.freeze({ signal: controller.signal })), error => error?.name === "AbortError");
        assert.deepEqual(await readFile(output), prior);
    }
    finally {
        await rm(output, { force: true });
    }
});
test("TOOL-BLD-001 rejects colliding outputs and mutable options before staging", async () => {
    await assert.rejects(() => buildStandaloneAxiom(process.cwd(), "dist/collision.html", "dist/collision.html"), /escapes workspace/);
    await assert.rejects(() => buildStandaloneAxiom(process.cwd(), "dist/options.html", undefined, undefined, {}), /frozen exact record/);
});
test("TOOL-BLD-001 rolls back the complete release set when cancellation interrupts publication", async () => {
    const output = "dist/rollback.html", hash = "dist/rollback.sha256",
    manifest = "dist/rollback.manifest.json", prior = [Buffer.from("prior-html"), Buffer.from("prior-hash"), Buffer.from("prior-manifest")];
    let checkpoints = 0;
    const countingSignal = Object.freeze({ get aborted() { checkpoints += 1; return false; } });
    try {
        await buildStandaloneAxiom(process.cwd(), output, hash, manifest, Object.freeze({ signal: countingSignal }));
        for (let offset = 1; offset <= 2; offset += 1) {
            await writeFile(output, prior[0]);
            await writeFile(hash, prior[1]);
            await writeFile(manifest, prior[2]);
            let reads = 0;
            const signal = Object.freeze({ get aborted() { reads += 1; return reads >= checkpoints - offset; } });
            await assert.rejects(() =>
            buildStandaloneAxiom(process.cwd(), output, hash, manifest, Object.freeze({ signal })), error => error?.name === "AbortError");
            assert.deepEqual(await readFile(output), prior[0]);
            assert.deepEqual(await readFile(hash), prior[1]);
            assert.deepEqual(await readFile(manifest), prior[2]);
        }
    }
    finally {
        await rm(output, { force: true });
        await rm(hash, { force: true });
        await rm(manifest, { force: true });
    }
});
test("AX-TOOL-BLD-002 rejects contradictory release evidence without changing it", async () => {
    const output = "dist/verify-release.html", hash = "dist/verify-release.sha256", manifest = "dist/verify-release.manifest.json";
    try {
        await buildStandaloneAxiom(process.cwd(), output, hash, manifest);
        const priorHtml = await readFile(output), priorManifest = await readFile(manifest), badHash = Buffer.from(`${"0".repeat(64)}  verify-release.html\n`);
        await writeFile(hash, badHash);
        await assert.rejects(() => verifyStandaloneRelease(process.cwd(), output, hash, manifest), /contradictory/);
        assert.deepEqual(await readFile(output), priorHtml);
        assert.deepEqual(await readFile(hash), badHash);
        assert.deepEqual(await readFile(manifest), priorManifest);
    }
    finally {
        await rm(output, { force: true });
        await rm(hash, { force: true });
        await rm(manifest, { force: true });
    }
});
