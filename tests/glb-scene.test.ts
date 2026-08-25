import test from "node:test";
import assert from "node:assert/strict";
import { loadGlbScene, parseGlb, parseGltfScene } from "../src/assets/glb-scene.ts";
function fixture() {
    const binary = new ArrayBuffer(128), view = new DataView(binary);
    [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((v, i) => view.setFloat32(i * 4, v, true));
    [0, 0, 1, 0, 0, 1, 0, 0, 1].forEach((v, i) => view.setFloat32(36 + i * 4, v, true));
    [0, 0, 1, 0, 0, 1].forEach((v, i) => view.setFloat32(72 + i * 4, v, true));
    [0, 1, 2].forEach((v, i) => view.setUint16(96 + i * 2, v, true));
    new Uint8Array(binary, 104, 24).set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 2, 0, 0, 0, 2]);
    const document = { asset: { version: "2.0" }, buffers: [{ byteLength: 128 }], bufferViews: [{ buffer: 0, byteLength: 36 }, {
                buffer: 0, byteOffset: 36, byteLength: 36
            }, { buffer: 0, byteOffset: 72, byteLength: 24 }, { buffer: 0, byteOffset: 96, byteLength: 6 }, { buffer: 0,
                byteOffset: 104, byteLength: 24 }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1,
                    0] }, { bufferView: 1, componentType: 5126, count: 3, type:
                    "VEC3" }, { bufferView: 2, componentType: 5126, count: 3, type: "VEC2" }, { bufferView: 3, componentType: 5123, count: 3, type:
                    "SCALAR" }], images: [{ bufferView: 4, mimeType: "image/png" }], textures: [{ source: 0 }], materials: [{ pbrMetallicRoughness:
                    { baseColorFactor: [.5, .6, .7, 1], baseColorTexture: { index: 0 } } }], meshes: [{ primitives: [{ attributes: {
                            POSITION: 0, NORMAL: 1, TEXCOORD_0: 2
                        },
                        indices: 3, material: 0 }, { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }], nodes: [{
                mesh: 0, children: [1], translation: [1, 0, 0]
            }, { mesh: 0, translation: [0, 2, 0] }], scenes: [{ nodes: [0] }], scene: 0 };
    return { document, binary };
}
function makeGlb(document: object, binary: ArrayBuffer): ArrayBuffer {
    const encoder = new TextEncoder(), raw = encoder.encode(JSON.stringify(document)), jsonLength = (raw.length + 3) & ~3, binLength = (binary.byteLength + 3)
        & ~3, total = 12 + 8 + jsonLength + 8 + binLength, output = new ArrayBuffer(total), view = new DataView(output), bytes = new Uint8Array(output);
    view.setUint32(0, 0x46546c67, true);
    view.setUint32(4, 2, true);
    view.setUint32(8, total, true);
    view.setUint32(12, jsonLength, true);
    view.setUint32(16, 0x4e4f534a, true);
    bytes.fill(32, 20, 20 + jsonLength);
    bytes.set(raw, 20);
    const offset = 20 + jsonLength;
    view.setUint32(offset, binLength, true);
    view.setUint32(offset + 4, 0x004e4942, true);
    bytes.set(new Uint8Array(binary), offset + 8);
    return output;
}
test("AST-004 validates and separates canonical GLB chunks", () => {
    const f = fixture(), parsed = parseGlb(makeGlb(f.document, f.binary));
    assert.equal(parsed.binary.byteLength, 128);
    assert.equal((parsed.document["asset"] as {
        version: string;
    }).version, "2.0");
});
test("AST-004 rejects header, length, ordering, and JSON corruption", () => {
    const f = fixture(), valid = makeGlb(f.document, f.binary);
    for (const mutate of [(v: DataView) => v.setUint32(0, 0,
    true), (v: DataView) => v.setUint32(4, 1, true), (v: DataView) => v.setUint32(8, 20, true), (v: DataView) => v.setUint32(16, 0x004e4942, true)]) {
        const copy = valid.slice(0), view = new DataView(copy);
        mutate(view);
        assert.throws(() => parseGlb(copy));
    }
});
test("AST-005 parses multiple nodes and primitives with material/image indirection", () => {
    const f = fixture(), scene = parseGltfScene(f.document, f.binary);
    assert.equal(scene
        .nodes.length, 2);
    assert.equal(scene.nodes[1]!.parent, 0);
    assert.equal(scene.primitiveCount, 2);
    assert.equal(scene.meshes[0]!.primitives.length, 2);
    assert.equal(scene.materials[0]!.baseColorImage, 0);
    assert.deepEqual(Array.from(scene.images[0]!.bytes.subarray(0, 4)), [137, 80, 78, 71]);
});
test("AST-005 preserves core sampler, alpha, emissive, occlusion, and normal fields", () => {
    const f = fixture(), d: any = structuredClone(f.document);
    d.samplers = [{ magFilter: 9728, minFilter: 9984, wrapS: 33071, wrapT: 33648 }];
    d.textures[0].sampler = 0;
    Object.assign(d.materials[0], { alphaMode: "MASK", alphaCutoff: .25, emissiveFactor:
    [.1, .2, .3], emissiveTexture: { index: 0 }, occlusionTexture: { index: 0, strength: .4 }, normalTexture: { index: 0, scale: 2 } });
    const scene = parseGltfScene(d, f.binary), m = scene.materials[0]!;
    assert.deepEqual(scene.samplers?.[0], { magFilter: 9728, minFilter: 9984, wrapS: 33071,
        wrapT: 33648 });
    assert.equal(m.alphaMode, "MASK");
    assert.equal(m.alphaCutoff, .25);
    assert.equal(m.normalScale, 2);
    assert.equal(m.occlusionStrength, .4);
    assert.deepEqual(Array.from(m.emissiveFactor), Array.from(new Float32Array([.1, .2, .3])));
    assert.equal(m.emissiveImage, 0);
});
test("AST-005 rejects cycles, multiple parents, bad references, and index overflow", () => {
    const f = fixture();
    const cycle = structuredClone(f
        .document);
    cycle.nodes[1]!.children = [0];
    assert.throws(() => parseGltfScene(cycle, f.binary), /cycle|cyclic|multiple/);
    const bad = structuredClone(f
        .document);
    bad.meshes[0]!.primitives[0]!.material = 9;
    assert.throws(() => parseGltfScene(bad, f.binary), /material/);
    const corrupt = f.binary.slice(0);
    new DataView(corrupt).setUint16(96, 9, true);
    assert.throws(() => parseGltfScene(f.document, corrupt), /index exceeds/);
});
test("AST-005 enforces canonical normalization and bufferView target rules", () => {
    const f = fixture(), normalized = structuredClone(f.document);
    Object.assign(normalized.accessors[0]!, { normalized: true });
    assert.throws(() => parseGltfScene(normalized, f.binary), /normalized/);
    const wrongAttributeTarget = structuredClone(f.document);
    Object.assign(wrongAttributeTarget.bufferViews[0]!, { target: 34963 });
    assert.throws(() => parseGltfScene(wrongAttributeTarget, f.binary), /target/);
    const wrongIndexTarget = structuredClone(f.document);
    Object.assign(wrongIndexTarget.bufferViews[3]!, { target: 34962 });
    assert.throws(() => parseGltfScene(wrongIndexTarget, f.binary), /target/);
    const invalidTarget = structuredClone(f.document);
    Object.assign(invalidTarget.bufferViews[0]!, { target: 1 });
    assert.throws(() => parseGltfScene(invalidTarget, f.binary), /target/);
});
test("AST-005 deterministic 0xA711F00D conformance mutation corpus rejects without fixture mutation", () => {
    const seed = "0xA711F00D", cases: [
        string,
        (document: any, binary: ArrayBuffer) => void
    ][] = [
        ["fractional-view-offset", document => { document.bufferViews[0].byteOffset = .5; }],
        ["fractional-view-length", document => { document.bufferViews[0].byteLength = 35.5; }],
        ["fractional-accessor-offset", document => { document.accessors[0].byteOffset = .5; }],
        ["unsafe-accessor-count", document => { document.accessors[0].count = Number.MAX_SAFE_INTEGER; }],
        ["unsafe-view-offset", document => { document.bufferViews[0].byteOffset = Number.MAX_SAFE_INTEGER; }],
        ["index-stride", document => { document.bufferViews[3].byteStride = 4; }],
        ["accessor-role-reuse", document => { document.meshes[0].primitives[0].indices = 0; }],
        ["buffer-view-role-reuse", document => { document.images[0].bufferView = 0; }],
        ["vertex-four-byte-alignment", document => { document.bufferViews[2].byteOffset = 74; }],
        ["missing-position-bounds", document => { delete document.accessors[0].min; }],
        ["mismatched-position-bounds", document => { document.accessors[0].max = [2, 1, 0]; }],
        ["non-unit-normal", (_document, binary) => { new DataView(binary).setFloat32(36, 2, true); }],
        ["matrix-and-trs", document => { document.nodes[0].matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }],
        ["unsupported-attribute", document => { document.meshes[0].primitives[0].attributes.CUSTOM_0 = 0; }],
        ["invalid-alpha", document => { document.materials[0].alphaMode = "OTHER"; }],
        ["orphan-alpha-cutoff", document => { document.materials[0].alphaCutoff = .5; }],
        ["invalid-emissive", document => { document.materials[0].emissiveFactor = [2, 1, 1]; }],
        ["invalid-sampler", document => { document.samplers = [{ magFilter: 9987 }]; document.textures[0].sampler = 0; }],
        ["image-stride", document => { document.bufferViews[4].byteStride = 4; }],
    ];
    for (const [label, mutate] of cases) {
        const fixtureBefore = fixture(), document = structuredClone(fixtureBefore.document), binary = fixtureBefore.binary.slice(0);
        mutate(document, binary);
        assert.throws(() => parseGltfScene(document, binary), undefined, `${seed}:${label}`);
        const fresh = fixture();
        assert.deepEqual(fixtureBefore.document, fresh.document, `${seed}:${label}:fixture`);
        assert.deepEqual(new Uint8Array(fixtureBefore.binary), new Uint8Array(fresh.binary), `${seed}:${label}:binary`);
    }
});
test("AST-006 fetches once, decodes images, and closes partial decode failures", async () => {
    const f = fixture(), glb = makeGlb(f.document, f.binary);
    let options: RequestInit | undefined, closed = 0;
    const loaded = await loadGlbScene("./model.glb",
    async (_u, o) => { options = o; return new Response(glb); }, async () => ({ width: 2, height: 2, close: () => { closed += 1; } }));
    assert.equal(loaded.decodedImages.length, 1);
    assert.equal(options?.credentials, "same-origin");
    loaded.decodedImages[0]!
        .close?.();
    assert.equal(closed, 1);
    await assert.rejects(() => loadGlbScene("data:x", async () => new Response(glb)), RangeError);
});
test("AST-006 rejects image bombs before decode and closes decoded-size mismatch", async () => {
    const oversized = fixture();
    new DataView(oversized
        .binary).setUint32(120, 20000);
    let calls = 0;
    await assert.rejects(() => loadGlbScene("./oversized.glb", async () => new Response(makeGlb(oversized
        .document, oversized.binary)), async () => { calls += 1; return { width: 1, height: 1 }; }), /dimensions exceed/);
    assert.equal(calls, 0);
    const valid = fixture();
    let closed = 0;
    await assert.rejects(() => loadGlbScene("./mismatch.glb", async () => new Response(makeGlb(valid
        .document, valid.binary)), async () => ({ width: 1, height: 2, close: () => { closed += 1; } })), /do not match/);
    assert.equal(closed, 1);
});
test("AST-006 enforces cumulative decoded pixels and closes prior owners", async () => {
    const f = fixture(), document: any = structuredClone(f.document), view = new DataView(f.binary);
    view.setUint32(120, 8192);
    view.setUint32(124, 8192);
    document.images.push({ bufferView: 4, mimeType: "image/png" });
    let calls = 0, closed = 0;
    await assert.rejects(() => loadGlbScene("./cumulative.glb", async () => new Response(makeGlb(document, f.binary)), async () => {
        calls += 1;
        return {
            width: 8192, height: 8192, close: () => { closed += 1; }
        };
    }), /scene decoded image pixels/);
    assert.equal(calls, 1);
    assert.equal(closed, 1);
});
