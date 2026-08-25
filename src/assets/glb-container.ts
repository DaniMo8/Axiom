import type { GlbContainer, JsonObject } from "./gltf-types.ts";
const MAX_FILE_BYTES = 268435456;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;
function containerObject(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function containerArray(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
/** AX-AST-004 */
export function parseGlb(source: ArrayBuffer): GlbContainer {
    if (!(source instanceof ArrayBuffer))
        throw new TypeError("GLB source must be an ArrayBuffer");
    if (source.byteLength < 20 || source.byteLength > MAX_FILE_BYTES || source.byteLength % 4 !== 0)
        throw new RangeError("GLB size is invalid");
    const view = new DataView(source);
    if (view.getUint32(0, true) !== 0x46546c67)
        throw new Error("unsupported GLB magic");
    if (view.getUint32(4, true) !== 2)
        throw new Error("unsupported GLB version");
    if (view.getUint32(8, true) !== source.byteLength)
        throw new RangeError("GLB declared length does not match response");
    let offset = 12;
    let jsonBytes: Uint8Array | null = null;
    let binaryBytes: Uint8Array | null = null;
    while (offset < source.byteLength) {
        if (offset + 8 > source.byteLength)
            throw new RangeError("truncated GLB chunk header");
        const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true), end = offset + 8 + length;
        if (length % 4 !== 0 || end > source.byteLength)
            throw new RangeError("invalid GLB chunk bounds");
        const bytes = new Uint8Array(source, offset + 8, length);
        if (jsonBytes === null) {
            if (type !== JSON_CHUNK)
                throw new Error("GLB JSON chunk must be first");
            jsonBytes = bytes;
        }
        else if (type === BIN_CHUNK && binaryBytes === null)
            binaryBytes = bytes;
        else
            throw new Error("unsupported GLB chunk structure");
        offset = end;
    }
    if (jsonBytes === null)
        throw new Error("GLB JSON chunk is missing");
    let parsed: unknown;
    try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(jsonBytes).replace(/[\u0000\u0020]+$/u, ""));
    }
    catch {
        throw new TypeError("GLB JSON chunk is invalid");
    }
    const document = containerObject(parsed, "GLB JSON root"), buffers = containerArray(document["buffers"], "buffers");
    if (buffers.length !== 1)
        throw new Error("unsupported GLB buffer count");
    const declared = containerObject(buffers[0], "buffer 0")["byteLength"];
    if (!Number.isInteger(declared) || typeof declared !== "number" || declared < 1 || declared > MAX_FILE_BYTES)
        throw new RangeError("GLB buffer length is invalid");
    if (binaryBytes === null || declared > binaryBytes.byteLength || binaryBytes.byteLength - declared > 3)
        throw new RangeError("GLB BIN chunk length is invalid");
    return { document, binary: binaryBytes.slice(0, declared).buffer };
}
