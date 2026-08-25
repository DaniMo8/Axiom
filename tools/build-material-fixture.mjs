import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import { isAbsolute, relative, resolve, sep } from "node:path";
function inside(root,
path) { const value = relative(root, path); return value === "" || !value.startsWith(`..${sep}`) && value !== ".." && !isAbsolute(value); }
function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit += 1)
            crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
    const name = Buffer.from(type, "ascii"), output = Buffer.alloc(12 + data.length);
    output.writeUInt32BE(data.length, 0);
    name.copy(output, 4);
    data.copy(output, 8);
    output.writeUInt32BE(crc32(output.subarray(4, 8 + data.length)), 8 + data.length);
    return output;
}
function png(width, height, pixels) {
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header
        .writeUInt32BE(height, 4);
    header[8] = 8;
    header[9] = 6;
    const rows = Buffer.alloc(height * (1 + width * 4));
    for (let y = 0; y < height; y += 1) {
        const source = y * width * 4, target = y * (1 + width * 4);
        rows[target] = 0;
        Buffer.from(pixels.buffer, pixels.byteOffset + source, width * 4).copy(rows, target + 1);
    }
    return Buffer.concat([signature, pngChunk("IHDR", header), pngChunk("IDAT", deflateSync(rows, { level: 9 })), pngChunk("IEND", Buffer.alloc(0))]);
}
function align4(value) { return (value + 3) & ~3; }
/** AX-TOOL-FIX-001 */
export async function buildMaterialFixture(workspace, outputPath) {
    if (typeof workspace !== "string" || workspace.length < 1 || typeof outputPath !== "string" || outputPath.length < 1)
        throw new TypeError("material fixture paths are invalid");
    const root = resolve(workspace), output = resolve(root, outputPath);
    if (!inside(root, output))
        throw new RangeError("material fixture output escapes workspace");
    const vertices
    = new Float32Array([-.35, -.35, 0, 0, 0, 1, 0, 0, .35, -.35, 0, 0, 0, 1, 1, 0, .35, .35, 0, 0, 0, 1, 1, 1, -.35, .35, 0, 0, 0, 1, 0, 1]),
    indices = new Uint16Array([0, 1, 2, 0, 2, 3]), normal = png(1, 1, new Uint8Array([128, 128, 255, 255])), occlusion = png(1, 1, new Uint8Array([64,
        64, 64, 255])), parts = [Buffer.from(vertices.buffer), Buffer.from(indices.buffer), normal, occlusion], offsets = [], chunks = [];
    let length = 0;
    for (const part of parts) {
        const aligned = align4(length);
        if (aligned > length)
            chunks.push(Buffer.alloc(aligned - length));
        offsets.push(aligned);
        chunks.push(part);
        length = aligned + part.length;
    }
    const binaryLength = align4(length);
    if (binaryLength > length)
        chunks.push(Buffer.alloc(binaryLength - length));
    const binary = Buffer.concat(chunks, binaryLength), sampler = { magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 };
    const document = { asset: { version: "2.0", generator: "Axiom AX-TOOL-FIX-001" }, buffers:
    [{ byteLength: binary.length }], bufferViews: [{ buffer: 0, byteOffset: offsets[0], byteLength: vertices.byteLength, target: 34962, byteStride:
    32 }, { buffer: 0, byteOffset: offsets[1], byteLength: indices.byteLength, target: 34963 }, { buffer: 0, byteOffset: offsets[2], byteLength: normal
                    .length }, { buffer: 0, byteOffset:
                    offsets[3], byteLength: occlusion.length }], accessors: [{ bufferView: 0, componentType: 5126, count: 4, type: "VEC3", byteOffset:
                    0, min: [-.35, -.35, 0], max: [.35, .35, 0] }, { bufferView: 0, componentType: 5126, count: 4, type: "VEC3", byteOffset: 12 },
            { bufferView: 0, componentType: 5126, count: 4, type: "VEC2", byteOffset: 24 }, { bufferView: 1, componentType: 5123, count: 6, type: "SCALAR" }],
        images: [{ bufferView: 2, mimeType: "image/png" }, { bufferView: 3, mimeType: "image/png" }], samplers: [sampler, sampler], textures: [{ source: 0,
                sampler: 0 }, { source: 1, sampler:
                1 }], materials: [{ name: "Opaque red", pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1], metallicFactor: 0, roughnessFactor:
                1 } }, { name: "Masked green rejected", alphaMode: "MASK", alphaCutoff: .5, pbrMetallicRoughness: { baseColorFactor: [0,
                        1, 0, .25], metallicFactor:
                        0, roughnessFactor: 1 } }, { name: "Blended blue", alphaMode: "BLEND", pbrMetallicRoughness: { baseColorFactor: [0, 0,
                        1, .5], metallicFactor: 0, roughnessFactor: 1 } }, { name: "Magenta emissive",
                emissiveFactor: [1, 0, 1], pbrMetallicRoughness: { baseColorFactor: [0, 0, 0, 1], metallicFactor: 0, roughnessFactor:
                1 } }, { name: "Normal occlusion", normalTexture: { index: 0, scale: 2 }, occlusionTexture: { index: 1, strength: .5 },
                pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } }], meshes: Array.from({
            length: 5
        }, (_, material) => ({ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material }] })),
        nodes: Array.from({ length: 5 }, (_, mesh) => ({ mesh, translation: [(mesh - 2) * .45, 0, 0] })), scenes: [{ nodes: [0, 1, 2, 3, 4] }], scene: 0 };
    const rawJson = Buffer.from(JSON
        .stringify(document), "utf8"), jsonLength = align4(rawJson.length), total = 12 + 8 + jsonLength + 8 + binary.length, glb = Buffer.alloc(total);
    glb.writeUInt32LE(0x46546c67, 0);
    glb.writeUInt32LE(2, 4);
    glb.writeUInt32LE(total, 8);
    glb.writeUInt32LE(jsonLength, 12);
    glb.writeUInt32LE(0x4e4f534a, 16);
    glb.fill(32, 20, 20 + jsonLength);
    rawJson.copy(glb, 20);
    const binHeader = 20 + jsonLength;
    glb.writeUInt32LE(binary.length, binHeader);
    glb.writeUInt32LE(0x004e4942, binHeader + 4);
    binary.copy(glb, binHeader + 8);
    const sha256 = createHash("sha256").update(glb).digest("hex");
    await writeFile(output, glb);
    return { bytes: glb.byteLength, sha256 };
}
if (import.meta.url === new URL(`file:///${process.argv[1]?.replaceAll("\\", "/")}`).href)
    console.log(JSON.stringify(await buildMaterialFixture(process.cwd(), "material-fixture.glb")));
