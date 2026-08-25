import assert from "node:assert/strict";
import test from "node:test";
import { parseGltfMaterialData } from "../src/assets/gltf-material.ts";
import { parseGltfImageData } from "../src/assets/gltf-image.ts";
import type { JsonObject } from "../src/assets/gltf-types.ts";
test("AX-AST-015 preserves defaults and complete texture/material indirection", () => {
    const empty = parseGltfMaterialData({});
    assert.deepEqual(empty, { materials: [], samplers: [] });
    const document: JsonObject = {
        samplers: [{ magFilter: 9728, minFilter: 9986, wrapS: 33071, wrapT: 33648 }],
        images: [{}], textures: [{ source: 0, sampler: 0 }],
        materials: [{ alphaMode: "MASK", alphaCutoff: .25, doubleSided: true, emissiveFactor: [.1, .2, .3],
                pbrMetallicRoughness: { baseColorFactor: [.5, .6, .7, .8], metallicFactor: .4, roughnessFactor: .3,
                    baseColorTexture: { index: 0, texCoord: 0 }, metallicRoughnessTexture: { index: 0 } },
                normalTexture: { index: 0, scale: 2 }, occlusionTexture: { index: 0, strength: .75 }, emissiveTexture: { index: 0 } }],
    };
    const data = parseGltfMaterialData(document);
    assert.deepEqual(data.samplers[0], { magFilter: 9728, minFilter: 9986, wrapS: 33071, wrapT: 33648 });
    assert.deepEqual([...data.materials[0]!.baseColorFactor], [.5, .6000000238418579, .699999988079071, .800000011920929]);
    assert.equal(data.materials[0]!.normalImage, 0);
    assert.equal(data.materials[0]!.alphaMode, "MASK");
    assert.equal(data.materials[0]!.doubleSided, true);
});
test("AX-AST-015 rejects illegal enums, references, ranges, UV sets, and alpha combinations", () => {
    const invalid: JsonObject[] = [
        { samplers: [{ magFilter: 1 }] },
        { materials: [{ alphaMode: "OTHER" }] },
        { materials: [{ alphaCutoff: .2 }] },
        { materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 2] } }] },
        { materials: [{ pbrMetallicRoughness: { metallicFactor: -1 } }] },
        { images: [{}], textures: [{ source: 0 }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0, texCoord: 1 } } }] },
        { images: [{}], textures: [{ source: 2 }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }] },
    ];
    for (const document of invalid)
        assert.throws(() => parseGltfMaterialData(document));
});
test("AX-AST-016 publishes bounded aliased embedded image views", () => {
    const binary = new ArrayBuffer(12);
    new Uint8Array(binary).set([0, 1, 2, 3, 4, 5, 6, 7]);
    const data = parseGltfImageData({ images: [{ mimeType: "image/png", bufferView: 0 }],
        bufferViews: [{ buffer: 0, byteOffset: 2, byteLength: 4 }] }, binary);
    assert.deepEqual([...data.images[0]!.bytes], [2, 3, 4, 5]);
    new Uint8Array(binary)[2] = 9;
    assert.equal(data.images[0]!.bytes[0], 9);
});
test("AX-AST-016 rejects external, unsupported, strided, fractional, nonzero-buffer, and overflowing images", () => {
    const binary = new ArrayBuffer(8);
    const cases: JsonObject[] = [
        { images: [{ uri: "x.png", mimeType: "image/png", bufferView: 0 }], bufferViews: [{}] },
        { images: [{ mimeType: "image/webp", bufferView: 0 }], bufferViews: [{}] },
        { images: [{ mimeType: "image/png", bufferView: 0 }], bufferViews: [{ buffer: 0, byteLength: 4, byteStride: 4 }] },
        { images: [{ mimeType: "image/png", bufferView: 0 }], bufferViews: [{ buffer: 0, byteOffset: .5, byteLength: 4 }] },
        { images: [{ mimeType: "image/png", bufferView: 0 }], bufferViews: [{ buffer: 1, byteLength: 4 }] },
        { images: [{ mimeType: "image/png", bufferView: 0 }], bufferViews: [{ buffer: 0, byteOffset: 6, byteLength: 4 }] },
    ];
    for (const document of cases)
        assert.throws(() => parseGltfImageData(document, binary));
});
