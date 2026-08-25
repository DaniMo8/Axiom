import type { EmbeddedSceneImage, GltfImageData, JsonObject } from "./gltf-types.ts";
function imageObject(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function imageArray(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
function imageIndex(value: unknown, length: number, label: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= length)
        throw new RangeError(`${label} is out of range`);
    return value;
}
function imageFinite(value: unknown, fallback: number, minimum: number, maximum: number, label: string): number {
    const result = value === undefined ? fallback : value;
    if (typeof result !== "number" || !Number.isFinite(result) || result < minimum || result > maximum)
        throw new RangeError(`${label} is invalid`);
    return result;
}
/** AX-AST-016 */
export function parseGltfImageData(document: JsonObject, binary: ArrayBuffer): GltfImageData {
    if (!(binary instanceof ArrayBuffer) || binary.byteLength < 1 || binary.byteLength > 268435456)
        throw new RangeError("image binary is invalid");
    const imageSource = document["images"] === undefined ? [] : imageArray(document["images"], "images");
    if (imageSource.length > 65535)
        throw new RangeError("too many images");
    const views = imageArray(document["bufferViews"], "bufferViews");
    const images: EmbeddedSceneImage[] = imageSource.map((entry) => {
        const image = imageObject(entry, "image");
        if (image["uri"] !== undefined)
            throw new Error("unsupported external image URI");
        const mimeType = image["mimeType"];
        if (mimeType !== "image/jpeg" && mimeType !== "image/png")
            throw new Error("unsupported embedded image MIME type");
        const view = imageObject(views[imageIndex(image["bufferView"], views.length, "image bufferView")], "image bufferView");
        if (view["byteStride"] !== undefined)
            throw new Error("image bufferView must not use byteStride");
        const offset = imageFinite(view["byteOffset"], 0, 0, binary.byteLength, "image offset");
        const length = imageFinite(view["byteLength"], 0, 1, binary.byteLength, "image length");
        if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || view["buffer"] !== 0 || offset + length > binary.byteLength)
            throw new RangeError("image exceeds binary buffer");
        return { mimeType, bytes: new Uint8Array(binary, offset, length) };
    });
    return { images };
}
