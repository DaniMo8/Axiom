import test from "node:test";
import assert from "node:assert/strict";
import { createLinearTextureFromSource, createSrgbTexture2D, createSrgbTextureFromSource, destroyTexture2D } from "../src/gpu/texture2d.ts";
import { createTextureSampler, destroyTextureSampler } from "../src/gpu/texture-sampler.ts";
class TextureGL {
    readonly MAX_TEXTURE_SIZE = 1;
    readonly TEXTURE_2D = 2;
    readonly SRGB8_ALPHA8 = 3;
    readonly RGBA = 4;
    readonly UNSIGNED_BYTE = 5;
    readonly RGBA8 = 15;
    readonly TEXTURE_MIN_FILTER = 6;
    readonly LINEAR_MIPMAP_LINEAR = 7;
    readonly TEXTURE_MAG_FILTER = 8;
    readonly LINEAR = 9;
    readonly TEXTURE_WRAP_S = 10;
    readonly TEXTURE_WRAP_T = 11;
    readonly REPEAT = 12;
    readonly UNPACK_FLIP_Y_WEBGL = 13;
    readonly UNPACK_PREMULTIPLY_ALPHA_WEBGL = 14;
    maximum = 4096;
    createFails = false;
    throwOnStorage = false;
    deleted = 0;
    storage: any[] = [];
    upload: any[] = [];
    parameters = 0;
    mipmaps = 0;
    bindings: any[] = [];
    getParameter(parameter: number) { assert.equal(parameter, this.MAX_TEXTURE_SIZE); return this.maximum; }
    createTexture() { return this.createFails ? null : { texture: true }; }
    bindTexture(_target: number, value: unknown) { this.bindings.push(value); }
    texStorage2D(...args: any[]) {
        if (this.throwOnStorage)
            throw new Error("storage failed");
        this.storage = args;
    }
    texSubImage2D(...args: any[]) { this.upload = args; }
    texParameteri() { this.parameters += 1; }
    pixelStorei() { }
    generateMipmap() { this.mipmaps += 1; }
    deleteTexture() { this.deleted += 1; }
    samplerDeleted = 0;
    samplerParameters: any[][] = [];
    samplerFails = false;
    createSampler() { return { sampler: true }; }
    samplerParameteri(...args: any[]) {
        if (this.samplerFails)
            throw new Error("sampler failed");
        this.samplerParameters.push(args);
    }
    deleteSampler() { this.samplerDeleted += 1; }
}
const asGL = (value: TextureGL) => value as unknown as WebGL2RenderingContext;
test("GPU-007 validates before allocating", () => {
    const fake = new TextureGL();
    assert.throws(() => createSrgbTexture2D(asGL(fake), 0, 1, new Uint8Array(0)), RangeError);
    assert.throws(() => createSrgbTexture2D(asGL(fake), 2, 2, new Uint8Array(15)), RangeError);
    fake.maximum = 1;
    assert.throws(() => createSrgbTexture2D(asGL(fake), 2, 1, new Uint8Array(8)), RangeError);
    assert.equal(fake.bindings.length, 0);
});
test("GPU-007 creates immutable sRGB storage and complete mip chain", () => {
    const fake = new TextureGL();
    const texture = createSrgbTexture2D(asGL(fake), 4, 2, new Uint8Array(32));
    assert
        .equal(texture.mipLevels, 3);
    assert.equal(texture.estimatedBytes, 44);
    assert.deepEqual(fake.storage, [fake.TEXTURE_2D, 3, fake.SRGB8_ALPHA8, 4, 2]);
    assert.equal(fake.upload[6], fake.RGBA);
    assert.equal(fake.parameters, 4);
    assert.equal(fake.mipmaps, 1);
    assert.equal(fake.bindings.at(-1), null);
});
test("GPU-007 cleans failed partial creation", () => {
    const fake = new TextureGL();
    fake.throwOnStorage = true;
    assert.throws(() => createSrgbTexture2D(asGL(fake), 1, 1, new Uint8Array(4)), /storage failed/);
    assert.equal(fake.deleted, 1);
    assert.equal(fake.bindings.at(-1), null);
});
test("GPU-008 destroys exactly once", () => {
    const fake = new TextureGL();
    const texture = createSrgbTexture2D(asGL(fake), 1, 1, new Uint8Array(4));
    destroyTexture2D(asGL(fake), texture);
    destroyTexture2D(asGL(fake), texture);
    assert.equal(fake.deleted, 1);
    assert.equal(texture.texture, null);
});
test("GPU-013 uploads a decoded source into immutable sRGB ownership", () => {
    const fake = new TextureGL(), source = {} as TexImageSource, texture = createSrgbTextureFromSource(asGL(fake), 4, 2, source);
    assert.equal(texture.mipLevels, 3);
    assert.deepEqual(fake
        .storage, [fake.TEXTURE_2D, 3, fake.SRGB8_ALPHA8, 4, 2]);
    assert.equal(fake.upload.at(-1), source);
    assert.equal(fake.bindings.at(-1), null);
});
test("GPU-013 validates and cleans failed source allocation", () => {
    const fake = new TextureGL();
    assert.throws(() => createSrgbTextureFromSource(asGL(fake), 0, 1, {} as TexImageSource), RangeError);
    assert.equal(fake.bindings.length, 0);
    fake
        .throwOnStorage = true;
    assert.throws(() => createSrgbTextureFromSource(asGL(fake), 1, 1, {} as TexImageSource));
    assert.equal(fake.deleted, 1);
});
test("GPU-014 uploads non-color data into immutable linear RGBA8", () => {
    const fake = new TextureGL(), source = {} as TexImageSource, texture = createLinearTextureFromSource(asGL(fake), 4, 2, source);
    assert.equal(texture.estimatedBytes, 44);
    assert.deepEqual(fake
        .storage, [fake.TEXTURE_2D, 3, fake.RGBA8, 4, 2]);
    assert.notEqual(fake.storage[2], fake.SRGB8_ALPHA8);
    assert.equal(fake.upload.at(-1), source);
});
test("GPU-014 validates before allocation and cleans partial failure", () => {
    const fake = new TextureGL();
    assert.throws(() => createLinearTextureFromSource(asGL(fake), 0, 1, {} as TexImageSource), RangeError);
    assert.equal(fake.bindings.length, 0);
    fake.throwOnStorage = true;
    assert.throws(() => createLinearTextureFromSource(asGL(fake), 1, 1, {} as TexImageSource));
    assert.equal(fake.deleted, 1);
    assert.equal(fake.bindings.at(-1), null);
});
test("GPU-023 preserves every legal sampler enum", () => {
    const fake = new TextureGL();
    for (const minFilter of [9728, 9729, 9984, 9985, 9986, 9987] as const) {
        const owned = createTextureSampler(asGL(fake), { magFilter: 9728, minFilter, wrapS: 33071, wrapT: 33648 });
        assert.equal(owned.minFilter, minFilter);
    }
    assert.equal(fake.samplerParameters.length, 24);
});
test("GPU-023 validates before allocation and cleans configuration failure", () => {
    const fake = new TextureGL();
    assert.throws(() => createTextureSampler(asGL(fake), { magFilter: 1 as 9728, minFilter: 9987, wrapS: 10497, wrapT: 10497 }), RangeError);
    assert.equal(fake.samplerParameters.length, 0);
    fake.samplerFails = true;
    assert.throws(() => createTextureSampler(asGL(fake), { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }), /sampler failed/);
    assert.equal(fake.samplerDeleted, 1);
});
test("GPU-024 destroys sampler exactly once", () => {
    const fake = new TextureGL(), owned = createTextureSampler(asGL(fake), { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 });
    destroyTextureSampler(asGL(fake), owned);
    destroyTextureSampler(asGL(fake), owned);
    assert.equal(fake.samplerDeleted, 1);
    assert.equal(owned.sampler, null);
});
