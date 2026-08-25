export type { AnimationInterpolation, AnimationPath, DecodedGltfScene, DecodedSceneImage, EmbeddedSceneImage, GlbContainer,
GltfAccessorView, GltfAnimationData, JsonObject, LoadedGltfScene, SceneAnimation, SceneAnimationChannel, SceneAnimationSampler, SceneFetcher,
SceneImageDecoder, SceneMaterial, SceneMesh, SceneNode, ScenePrimitive, SceneSkin, SceneTextureSampler, SkinAttributes } from "./gltf-types.ts";
import type { AnimationInterpolation, AnimationPath, DecodedGltfScene, DecodedSceneImage, EmbeddedSceneImage, GlbContainer,
GltfAccessorView, GltfAnimationData, JsonObject, LoadedGltfScene, SceneAnimation, SceneAnimationChannel, SceneAnimationSampler, SceneFetcher,
SceneImageDecoder, SceneMaterial, SceneMesh, SceneNode, ScenePrimitive, SceneSkin, SceneTextureSampler, SkinAttributes } from "./gltf-types.ts";
export { parseGlb } from "./glb-container.ts";
import { parseGlb } from "./glb-container.ts";
export { copyGltfFloatAccessor, readGltfAccessor, validateGltfAccessorUsage } from "./gltf-accessor.ts";
import { copyGltfFloatAccessor, readGltfAccessor, validateGltfAccessorUsage } from "./gltf-accessor.ts";
export { parseGltfMaterialData } from "./gltf-material.ts";
import { parseGltfMaterialData } from "./gltf-material.ts";
export { parseGltfMeshData, validateSkinnedPrimitiveAttributes } from "./gltf-mesh.ts";
import { parseGltfMeshData } from "./gltf-mesh.ts";
export { parseGltfImageData } from "./gltf-image.ts";
import { parseGltfImageData } from "./gltf-image.ts";
export { parseGltfNodeData } from "./gltf-node.ts";
import { parseGltfNodeData } from "./gltf-node.ts";
const MAX_FILE_BYTES = 268435456;
function object(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function array(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
function index(value: unknown, length: number, label: string): number {
    if (!Number.isInteger(value) || typeof value !== "number" || value < 0 || value >= length)
        throw new RangeError(`${label} is out of range`);
    return value;
}
function finite(value: unknown, fallback: number, minimum: number, maximum: number, label: string): number {
    const result = value === undefined ? fallback : value;
    if (typeof result !== "number" || !Number.isFinite(result) || result < minimum || result > maximum)
        throw new RangeError(`${label} is invalid`);
    return result;
}
/** AX-AST-009 */
export function parseGltfAnimationData(document: JsonObject, binary: ArrayBuffer, nodeCount: number): GltfAnimationData {
    if (!(binary instanceof ArrayBuffer)
        || binary.byteLength < 1 || binary.byteLength > MAX_FILE_BYTES || !Number.isInteger(nodeCount) || nodeCount < 1 || nodeCount > 65535)
        throw new RangeError("animation parser input is invalid");
    validateGltfAccessorUsage(document);
    const skinSource = document["skins"] === undefined ? [] : array(document["skins"], "skins");
    if (skinSource.length > 256)
        throw new RangeError("too many skins");
    let totalJoints = 0, decodedBytes = 0;
    const reserveDecoded = (bytes: number) => {
        decodedBytes += bytes;
        if (decodedBytes > MAX_FILE_BYTES)
            throw new RangeError("decoded animation payload exceeds 256 MiB");
    };
    const skins: SceneSkin[] = skinSource.map(entry => {
        const skin = object(entry, "skin"), jointValues = array(skin["joints"], "skin joints");
        if (jointValues.length < 1 || (totalJoints += jointValues.length) > 65535)
            throw new RangeError("skin joint count is invalid");
        reserveDecoded(jointValues.length * 68);
        const joints = new Uint32Array(jointValues.length), seen = new Uint8Array(nodeCount);
        for (let i = 0; i < joints.length; i += 1) {
            const j = index(jointValues[i], nodeCount, "skin joint");
            if (seen[j])
                throw new Error("skin contains duplicate joint");
            seen[j] = 1;
            joints[i] = j;
        }
        const matrices = new Float32Array(joints.length * 16);
        if (skin["inverseBindMatrices"] === undefined) {
            for (let i = 0; i < joints.length; i += 1) {
                const o = i * 16;
                matrices[o] = matrices[o + 5] = matrices[o + 10] = matrices[o + 15] = 1;
            }
        }
        else {
            const source = readGltfAccessor(document, binary,
            index(skin["inverseBindMatrices"], array(document["accessors"], "accessors").length, "inverse bind accessor"), ["MAT4"], "inverseBind");
            if (source.count !== joints.length || source.componentType !== 5126)
                throw new RangeError("inverse bind matrices are invalid");
            matrices.set(copyGltfFloatAccessor(source));
        }
        const skeleton = skin["skeleton"]
            === undefined ? -1 : index(skin["skeleton"], nodeCount, "skin skeleton");
        return { joints, inverseBindMatrices: matrices, skeleton };
    });
    const animationSource = document["animations"] === undefined ? [] : array(document["animations"], "animations");
    if (animationSource.length > 4096)
        throw new RangeError("too many animations");
    const animations: SceneAnimation[] = animationSource.map((entry, animationIndex) => {
        const source = object(entry,
        "animation"), samplerSource = array(source["samplers"], "animation samplers"), channelSource = array(source["channels"], "animation channels");
        if (channelSource.length > 65535)
            throw new RangeError("too many animation channels");
        const requiredComponents = new Uint8Array(samplerSource.length), pairs = new Set<string>();
        const channels: SceneAnimationChannel[] = channelSource.map((value) => {
            const channel
            = object(value, "animation channel"), sampler = index(channel["sampler"], samplerSource.length, "animation sampler"), target
            = object(channel["target"], "animation target"), node = index(target["node"], nodeCount, "animation target node"), path = target["path"];
            if (object(array(document["nodes"], "nodes")[node], "animation node")["matrix"] !== undefined)
                throw new Error("animated node must use TRS");
            if (path !== "translation" && path !== "rotation" && path !== "scale")
                throw new Error("unsupported animation target path");
            const components = path === "rotation" ? 4 : 3;
            if (requiredComponents[sampler] !== 0 && requiredComponents[sampler] !== components)
                throw new Error("animation sampler has incompatible channels");
            requiredComponents[sampler] = components;
            const key = `${node}:${path}`;
            if (pairs.has(key))
                throw new Error("duplicate animation channel target");
            pairs.add(key);
            return { sampler, node, path };
        });
        let duration = 0;
        const samplers: SceneAnimationSampler[] = samplerSource.map((value, samplerIndex) => {
            if (requiredComponents[samplerIndex] === 0)
                throw new Error("unreferenced animation sampler");
            const sampler
            = object(value, "animation sampler"), interpolationValue = sampler["interpolation"] === undefined ? "LINEAR" : sampler["interpolation"];
            if (interpolationValue !== "STEP" && interpolationValue !== "LINEAR" && interpolationValue !== "CUBICSPLINE")
                throw new Error("unsupported animation interpolation");
            const interpolation: AnimationInterpolation = interpolationValue;
            const input = readGltfAccessor(document, binary, index(sampler["input"],
            array(document["accessors"], "accessors").length, "animation input"), ["SCALAR"], "animation"), times = copyGltfFloatAccessor(input);
            let previous = -Infinity;
            for (const time of times) {
                if (time < 0 || time <= previous || time > 600000)
                    throw new RangeError("animation times must strictly increase");
                previous = time;
            }
            duration = Math.max(duration, times[times.length - 1]!);
            const components = requiredComponents[samplerIndex] as 3 | 4;
            const output = readGltfAccessor(document, binary, index(sampler["output"], array(document["accessors"], "accessors")
                .length, "animation output"), [components === 4 ? "VEC4" : "VEC3"], "animation"), multiplier = interpolation === "CUBICSPLINE" ? 3 : 1;
            if (output.count !== times.length * multiplier)
                throw new RangeError("animation output count is invalid");
            const values = copyGltfFloatAccessor(output);
            reserveDecoded(times.byteLength + values.byteLength);
            if (components === 4)
                for (let key = 0; key < times.length; key += 1) {
                    const valueIndex = (interpolation === "CUBICSPLINE" ? key * 3 + 1 : key) * 4;
                    const length = Math.hypot(values[valueIndex]!, values[valueIndex + 1]!, values[valueIndex + 2]!, values[valueIndex + 3]!);
                    if (length <= 1e-12)
                        throw new RangeError("rotation key is zero");
                    for (let component = 0; component < 4; component += 1) {
                        const offset = valueIndex + component;
                        values[offset] = values[offset]! / length;
                    }
                }
            return { times, values, components, interpolation };
        });
        return { name: typeof source["name"] === "string" ? source["name"] : `Animation ${animationIndex}`, duration, samplers, channels };
    });
    return { skins, animations };
}
/** AX-AST-005 */
export function parseGltfScene(value: unknown, binary: ArrayBuffer): LoadedGltfScene {
    if (!(binary instanceof ArrayBuffer) || binary.byteLength < 1 || binary.byteLength > MAX_FILE_BYTES)
        throw new RangeError("scene binary is invalid");
    const document = object(value, "glTF document"), asset = object(document["asset"], "asset");
    if (typeof asset["version"] !== "string" || !asset["version"].startsWith("2."))
        throw new Error("unsupported glTF version");
    validateGltfAccessorUsage(document);
    if (document["extensionsRequired"] !== undefined && array(document["extensionsRequired"], "extensionsRequired").length > 0)
        throw new Error("unsupported required glTF extension");
    const { materials, samplers } = parseGltfMaterialData(document);
    const { images } = parseGltfImageData(document, binary);
    const { meshes, primitiveCount } = parseGltfMeshData(document, binary, materials.length);
    const nodeCount = array(document["nodes"], "nodes").length;
    const animationData = parseGltfAnimationData(document, binary, nodeCount);
    const { nodes, roots } = parseGltfNodeData(document, meshes.length, animationData.skins.length);
    for (const node of nodes)
        if (node.skin >= 0) {
            const jointCount = animationData.skins[node.skin]!.joints.length;
            for (const primitive of meshes[node.mesh]!.primitives) {
                if (primitive.skinAttributes === undefined)
                    throw new Error("skinned mesh primitive lacks skin attributes");
                for (const joint of primitive.skinAttributes.joints)
                    if (joint >= jointCount)
                        throw new RangeError("vertex joint index exceeds skin joint count");
            }
        }
    return { meshes, nodes, roots, materials, images, samplers, primitiveCount, skins: animationData.skins, animations: animationData.animations };
}
