import type { AssetCatalogKind } from "./asset-catalog.ts";

export interface AssetSourceImportDescription {
    readonly kind: AssetCatalogKind;
    readonly format: "glb" | "gltf" | "png" | "jpeg" | "webp" | "wav" | "mp3" | "ogg";
    readonly displayName: string;
    readonly recipeHash: string;
    readonly preview: "model-runtime" | "stored-source";
}
const recipes = Object.freeze({
    glb: "bd8244e4a2c09227539ab170ff7b56c20b8790b24627fe82326a08b480186da3",
    gltf: "8b7a3b39b307146b91d831c07d9f8c344a15d292f986c29e71fda5b70b7e69fb",
    image: "c2a6b03f190dfb121d06460f8c664d3548c172c4ce40a4a687f5afcd633e66fb",
    audio: "882b70d5366dc7f5307a86f80fc79d784450414427bbd2a7bd3f12d52407a80e",
});
function has(bytes: Uint8Array, offset: number, values: readonly number[]): boolean {
    return values.every((value, index) => bytes[offset + index] === value);
}
function ascii(bytes: Uint8Array, offset: number, value: string): boolean {
    return [...value].every((character, index) => bytes[offset + index] === character.charCodeAt(0));
}
function validateGltf(bytes: Uint8Array): void {
    let value: unknown;
    try { value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
    catch { throw new TypeError("glTF source must be valid UTF-8 JSON"); }
    if (value === null || typeof value !== "object" || Array.isArray(value)) throw new TypeError("glTF root is invalid");
    const root = value as Record<string, unknown>, asset = root["asset"] as Record<string, unknown> | undefined;
    if (asset === undefined || typeof asset !== "object" || typeof asset["version"] !== "string"
        || !asset["version"].startsWith("2.")) throw new TypeError("glTF 2 asset metadata is required");
    for (const collection of [root["buffers"], root["images"]]) {
        if (collection === undefined) continue;
        if (!Array.isArray(collection) || collection.length > 4096) throw new RangeError("glTF resources are invalid");
        for (const resource of collection) {
            if (resource !== null && typeof resource === "object") {
                const uri = (resource as Record<string, unknown>)["uri"];
                if (typeof uri === "string" && !uri.startsWith("data:"))
                    throw new TypeError("glTF import currently requires embedded data resources");
            }
        }
    }
}
/** AX-AST-144 */
export function describeAssetSourceImport(name: string, mime: string, bytes: Uint8Array): AssetSourceImportDescription {
    if (typeof name !== "string" || name.length < 5 || name.length > 255 || typeof mime !== "string"
        || !(bytes instanceof Uint8Array) || bytes.byteLength < 4 || bytes.byteLength > 268435456)
        throw new TypeError("Asset source input is invalid");
    const lower = name.toLowerCase(), dot = lower.lastIndexOf("."), extension = dot < 0 ? "" : lower.slice(dot + 1);
    let format: AssetSourceImportDescription["format"], kind: AssetCatalogKind;
    if (extension === "glb" && ascii(bytes, 0, "glTF")) { format = "glb"; kind = "model"; }
    else if (extension === "gltf") { validateGltf(bytes); format = "gltf"; kind = "model"; }
    else if (extension === "png" && has(bytes, 0, [137, 80, 78, 71, 13, 10, 26, 10])) { format = "png"; kind = "image"; }
    else if (["jpg", "jpeg"].includes(extension) && has(bytes, 0, [255, 216, 255])) { format = "jpeg"; kind = "image"; }
    else if (extension === "webp" && ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WEBP")) { format = "webp"; kind = "image"; }
    else if (extension === "wav" && ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WAVE")) { format = "wav"; kind = "audio"; }
    else if (extension === "ogg" && ascii(bytes, 0, "OggS")) { format = "ogg"; kind = "audio"; }
    else if (extension === "mp3" && (ascii(bytes, 0, "ID3") || bytes[0] === 255 && (bytes[1]! & 224) === 224)) { format = "mp3"; kind = "audio"; }
    else throw new TypeError("Unsupported or mismatched Asset source format");
    const acceptedMime = mime === "" || mime === "application/octet-stream" || kind === "image" && mime.startsWith("image/")
        || kind === "audio" && mime.startsWith("audio/") || format === "glb" && mime === "model/gltf-binary"
        || format === "gltf" && (mime === "model/gltf+json" || mime === "application/json");
    if (!acceptedMime) throw new TypeError("Asset source MIME does not match its content");
    return Object.freeze({ kind, format, displayName: name.slice(0, dot).normalize("NFC").trim().slice(0, 128),
        recipeHash: format === "glb" ? recipes.glb : format === "gltf" ? recipes.gltf : recipes[kind as "audio" | "image"],
        preview: format === "glb" ? "model-runtime" : "stored-source" });
}
