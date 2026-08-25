import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildStandaloneGameHtml } from "../src/project/standalone-game-html.ts";
import { canonicalizeProjectValue } from "../src/project/project-canonical.ts";
const hash = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer), body = Object.freeze({
    format: "AXGAMEIR1" as const, projectId: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", projectRevision: 1,
    entryGameKey: "game-document:01890f70-7b2c-7cc8-98c4-dc0c0c07398f",
    startSceneKey: "scene:01890f71-7b2c-7cc8-98c4-dc0c0c07398f", closureHash: "a".repeat(64),
    capabilities: Object.freeze([Object.freeze({ contractId: "AX-SEL-001", version: "1.0.0",
            evidenceHash: "c".repeat(64) })]), documents: Object.freeze([Object.freeze({
            id: Object.freeze({ kind: "game-document" as const, value: "01890f70-7b2c-7cc8-98c4-dc0c0c07398f" }),
            name: "</script><script>bad()</script>", kind: "game", payload: Object.freeze({ text: "<&" }), payloadHash: "b".repeat(64)
        })]),
}), digestBytes = new Uint8Array(await hash(new TextEncoder()
    .encode(canonicalizeProjectValue(body, { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes:
    67108864 })))), digest = Array.from(digestBytes, value => value.toString(16).padStart(2, "0")).join(""), ir = Object.freeze({ ...body, digest });
test("AX-PRJ-161 emits deterministic offline HTML without editor or network dependencies", async () => {
    const first = await buildStandaloneGameHtml(ir, hash), second = await buildStandaloneGameHtml(ir, hash), text = new TextDecoder().decode(first.bytes);
    assert.deepEqual(first, second);
    assert.match(text, /Content-Security-Policy/u);
    assert.match(text, /connect-src 'none'/u);
    assert.equal(/<script>bad\(\)<\/script>/u.test(text), false);
    assert.equal(/src\/app|project-workspace|indexeddb/u.test(text), false);
    assert.match(text, /__AX_GAME_READY__/u);
    assert.equal(first.fileName, `${ir.projectId}.html`);
});
test("AX-PRJ-161 embeds a deterministic playable runtime closure and reachable blobs", async () => {
    const gameplayPath = decodeURIComponent(new URL("../dist/src/gameplay/summit-rush.js", import.meta.url).pathname.replace(/^\//u, ""));
    const gameplaySource = await readFile(gameplayPath, "utf8");
    const runtime = Object.freeze({ format: "AXRUNTIMEBUNDLE1" as const, projectId: ir.projectId,
        entryModuleId: "summit/main.js", modules: Object.freeze([
            Object.freeze({ id: "summit/gameplay.js", source: gameplaySource }),
            Object.freeze({ id: "summit/main.js", source:
                "import{createSummitRushState,advanceSummitRush}from'summit/gameplay.js';"
                + "export function start({document,blobs}){let state=createSummitRushState();const b=document.createElement('button');"
                + "b.id='drop-in';b.textContent='DROP IN';b.onclick=()=>{state=advanceSummitRush(state,Object.freeze({steer:0,tuck:true,"
                + "brake:false,jump:false,trick:false,restart:false}),1/60);b.dataset.distance=String(state.z)};document.body.append(b);"
                + "if(!blobs['" + "d".repeat(64) + "'])throw new Error('course missing')}" })]),
        blobs: Object.freeze([Object.freeze({ id: "d".repeat(64), mime: "model/gltf-binary", bytes: new Uint8Array([1, 2, 3, 4]) })]) });
    const first = await buildStandaloneGameHtml(ir, hash, runtime), second = await buildStandaloneGameHtml(ir, hash, runtime);
    const text = new TextDecoder().decode(first.bytes);
    assert.deepEqual(first, second);
    assert.match(text, /type="importmap"/u);
    assert.match(text, /__AX_GAME_RUNNING__/u);
    assert.match(text, /DROP%20IN/u);
    assert.match(text, /advanceSummitRush/u);
    assert.match(text, /data:model\/gltf-binary;base64,AQIDBA==/u);
    assert.equal(/src\/app\/main|project-workspace|indexeddb|https?:/u.test(text), false);
    assert.match(text, /connect-src 'none'/u);
});
test("AX-PRJ-161 rejects a runtime closure for another Project", async () => {
    const runtime = Object.freeze({ format: "AXRUNTIMEBUNDLE1" as const, projectId: "other", entryModuleId: "runtime/main.js",
        modules: Object.freeze([Object.freeze({ id: "runtime/main.js", source: "export function start(){}" })]), blobs: Object.freeze([]) });
    await assert.rejects(buildStandaloneGameHtml(ir, hash, runtime), /Project authority/u);
});
