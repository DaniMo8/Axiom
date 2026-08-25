import assert from "node:assert/strict";
import test from "node:test";
import { bakeTextureChannels, copyBakedTexturePixels,
destroyBakedTexture, decodeBakedTextureArtifact, encodeBakedTextureArtifact, generateProceduralTexture } from "../src/assets/texture-baker.ts";
const channel = (source: number | null, index: 0 | 1 | 2 | 3, constant = 0, invert = false) => Object.freeze({ source, channel: index, constant, invert });
test("AX-ADB-062–064 pack owned linear channels and release exactly", () => {
    const source = Object.freeze({ width: 1, height: 1, pixels: new Uint8Array([10, 20, 30, 40]) });
    const owner = bakeTextureChannels(Object.freeze([source]), Object.freeze([channel(0, 0), channel(0, 1, 0, true),
        channel(null, 0, 7), channel(0, 3)]), "linear", Object.freeze({ magFilter: 9729, minFilter: 9729,
        wrapS: 10497, wrapT: 10497 }));
    assert.deepEqual(copyBakedTexturePixels(owner), new Uint8Array([10, 235, 7, 40]));
    source.pixels[0] = 99;
    assert.equal(copyBakedTexturePixels(owner)[0], 10);
    destroyBakedTexture(owner);
    destroyBakedTexture(owner);
    assert.equal(owner.byteLength, 0);
});
test("AX-ADB-066/067 preserve pixels, color space and sampler in canonical bytes", () => {
    const sampler = Object.freeze({ magFilter: 9728 as const, minFilter: 9987 as const, wrapS: 33071 as const, wrapT: 10497 as const });
    const source = generateProceduralTexture(4, 2, 2, 1, "checker", "linear", sampler), bytes = encodeBakedTextureArtifact(source);
    const decoded = decodeBakedTextureArtifact(bytes);
    assert.equal(decoded.colorSpace, "linear");
    assert.deepEqual(decoded.sampler, sampler);
    assert.deepEqual(copyBakedTexturePixels(decoded), copyBakedTexturePixels(source));
    destroyBakedTexture(source);
    destroyBakedTexture(decoded);
});
test("AX-ADB-065 generates deterministic bounded procedural pixels", () => {
    const sampler = Object.freeze({ magFilter: 9729 as const, minFilter: 9729 as const, wrapS: 10497 as const, wrapT: 10497 as const });
    const left = generateProceduralTexture(8, 8, 7, 2, "noise", "srgb", sampler);
    const right = generateProceduralTexture(8, 8, 7, 2, "noise", "srgb", sampler);
    assert.deepEqual(copyBakedTexturePixels(left), copyBakedTexturePixels(right));
    destroyBakedTexture(left);
    destroyBakedTexture(right);
});
test("AX-ADB-062 rejects dimension mismatch and aliased invalid channels", () => {
    const sources = Object.freeze([Object.freeze({ width: 1, height: 1, pixels: new Uint8Array(4) }),
        Object.freeze({ width: 2, height: 1, pixels: new Uint8Array(8) })]);
    assert.throws(() => bakeTextureChannels(sources, Object.freeze([channel(0, 0), channel(0,
    1), channel(0, 2), channel(0, 3)]), "srgb", Object.freeze({ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 })), /dimensions/u);
});
