import test from "node:test";
import assert from "node:assert/strict";
import { compileAuthoredMediaAssets, decodeAuthoredMediaAssets,
encodeAuthoredMediaAssets, previewAuthoredMediaAsset, type AuthoredMediaAsset } from "../src/assets/authored-media-asset.ts";
const audio: AuthoredMediaAsset = Object.freeze({ id: "11111111111111111111111111111111", kind: "audio", name: "Menu Music",
    payload: Object.freeze({ source: "audio/menu.ogg", loop: true }) });
const shader: AuthoredMediaAsset = Object.freeze({ id: "22222222222222222222222222222222", kind: "shader", name: "Water Shader",
    payload: Object.freeze({ vertex: "water.vert", fragment: "water.frag" }) });
const assets: readonly AuthoredMediaAsset[] = Object.freeze([audio, shader]);
test("AX-AST-105..108 compile, preview and round-trip authored media", () => {
    const compiled = compileAuthoredMediaAssets(assets);
    assert.equal(previewAuthoredMediaAsset(compiled[0]!).kind, "audio");
    assert.deepEqual(decodeAuthoredMediaAssets(encodeAuthoredMediaAssets(compiled)), compiled);
    assert.ok(Object.isFrozen(compiled[0]!.payload));
});
test("AX-AST-105 validates every non-model asset kind", () => {
    const cases = [
        ["audio", { source: "a.ogg" }], ["font", { source: "f.woff2" }], ["localization", { messages: { hello: "Hello" } }],
        ["ui", { document: { root: "menu" } }], ["shader", { vertex: "main(){}" }], ["particle", { emitter: { rate: 4 } }],
        ["cinematic", { tracks: [] }]
    ] as const;
    for (const [kind, payload] of cases) {
        const asset = Object.freeze({ ...audio, kind,
            payload: Object.freeze(payload) });
        assert.equal(compileAuthoredMediaAssets(Object.freeze([asset]))[0]!.kind, kind);
    }
});
