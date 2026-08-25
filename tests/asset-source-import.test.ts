import assert from "node:assert/strict";
import test from "node:test";
import { describeAssetSourceImport } from "../src/assets/asset-source-import.ts";

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values);
test("AX-AST-144 classifies bounded image and audio sources by extension, MIME, and signature", () => {
    assert.equal(describeAssetSourceImport("Tile.png", "image/png", bytes(137, 80, 78, 71, 13, 10, 26, 10)).kind, "image");
    assert.equal(describeAssetSourceImport("Theme.mp3", "audio/mpeg", bytes(73, 68, 51, 4)).kind, "audio");
    assert.throws(() => describeAssetSourceImport("Tile.png", "image/png", bytes(0, 1, 2, 3)), /mismatched/u);
    assert.throws(() => describeAssetSourceImport("Theme.mp3", "image/png", bytes(73, 68, 51, 4)), /MIME/u);
});
test("AX-AST-144 accepts self-contained glTF 2 JSON and rejects external resources", () => {
    const encode = (value: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(value));
    const embedded = describeAssetSourceImport("Hero.gltf", "model/gltf+json",
        encode({ asset: { version: "2.0" }, buffers: [{ uri: "data:application/octet-stream;base64,AA==" }] }));
    assert.equal(embedded.kind, "model");
    assert.equal(embedded.preview, "stored-source");
    assert.throws(() => describeAssetSourceImport("Hero.gltf", "model/gltf+json",
        encode({ asset: { version: "2.0" }, buffers: [{ uri: "Hero.bin" }] })), /embedded/u);
});
