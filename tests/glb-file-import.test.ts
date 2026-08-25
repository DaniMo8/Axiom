import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { loadGlbFile } from "../src/assets/glb-scene.ts";
async function humanFile(name = "axiom_pool_workbench.glb", type = "model/gltf-binary"): Promise<File> {
    const bytes = await readFile("assets/workbench/axiom_pool_workbench.glb");
    return new File([bytes], name, { type });
}
function decodedSize(bytes: Uint8Array, mime: string) {
    if (mime === "image/png") {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        return { width: view.getUint32(16), height: view.getUint32(20) };
    }
    let offset = 2;
    while (offset < bytes.length) {
        while (bytes[offset] === 0xff)
            offset += 1;
        const marker = bytes[offset++]!;
        const length = (bytes[offset]! << 8) | bytes[offset + 1]!;
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
            return { height: (bytes[offset + 3]! << 8) | bytes[offset + 4]!, width: (bytes[offset + 5]! << 8) | bytes[offset + 6]! };
        offset += length;
    }
    throw new Error("test image dimensions missing");
}
test("AST-011 loads valid local GLB ownership with portable MIME values", async () => {
    for (const type of ["model/gltf-binary", "application/octet-stream", ""]) {
        const loaded = await loadGlbFile(await humanFile("AXIOM-POOL-WORKBENCH.GLB", type), async (bytes, mime) => decodedSize(bytes, mime));
        assert.equal(loaded.primitiveCount, 252);
        assert.equal(loaded.decodedImages.length, 6);
        assert.match(loaded.animations[0]!.name, /^Quaternius_(?:Dive|GetOut|Idle|Swim|Walk)/u);
    }
});
test("AST-011 rejects metadata before file acquisition", async () => {
    await assert.rejects(() => loadGlbFile(new File([], "empty.glb")), RangeError);
    await assert.rejects(() => loadGlbFile(new File([new Uint8Array(20)], "human.txt")), /\.glb/);
    await assert.rejects(() => loadGlbFile(new File([new Uint8Array(20)], "human.glb", { type: "text/plain" })), /MIME/);
});
test("AST-011 detects length races and closes partial image decodes", async () => {
    const source = await humanFile();
    class ChangedFile extends File {
        override async arrayBuffer() { return new ArrayBuffer(this.size - 4); }
    }
    const changed = new ChangedFile([await source.arrayBuffer()], "changed.glb", { type: "model/gltf-binary" });
    await assert.rejects(() => loadGlbFile(changed), /length changed/);
    let decoded = 0, closed = 0;
    await assert.rejects(() => loadGlbFile(source, async (bytes, mime) => {
        if (++decoded === 2)
            throw new Error("decode failed");
        return { ...decodedSize(bytes, mime), close: () => { closed += 1; } };
    }), /decode failed/);
    assert.equal(closed, 1);
});
