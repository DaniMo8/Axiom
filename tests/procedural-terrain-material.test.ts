import test from "node:test";
import assert from "node:assert/strict";
import { bakeProceduralTerrainMaterial,
compileProceduralTerrainMaterial, destroyProceduralTerrainMaterial } from "../src/terrain/procedural-terrain-material.ts";
const definition = Object.freeze({ roughness: .65, metallic: .2, normalStrength: 2,
    tint: Object.freeze([40, 120, 70] as const) });
test("AX-TER-041..044 bake caller-owned LOD-aware PBR channels", () => {
    const owner
    = compileProceduralTerrainMaterial(definition), resolution = 64, length = resolution * resolution * 4, baseColor = new Uint8Array(length), orm
    = new Uint8Array(length), normal = new Uint8Array(length), receipt = bakeProceduralTerrainMaterial(owner, resolution, 2, baseColor, orm, normal);
    assert.deepEqual(receipt, { resolution: 64, lod: 2, pixelCount: 4096, byteLength: length * 3,
        roughness: .65, metallic: .2 });
    assert.deepEqual([...baseColor.slice(0, 4)], [40, 120, 70, 255]);
    assert.deepEqual([...orm.slice(0, 4)], [255, 166, 51, 255]);
    assert.notEqual(normal[0], 128);
    assert.equal(normal[2], 255);
    destroyProceduralTerrainMaterial(owner);
    assert.equal(owner.closed, true);
});
test("AX-TER-042 rejects invalid resolutions without partial output", () => {
    const owner = compileProceduralTerrainMaterial(definition), channel = new Uint8Array(48 * 48 * 4);
    assert.throws(() => bakeProceduralTerrainMaterial(owner, 48, 0, channel, channel.slice(), channel.slice()), RangeError);
    assert.equal(channel.every(value => value === 0), true);
    destroyProceduralTerrainMaterial(owner);
});
