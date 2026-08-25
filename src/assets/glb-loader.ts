import type { DecodedGltfScene, DecodedSceneImage, EmbeddedSceneImage, SceneFetcher, SceneImageDecoder } from "./gltf-types.ts";
import { parseGlb } from "./glb-container.ts";
import { parseGltfScene } from "./gltf-parser.ts";
const MAX_FILE_BYTES = 268435456;
const MAX_IMAGE_DIMENSION = 16384;
const MAX_DECODED_IMAGE_PIXELS = 67108864;
async function defaultImageDecoder(bytes: Uint8Array, mimeType: string): Promise<DecodedSceneImage> {
    const copy = bytes.slice().buffer;
    return createImageBitmap(new Blob([copy], { type: mimeType }), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
}
function inspectImageDimensions(bytes: Uint8Array, mimeType: string): Readonly<{
    width: number;
    height: number;
    pixels: number;
}> {
    let width = 0, height = 0;
    if (mimeType === "image/png") {
        if (bytes.length < 24 || bytes[0] !== 137 || bytes[1]
            !== 80 || bytes[2] !== 78 || bytes[3] !== 71 || bytes[4] !== 13 || bytes[5] !== 10 || bytes[6] !== 26 || bytes[7] !== 10 || bytes[8]
            !== 0 || bytes[9] !== 0 || bytes[10] !== 0 || bytes[11] !== 13 || bytes[12] !== 73 || bytes[13] !== 72 || bytes[14] !== 68 || bytes[15] !== 82)
            throw new TypeError("invalid PNG header");
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        width = view.getUint32(16);
        height = view.getUint32(20);
    }
    else if (mimeType === "image/jpeg") {
        if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8)
            throw new TypeError("invalid JPEG header");
        let offset = 2;
        while (offset < bytes.length) {
            while (offset < bytes.length && bytes[offset] === 0xff)
                offset += 1;
            if (offset >= bytes.length)
                break;
            const marker = bytes[offset++]!;
            if (marker === 0xd9 || marker === 0xda)
                break;
            if (marker === 0x01 || marker >= 0xd0 && marker <= 0xd7)
                continue;
            if (offset + 2 > bytes.length)
                throw new TypeError("truncated JPEG segment");
            const length = (bytes[offset]! << 8) | bytes[offset + 1]!;
            if (length < 2 || offset + length > bytes.length)
                throw new TypeError("invalid JPEG segment");
            const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
            if (sof) {
                if (length < 7)
                    throw new TypeError("invalid JPEG frame");
                height = (bytes[offset + 3]! << 8) | bytes[offset + 4]!;
                width = (bytes[offset + 5]! << 8) | bytes[offset + 6]!;
                break;
            }
            offset += length;
        }
        if (width === 0 || height === 0)
            throw new TypeError("JPEG frame dimensions are missing");
    }
    else
        throw new TypeError("unsupported image MIME type");
    const pixels = width * height;
    if (!Number.isSafeInteger(pixels)
        || width < 1 || height < 1 || width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || pixels > MAX_DECODED_IMAGE_PIXELS)
        throw new RangeError("decoded image dimensions exceed limit");
    return Object.freeze({ width, height, pixels });
}
async function decodeSceneImages(images: readonly EmbeddedSceneImage[], decoder: SceneImageDecoder): Promise<DecodedSceneImage[]> {
    const decoded: DecodedSceneImage[] = [];
    let pixels = 0;
    try {
        for (const image of images) {
            const dimensions = inspectImageDimensions(image.bytes, image.mimeType);
            if (pixels + dimensions.pixels > MAX_DECODED_IMAGE_PIXELS)
                throw new RangeError("scene decoded image pixels exceed limit");
            const owner = await decoder(image.bytes, image.mimeType);
            if (!Number.isInteger(owner.width) || !Number.isInteger(owner.height) || owner.width !== dimensions.width || owner.height !== dimensions.height) {
                owner.close?.();
                throw new RangeError("decoded image dimensions do not match header");
            }
            decoded.push(owner);
            pixels += dimensions.pixels;
        }
    }
    catch (error) {
        for (const image of decoded)
            image.close?.();
        throw error;
    }
    return decoded;
}
async function readBoundedResponse(response: Response): Promise<ArrayBuffer> {
    const declared = response.headers.get("content-length");
    if (declared !== null && Number(declared) > MAX_FILE_BYTES)
        throw new RangeError("GLB response exceeds 256 MiB");
    if (response.body === null) {
        const source = await response.arrayBuffer();
        if (source.byteLength > MAX_FILE_BYTES)
            throw new RangeError("GLB response exceeds 256 MiB");
        return source;
    }
    const reader = response.body.getReader(), chunks: Uint8Array<ArrayBuffer>[] = [];
    let length = 0;
    try {
        while (true) {
            const result = await reader.read();
            if (result.done)
                break;
            const chunk = result.value;
            if (length + chunk.byteLength > MAX_FILE_BYTES) {
                await reader.cancel("GLB response exceeds limit");
                throw new RangeError("GLB response exceeds 256 MiB");
            }
            chunks.push(chunk.slice());
            length += chunk.byteLength;
        }
    }
    finally {
        reader.releaseLock();
    }
    const output = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
        output.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return output.buffer;
}
/** AX-AST-006 */
export async function loadGlbScene(url: string, fetcher: SceneFetcher = fetch, decoder: SceneImageDecoder = defaultImageDecoder): Promise<DecodedGltfScene> {
    if (typeof url !== "string" || url.length < 1 || url.length > 2048 || /^(?:data|javascript|file|blob):/iu.test(url))
        throw new RangeError("invalid GLB URL");
    const response = await fetcher(url, { credentials: "same-origin" });
    if (!response.ok)
        throw new Error(`GLB request failed with status ${response.status}`);
    const source = await readBoundedResponse(response);
    const container = parseGlb(source);
    const scene = parseGltfScene(container.document, container.binary);
    const decodedImages = await decodeSceneImages(scene.images, decoder);
    return { ...scene, decodedImages };
}
/** AX-AST-011 */
export async function loadGlbFile(file: File, decoder: SceneImageDecoder = defaultImageDecoder): Promise<DecodedGltfScene> {
    if (!(file instanceof File) || file.name.length < 1 || file.name.length > 255 || !file.name.toLowerCase().endsWith(".glb"))
        throw new TypeError("local asset must be a named .glb File");
    if (!Number.isInteger(file.size) || file.size < 20 || file.size > MAX_FILE_BYTES)
        throw new RangeError("local GLB file size is invalid");
    if (file.type !== "" && file.type !== "model/gltf-binary" && file.type !== "application/octet-stream")
        throw new TypeError("local GLB file MIME type is unsupported");
    const source = await file.arrayBuffer();
    if (source.byteLength !== file.size || source.byteLength > MAX_FILE_BYTES)
        throw new RangeError("local GLB file length changed while reading");
    const container
    = parseGlb(source), scene = parseGltfScene(container.document, container.binary), decodedImages = await decodeSceneImages(scene.images, decoder);
    return { ...scene, decodedImages };
}
