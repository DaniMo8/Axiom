import type { GltfAccessorUsage, GltfAccessorView, JsonObject } from "./gltf-types.ts";
const MAX_ACCESSOR_COUNT = 6291450;
function accessorObject(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function accessorArray(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
function accessorIndex(value: unknown, length: number, label: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= length)
        throw new RangeError(`${label} is out of range`);
    return value;
}
function accessorFinite(value: unknown, fallback: number, minimum: number, maximum: number, label: string): number {
    const result = value === undefined ? fallback : value;
    if (typeof result !== "number" || !Number.isFinite(result) || result < minimum || result > maximum)
        throw new RangeError(`${label} is invalid`);
    return result;
}
/** AX-AST-012 */
export function readGltfAccessor(document:
JsonObject, binary: ArrayBuffer, accessorId: number, allowedTypes: readonly string[], usage: GltfAccessorUsage): GltfAccessorView {
    if (!(binary instanceof ArrayBuffer))
        throw new TypeError("accessor binary must be an ArrayBuffer");
    if (!Number.isInteger(accessorId) || !Array.isArray(allowedTypes) || allowedTypes.length < 1
        || !["vertex", "index", "animation", "inverseBind"].includes(usage))
        throw new RangeError("accessor request is invalid");
    const accessors = accessorArray(document["accessors"], "accessors");
    const accessorNumber = accessorIndex(accessorId, accessors.length, "accessor");
    const description = accessorObject(accessors[accessorNumber], "accessor");
    if (description["sparse"] !== undefined)
        throw new Error("unsupported sparse accessor");
    const type = description["type"];
    if (typeof type !== "string" || !allowedTypes.includes(type))
        throw new Error("unsupported accessor shape");
    const components: 1 | 2 | 3 | 4 | 16 = type === "SCALAR" ? 1 : type === "VEC2" ? 2 : type === "VEC3" ? 3
        : type === "VEC4" ? 4 : 16;
    const componentType = description["componentType"];
    if (componentType !== 5121 && componentType !== 5123 && componentType !== 5125 && componentType !== 5126)
        throw new Error("unsupported accessor component type");
    const bytes = componentType === 5121 ? 1 : componentType === 5123 ? 2 : 4;
    const count = description["count"];
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MAX_ACCESSOR_COUNT)
        throw new RangeError("accessor count is invalid");
    const views = accessorArray(document["bufferViews"], "bufferViews");
    const viewIndex = accessorIndex(description["bufferView"], views.length, "accessor bufferView");
    const bufferView = accessorObject(views[viewIndex], "bufferView");
    if (bufferView["buffer"] !== 0)
        throw new Error("unsupported nonzero buffer index");
    const viewOffset = accessorFinite(bufferView["byteOffset"], 0, 0, binary.byteLength, "bufferView offset");
    const viewLength = accessorFinite(bufferView["byteLength"], 0, 1, binary.byteLength, "bufferView length");
    const accessorOffset = accessorFinite(description["byteOffset"], 0, 0, viewLength, "accessor offset");
    const elementBytes = components * bytes;
    const hasStride = bufferView["byteStride"] !== undefined;
    const stride = accessorFinite(bufferView["byteStride"], elementBytes, elementBytes, 252, "accessor stride");
    const start = viewOffset + accessorOffset;
    const end = start + (count - 1) * stride + elementBytes;
    const normalized = description["normalized"] === true;
    const target = bufferView["target"];
    if (description["normalized"] !== undefined && typeof description["normalized"] !== "boolean")
        throw new TypeError("accessor normalized flag must be boolean");
    if (normalized && (componentType === 5125 || componentType === 5126))
        throw new Error("accessor component type cannot be normalized");
    if (target !== undefined && target !== 34962 && target !== 34963)
        throw new Error("unsupported bufferView target");
    if (!Number.isSafeInteger(viewOffset) || !Number.isSafeInteger(viewLength) || !Number.isSafeInteger(accessorOffset)
        || !Number.isSafeInteger(stride) || stride % bytes !== 0 || accessorOffset % bytes !== 0 || start % bytes !== 0
        || viewOffset + viewLength > binary.byteLength || end > viewOffset + viewLength || end > binary.byteLength)
        throw new RangeError("accessor exceeds or misaligns its bufferView");
    if (usage !== "vertex" && hasStride)
        throw new Error(`${usage} accessor must not use byteStride`);
    if (usage === "vertex" && (start % 4 !== 0 || stride % 4 !== 0))
        throw new RangeError("vertex accessor must be four-byte aligned");
    if (usage === "inverseBind" && start % 4 !== 0)
        throw new RangeError("inverse bind accessor must be four-byte aligned");
    if ((usage === "vertex" && target !== undefined && target !== 34962)
        || (usage === "index" && target !== undefined && target !== 34963)
        || (usage !== "vertex" && usage !== "index" && target !== undefined))
        throw new Error(`${usage} accessor bufferView target is incompatible`);
    return { view: new DataView(binary), start, stride, count, componentType, components,
        normalized, target: target as 34962 | 34963 | undefined };
}
/** AX-AST-013 */
export function copyGltfFloatAccessor(source: GltfAccessorView): Float32Array {
    if (source.componentType !== 5126)
        throw new Error("animation accessor must use FLOAT");
    const output = new Float32Array(source.count * source.components);
    for (let i = 0; i < source.count; i += 1)
        for (let component = 0; component < source.components; component += 1) {
            const value = source.view.getFloat32(source.start + i * source.stride + component * 4, true);
            if (!Number.isFinite(value))
                throw new RangeError("animation value must be finite");
            output[i * source.components + component] = value;
        }
    return output;
}
/** AX-AST-014 */
export function validateGltfAccessorUsage(document: JsonObject): void {
    const accessors = accessorArray(document["accessors"], "accessors");
    const views = accessorArray(document["bufferViews"], "bufferViews");
    const accessorRoles = new Map<number, string>();
    const viewRoles = new Map<number, string>();
    const record = (value: unknown, role: string, label: string): void => {
        const accessorNumber = accessorIndex(value, accessors.length, label);
        const description = accessorObject(accessors[accessorNumber], label);
        const viewNumber = accessorIndex(description["bufferView"], views.length, `${label} bufferView`);
        if ((accessorRoles.has(accessorNumber) && accessorRoles.get(accessorNumber) !== role)
            || (viewRoles.has(viewNumber) && viewRoles.get(viewNumber) !== role))
            throw new Error(accessorRoles.has(accessorNumber) ? "accessor has incompatible duplicate usage"
                : "bufferView has incompatible duplicate usage");
        accessorRoles.set(accessorNumber, role);
        viewRoles.set(viewNumber, role);
    };
    for (const meshValue of document["meshes"] === undefined ? [] : accessorArray(document["meshes"], "meshes"))
        for (const primitiveValue of accessorArray(accessorObject(meshValue, "mesh")["primitives"], "mesh primitives")) {
            const primitive = accessorObject(primitiveValue, "primitive");
            for (const value of Object.values(accessorObject(primitive["attributes"], "primitive attributes")))
                record(value, "vertex", "attribute accessor");
            record(primitive["indices"], "index", "index accessor");
        }
    for (const skinValue of document["skins"] === undefined ? [] : accessorArray(document["skins"], "skins")) {
        const inverse = accessorObject(skinValue, "skin")["inverseBindMatrices"];
        if (inverse !== undefined)
            record(inverse, "inverseBind", "inverse bind accessor");
    }
    for (const animationValue of document["animations"] === undefined ? [] : accessorArray(document["animations"], "animations"))
        for (const samplerValue of accessorArray(accessorObject(animationValue, "animation")["samplers"], "animation samplers")) {
            const sampler = accessorObject(samplerValue, "animation sampler");
            record(sampler["input"], "animation", "animation input");
            record(sampler["output"], "animation", "animation output");
        }
    for (const imageValue of document["images"] === undefined ? [] : accessorArray(document["images"], "images")) {
        const image = accessorObject(imageValue, "image");
        if (image["bufferView"] !== undefined) {
            const viewNumber = accessorIndex(image["bufferView"], views.length, "image bufferView");
            if (viewRoles.has(viewNumber) && viewRoles.get(viewNumber) !== "image")
                throw new Error("bufferView has incompatible duplicate usage");
            viewRoles.set(viewNumber, "image");
        }
    }
}
