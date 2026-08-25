import assert from "node:assert/strict";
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
