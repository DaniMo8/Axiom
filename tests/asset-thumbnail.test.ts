import assert from "node:assert/strict";
import test from "node:test";
import { copyAssetThumbnailPixels, createAssetThumbnail, destroyAssetThumbnail } from "../src/assets/asset-thumbnail.ts";
const assetId = "a".repeat(32);
test("ADB-028 preserves identity-size RGBA and owns caller storage", () => {
    const source = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    const thumbnail = createAssetThumbnail(assetId, source, 2, 2, 2, 2, false);
    source.fill(0);
    assert.deepEqual(Array.from(copyAssetThumbnailPixels(thumbnail)), [1, 2, 3, 4, 5, 6, 7, 8,
        9, 10, 11, 12, 13, 14, 15, 16]);
    assert.deepEqual([thumbnail.assetId, thumbnail.width, thumbnail.height, thumbnail.byteLength], [assetId, 2, 2, 16]);
});
test("ADB-028 deterministically box-filters all channels and odd ratios", () => {
    const source = new Uint8Array([
        0, 10, 20, 30, 30, 40, 50, 60, 90, 100, 110, 120,
        30, 40, 50, 60, 60, 70, 80, 90, 120, 130, 140, 150,
        60, 70, 80, 90, 90, 100, 110, 120, 150, 160, 170, 180,
    ]);
    const first = createAssetThumbnail(assetId, source, 3, 3, 2, 2, false);
    const second = createAssetThumbnail(assetId, source, 3, 3, 2, 2, false);
    assert.deepEqual(Array.from(copyAssetThumbnailPixels(first)), [30, 40, 50, 60, 75, 85, 95, 105,
        60, 70, 80, 90, 105, 115, 125, 135]);
    assert.deepEqual(copyAssetThumbnailPixels(first), copyAssetThumbnailPixels(second));
});
test("ADB-028 flips WebGL source rows before filtering", () => {
    const source = new Uint8Array([1, 0, 0, 255, 2, 0, 0, 255, 3, 0, 0, 255, 4, 0, 0, 255]);
    const thumbnail = createAssetThumbnail(assetId, source, 2, 2, 2, 2, true);
    assert.deepEqual(Array.from(copyAssetThumbnailPixels(thumbnail)), [3, 0, 0, 255, 4, 0, 0, 255,
        1, 0, 0, 255, 2, 0, 0, 255]);
});
test("ADB-028 validates exact types, dimensions, lengths, and target bounds", () => {
    assert.throws(() => createAssetThumbnail("A".repeat(32), new Uint8Array(4), 1, 1, 1, 1, false), RangeError);
    assert.throws(() => createAssetThumbnail(assetId, new Uint8Array(3), 1, 1, 1, 1, false), RangeError);
    assert.throws(() => createAssetThumbnail(assetId, new Uint8Array(4), 1, 1, 2, 1, false), RangeError);
    assert.throws(() => createAssetThumbnail(assetId, new Uint16Array(4) as unknown as Uint8Array, 1, 1, 1, 1, false), RangeError);
    const maximum = new Uint8Array(4096 * 4096 * 4);
    const thumbnail = createAssetThumbnail(assetId, maximum, 4096, 4096, 1, 1, false);
    assert.deepEqual(Array.from(copyAssetThumbnailPixels(thumbnail)), [0, 0, 0, 0]);
});
test("ADB-029 returns isolated copies and ADB-030 closes exactly once", () => {
    const thumbnail = createAssetThumbnail(assetId, new Uint8Array([1, 2, 3, 4]), 1, 1, 1, 1, false);
    const copy = copyAssetThumbnailPixels(thumbnail);
    copy[0] = 99;
    assert.deepEqual(Array.from(copyAssetThumbnailPixels(thumbnail)), [1, 2, 3, 4]);
    destroyAssetThumbnail(thumbnail);
    destroyAssetThumbnail(thumbnail);
    assert.deepEqual([thumbnail.closed, thumbnail.width, thumbnail.height, thumbnail.byteLength, thumbnail.assetId], [true, 0, 0, 0, ""]);
    assert.throws(() => copyAssetThumbnailPixels(thumbnail), TypeError);
    assert.throws(() => destroyAssetThumbnail(Object.freeze({}) as typeof thumbnail), TypeError);
});
