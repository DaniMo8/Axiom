import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseGlb } from "../src/assets/glb-container.ts";
import { parseGltfMaterialData } from "../src/assets/gltf-material.ts";
import { parseGltfMeshData, validateSkinnedPrimitiveAttributes } from "../src/assets/gltf-mesh.ts";
import type { JsonObject } from "../src/assets/gltf-types.ts";
async function animationFixture(): Promise<{
    document: JsonObject;
    binary: ArrayBuffer;
}> {
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    return parseGlb(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}
test("AX-AST-017 independently decodes the real animation mesh with bounded owned geometry", async () => {
    const { document, binary } = await animationFixture();
    const materials = parseGltfMaterialData(document).materials;
    const data = parseGltfMeshData(document, binary, materials.length);
    assert.ok(data.meshes.length > 0);
    assert.ok(data.primitiveCount > 0);
    for (const mesh of data.meshes)
        for (const primitive of mesh.primitives) {
            assert.ok(primitive.vertices.length > 0 && primitive.vertices.length % 8 === 0);
            assert.ok(primitive.indices.length >= 3 && primitive.indices.length % 3 === 0);
            assert.ok(Number.isFinite(primitive.boundingRadius) && primitive.boundingRadius >= 0);
        }
});
test("AX-AST-010 independently normalizes the real asset four-influence ownership", async () => {
    const { document, binary } = await animationFixture();
    const primitive = (document["meshes"] as JsonObject[]).flatMap(mesh => mesh["primitives"] as JsonObject[])
        .find(value => Object.hasOwn(value["attributes"] as JsonObject, "JOINTS_0"))!;
    const attributes = primitive["attributes"] as JsonObject;
    const positionAccessor = (document["accessors"] as JsonObject[])[attributes["POSITION"] as number]!;
    const skin = validateSkinnedPrimitiveAttributes(document, binary, attributes, positionAccessor["count"] as number);
    for (let vertex = 0; vertex < Math.min(64, skin.weights.length / 4); vertex += 1) {
        let sum = 0;
        for (let component = 0; component < 4; component += 1)
            sum += skin.weights[vertex * 4 + component]!;
        assert.ok(Math.abs(sum - 1) < 1e-5);
    }
});
test("AX-AST-017 validates and ignores additional standard UV sets", async () => {
    const { document, binary } = await animationFixture(), meshes = document["meshes"] as JsonObject[];
    const primitive = (meshes[0]!["primitives"] as JsonObject[])[0]!, attributes = primitive["attributes"] as JsonObject;
    attributes["TEXCOORD_1"] = attributes["TEXCOORD_0"];
    const data = parseGltfMeshData(document, binary, parseGltfMaterialData(document).materials.length);
    assert.ok(data.primitiveCount > 0);
});
test("AX-AST-017 rejects mode, declared bounds, material, index, and semantic corruption", async () => {
    const mutations: Array<(document: JsonObject) => void> = [
        document => { (((document["meshes"] as JsonObject[])[0]!["primitives"] as JsonObject[])[0]!)["mode"] = 1; },
        document => {
            const primitive = ((document["meshes"] as JsonObject[])[0]!["primitives"] as JsonObject[])[0]!;
            const position = (primitive["attributes"] as JsonObject)["POSITION"] as number;
            ((document["accessors"] as JsonObject[])[position]!)["min"] = [999, 999, 999];
        },
        document => { (((document["meshes"] as JsonObject[])[0]!["primitives"] as JsonObject[])[0]!)["material"] = 65535; },
        document => {
            const primitive = ((document["meshes"] as JsonObject[])[0]!["primitives"] as JsonObject[])[0]!, attributes = primitive["attributes"] as JsonObject;
            attributes["COLOR_0"] = primitive["indices"];
        },
    ];
    for (const mutate of mutations) {
        const { document, binary } = await animationFixture();
        mutate(document);
        assert.throws(() => parseGltfMeshData(document, binary, parseGltfMaterialData(document).materials.length));
    }
});
