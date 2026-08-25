import assert from "node:assert/strict";
import test from "node:test";
import { copyGltfFloatAccessor, readGltfAccessor, validateGltfAccessorUsage } from "../src/assets/gltf-accessor.ts";
import type { JsonObject } from "../src/assets/gltf-types.ts";
function fixture(componentType = 5126, type = "VEC3", count = 2, byteLength = 32, target: number | null = 34962): JsonObject {
    return {
        accessors: [{ bufferView: 0, componentType, count, type }],
        bufferViews: [{ buffer: 0, byteLength, ...(target === null ? {} : { target }) }],
    };
}
test("AX-AST-012 reads bounded vertex, index, animation, and inverse-bind accessors", () => {
    const binary = new ArrayBuffer(128);
    assert.deepEqual(readGltfAccessor(fixture(), binary, 0, ["VEC3"], "vertex"), {
        view: new DataView(binary), start: 0, stride: 12, count: 2, componentType: 5126,
        components: 3, normalized: false, target: 34962,
    });
    assert.equal(readGltfAccessor(fixture(5123, "SCALAR", 3, 6, 34963), binary, 0, ["SCALAR"], "index").stride, 2);
    assert.equal(readGltfAccessor(fixture(5126, "SCALAR", 2, 8, null), binary, 0, ["SCALAR"], "animation").components, 1);
    assert.equal(readGltfAccessor(fixture(5126, "MAT4", 1, 64, null), binary, 0, ["MAT4"], "inverseBind").components, 16);
});
test("AX-AST-012 accepts legal normalized and interleaved storage", () => {
    const document = fixture(5121, "VEC4", 2, 24);
    (document["accessors"] as JsonObject[])[0]!["normalized"] = true;
    (document["bufferViews"] as JsonObject[])[0]!["byteStride"] = 12;
    const result = readGltfAccessor(document, new ArrayBuffer(24), 0, ["VEC4"], "vertex");
    assert.equal(result.normalized, true);
    assert.equal(result.stride, 12);
});
test("AX-AST-012 rejects malformed bounds, alignment, stride, target, shape, and normalization", () => {
    const binary = new ArrayBuffer(64);
    const cases: Array<() => unknown> = [
        () => readGltfAccessor(fixture(), binary, 1, ["VEC3"], "vertex"),
        () => readGltfAccessor(fixture(5126, "VEC2"), binary, 0, ["VEC3"], "vertex"),
        () => readGltfAccessor(fixture(5122), binary, 0, ["VEC3"], "vertex"),
        () => readGltfAccessor(fixture(5126, "VEC3", 3, 24), binary, 0, ["VEC3"], "vertex"),
    ];
    const sparse = fixture();
    (sparse["accessors"] as JsonObject[])[0]!["sparse"] = {};
    cases.push(() => readGltfAccessor(sparse, binary, 0, ["VEC3"], "vertex"));
    const offset = fixture();
    (offset["accessors"] as JsonObject[])[0]!["byteOffset"] = 2;
    cases.push(() => readGltfAccessor(offset, binary, 0, ["VEC3"], "vertex"));
    const stride = fixture();
    (stride["bufferViews"] as JsonObject[])[0]!["byteStride"] = 16;
    cases.push(() => readGltfAccessor(stride, binary, 0, ["VEC3"], "animation"));
    const target = fixture();
    (target["bufferViews"] as JsonObject[])[0]!["target"] = 34963;
    cases.push(() => readGltfAccessor(target, binary, 0, ["VEC3"], "vertex"));
    const normalized = fixture(5126);
    (normalized["accessors"] as JsonObject[])[0]!["normalized"] = true;
    cases.push(() => readGltfAccessor(normalized, binary, 0, ["VEC3"], "vertex"));
    for (const operation of cases)
        assert.throws(operation);
});
test("AX-AST-013 returns owned finite FLOAT values without mutating source", () => {
    const binary = new ArrayBuffer(24);
    new Float32Array(binary).set([1, 2, 3, 4, 5, 6]);
    const source = readGltfAccessor(fixture(5126, "VEC3", 2, 24), binary, 0, ["VEC3"], "vertex");
    const output = copyGltfFloatAccessor(source);
    assert.deepEqual([...output], [1, 2, 3, 4, 5, 6]);
    output[0] = 99;
    assert.equal(new Float32Array(binary)[0], 1);
    new Float32Array(binary)[1] = Number.NaN;
    assert.throws(() => copyGltfFloatAccessor(source), /finite/);
    assert.throws(() => copyGltfFloatAccessor(readGltfAccessor(fixture(5123, "VEC2", 2, 8), binary, 0, ["VEC2"], "vertex")), /FLOAT/);
});
test("AX-AST-014 permits same-role sharing and rejects accessor, view, and image role conflicts", () => {
    const sameRole: JsonObject = {
        accessors: [{ bufferView: 0 }, { bufferView: 0 }, { bufferView: 1 }], bufferViews: [{}, {}],
        meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
    };
    validateGltfAccessorUsage(sameRole);
    const accessorConflict: JsonObject = {
        accessors: [{ bufferView: 0 }], bufferViews: [{}],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 0 }] }],
    };
    assert.throws(() => validateGltfAccessorUsage(accessorConflict), /accessor/);
    const imageConflict: JsonObject = {
        accessors: [{ bufferView: 0 }, { bufferView: 1 }], bufferViews: [{}, {}],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }], images: [{ bufferView: 0 }],
    };
    assert.throws(() => validateGltfAccessorUsage(imageConflict));
});
