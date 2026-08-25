import type { GltfMaterialData, JsonObject, SceneMaterial, SceneTextureSampler } from "./gltf-types.ts";
function materialObject(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function materialArray(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
function materialIndex(value: unknown, length: number, label: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= length)
        throw new RangeError(`${label} is out of range`);
    return value;
}
function materialFinite(value: unknown, fallback: number, minimum: number, maximum: number, label: string): number {
    const result = value === undefined ? fallback : value;
    if (typeof result !== "number" || !Number.isFinite(result) || result < minimum || result > maximum)
        throw new RangeError(`${label} is invalid`);
    return result;
}
function materialTextureImage(document: JsonObject, textureValue: unknown): {
    image: number;
    sampler: number;
} {
    if (textureValue === undefined)
        return { image: -1, sampler: -1 };
    const reference = materialObject(textureValue, "material texture reference");
    if (reference["texCoord"] !== undefined && reference["texCoord"] !== 0)
        throw new Error("unsupported texture coordinate set");
    const textures = materialArray(document["textures"], "textures");
    const texture = materialObject(textures[materialIndex(reference["index"], textures.length, "texture")], "texture");
    const images = materialArray(document["images"], "images");
    return { image: materialIndex(texture["source"], images.length, "texture source"),
        sampler: texture["sampler"] === undefined ? -1 : materialIndex(texture["sampler"], materialArray(document["samplers"], "samplers").length, "sampler") };
}
/** AX-AST-015 */
export function parseGltfMaterialData(document: JsonObject): GltfMaterialData {
    const samplerSource = document["samplers"] === undefined ? [] : materialArray(document["samplers"], "samplers");
    if (samplerSource.length > 65535)
        throw new RangeError("too many samplers");
    const samplers: SceneTextureSampler[] = samplerSource.map((entry) => {
        const sampler = materialObject(entry, "sampler");
        const mag = sampler["magFilter"] === undefined ? 9729 : sampler["magFilter"];
        const min = sampler["minFilter"] === undefined ? 9987 : sampler["minFilter"];
        const wrapS = sampler["wrapS"] === undefined ? 10497 : sampler["wrapS"];
        const wrapT = sampler["wrapT"] === undefined ? 10497 : sampler["wrapT"];
        if ((mag !== 9728 && mag !== 9729) || (min !== 9728 && min !== 9729 && min !== 9984 && min !== 9985
            && min !== 9986 && min !== 9987) || (wrapS !== 33071 && wrapS !== 33648 && wrapS !== 10497)
            || (wrapT !== 33071 && wrapT !== 33648 && wrapT !== 10497))
            throw new RangeError("sampler enum is invalid");
        return { magFilter: mag, minFilter: min, wrapS, wrapT };
    });
    const materialSource = document["materials"] === undefined ? [] : materialArray(document["materials"], "materials");
    if (materialSource.length > 65535)
        throw new RangeError("too many materials");
    const materials: SceneMaterial[] = materialSource.map((entry) => {
        const material = materialObject(entry, "material");
        const pbr = material["pbrMetallicRoughness"] === undefined ? {} : materialObject(material["pbrMetallicRoughness"], "pbrMetallicRoughness");
        const alphaMode = material["alphaMode"] === undefined ? "OPAQUE" : material["alphaMode"];
        if (alphaMode !== "OPAQUE" && alphaMode !== "MASK" && alphaMode !== "BLEND")
            throw new Error("material alpha mode is invalid");
        if (material["alphaCutoff"] !== undefined && alphaMode !== "MASK")
            throw new Error("alphaCutoff requires MASK mode");
        const factor = pbr["baseColorFactor"] === undefined ? [1, 1, 1, 1] : materialArray(pbr["baseColorFactor"], "baseColorFactor");
        if (factor.length !== 4 || factor.some(value => typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1))
            throw new RangeError("base color factor is invalid");
        const emissive = material["emissiveFactor"] === undefined ? [0, 0, 0] : materialArray(material["emissiveFactor"], "emissiveFactor");
        if (emissive.length !== 3 || emissive.some(value => typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1))
            throw new RangeError("emissive factor is invalid");
        const base = materialTextureImage(document, pbr["baseColorTexture"]);
        const mr = materialTextureImage(document, pbr["metallicRoughnessTexture"]);
        const normal = materialTextureImage(document, material["normalTexture"]);
        const occlusion = materialTextureImage(document, material["occlusionTexture"]);
        const emissiveTexture = materialTextureImage(document, material["emissiveTexture"]);
        const normalInfo = material["normalTexture"] === undefined ? undefined : materialObject(material["normalTexture"], "normal texture");
        const occlusionInfo = material["occlusionTexture"] === undefined ? undefined
            : materialObject(material["occlusionTexture"], "occlusion texture");
        return { baseColorFactor: new Float32Array(factor as number[]), metallicFactor: materialFinite(pbr["metallicFactor"], 1, 0, 1, "metallic factor"),
            roughnessFactor: materialFinite(pbr["roughnessFactor"], 1, 0, 1, "roughness factor"), baseColorImage: base.image,
            baseColorSampler: base.sampler, metallicRoughnessImage: mr.image, metallicRoughnessSampler: mr.sampler,
            normalImage: normal.image, normalSampler: normal.sampler, occlusionImage: occlusion.image, occlusionSampler: occlusion.sampler,
            emissiveImage: emissiveTexture.image, emissiveSampler: emissiveTexture.sampler,
            normalScale: materialFinite(normalInfo?.["scale"], 1, 0, Number.MAX_VALUE, "normal scale"),
            occlusionStrength: materialFinite(occlusionInfo?.["strength"], 1, 0, 1, "occlusion strength"),
            emissiveFactor: new Float32Array(emissive as number[]), alphaMode,
            alphaCutoff: materialFinite(material["alphaCutoff"], .5, 0, 1, "alpha cutoff"), doubleSided: material["doubleSided"] === true };
    });
    return { materials, samplers };
}
