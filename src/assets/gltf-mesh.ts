import { readGltfAccessor } from "./gltf-accessor.ts";
import type { GltfAccessorView, GltfMeshData, JsonObject, SceneMesh, ScenePrimitive, SkinAttributes } from "./gltf-types.ts";
function meshObject(value: unknown, label: string): JsonObject {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    return value as JsonObject;
}
function meshArray(value: unknown, label: string): unknown[] {
    if (!Array.isArray(value))
        throw new TypeError(`${label} must be an array`);
    return value;
}
function meshIndex(value: unknown, length: number, label: string): number {
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= length)
        throw new RangeError(`${label} is out of range`);
    return value;
}
function readMeshAccessor(document: JsonObject, binary:
ArrayBuffer, accessorNumber: number, components: number, componentType: number, target: 34962 | 34963, expectedCount?: number): GltfAccessorView {
    const expectedType = components === 1 ? "SCALAR" : components === 2 ? "VEC2" : components === 3 ? "VEC3" : "VEC4";
    const source = readGltfAccessor(document, binary, accessorNumber, [expectedType], target === 34962 ? "vertex" : "index");
    if (source.componentType !== componentType)
        throw new Error("unsupported accessor component type");
    if (source.normalized)
        throw new Error("mesh accessor must not be normalized");
    if (source.target !== undefined && source.target !== target)
        throw new Error("mesh accessor bufferView target is incompatible");
    if (expectedCount !== undefined && source.count !== expectedCount)
        throw new RangeError("attribute counts do not match");
    return source;
}
/** AX-AST-010 */
export function validateSkinnedPrimitiveAttributes(document: JsonObject, binary: ArrayBuffer, attributes: JsonObject, vertexCount: number): SkinAttributes {
    if (!Number.isInteger(vertexCount) || vertexCount < 1 || vertexCount > 1048575)
        throw new RangeError("skinned vertex count is invalid");
    const jointValue = attributes["JOINTS_0"], weightValue = attributes["WEIGHTS_0"];
    if ((jointValue === undefined) !== (weightValue === undefined))
        throw new Error("JOINTS_0 and WEIGHTS_0 must occur together");
    if (jointValue === undefined)
        throw new Error("skin attributes are missing");
    if (attributes["JOINTS_1"] !== undefined || attributes["WEIGHTS_1"] !== undefined)
        throw new Error("more than four skin influences are unsupported");
    const accessorCount = meshArray(document["accessors"], "accessors").length;
    const jointsSource = readGltfAccessor(document, binary, meshIndex(jointValue, accessorCount, "JOINTS_0 accessor"), ["VEC4"], "vertex");
    const weightsSource = readGltfAccessor(document, binary, meshIndex(weightValue, accessorCount, "WEIGHTS_0 accessor"), ["VEC4"], "vertex");
    if (jointsSource.count !== vertexCount || weightsSource.count !== vertexCount)
        throw new RangeError("skin attribute counts do not match vertices");
    if (jointsSource.componentType !== 5121 && jointsSource.componentType !== 5123)
        throw new Error("unsupported joint component type");
    if (jointsSource.normalized)
        throw new Error("joint indices must not be normalized");
    if (weightsSource.componentType !== 5126 && !weightsSource.normalized)
        throw new Error("integer weights must be normalized");
    const joints = new Uint16Array(vertexCount * 4), weights = new Float32Array(vertexCount * 4);
    for (let vertex = 0; vertex < vertexCount; vertex += 1) {
        let sum = 0;
        for (let component = 0; component < 4; component += 1) {
            const jointOffset = jointsSource.start + vertex * jointsSource.stride + component * (jointsSource.componentType === 5121 ? 1 : 2);
            const weightBytes = weightsSource.componentType === 5121 ? 1 : weightsSource.componentType === 5123 ? 2 : 4;
            const weightOffset = weightsSource.start + vertex * weightsSource.stride + component * weightBytes;
            const joint = jointsSource.componentType === 5121 ? jointsSource.view.getUint8(jointOffset) : jointsSource.view.getUint16(jointOffset, true);
            const weight = weightsSource.componentType === 5121 ? weightsSource.view.getUint8(weightOffset) / 255
                : weightsSource.componentType === 5123 ? weightsSource.view.getUint16(weightOffset, true) / 65535
                    : weightsSource.view.getFloat32(weightOffset, true);
            if (!Number.isFinite(weight) || weight < 0)
                throw new RangeError("skin weight is invalid");
            const output = vertex * 4 + component;
            joints[output] = joint;
            weights[output] = weight;
            sum += weight;
        }
        if (sum <= 1e-8)
            throw new RangeError("skin weights sum to zero");
        for (let component = 0; component < 4; component += 1) {
            const output = vertex * 4 + component;
            weights[output] = weights[output]! / sum;
        }
    }
    return { joints, weights };
}
/** AX-AST-017 */
export function parseGltfMeshData(document: JsonObject, binary: ArrayBuffer, materialCount: number): GltfMeshData {
    if (!(binary instanceof ArrayBuffer) || binary.byteLength < 1 || binary.byteLength > 268435456
        || !Number.isInteger(materialCount) || materialCount < 0 || materialCount > 65535)
        throw new RangeError("mesh parser input is invalid");
    const source = meshArray(document["meshes"], "meshes");
    if (source.length < 1 || source.length > 65535)
        throw new RangeError("mesh count is invalid");
    let primitiveCount = 0;
    const meshes: SceneMesh[] = source.map((entry) => {
        const mesh = meshObject(entry, "mesh");
        const primitiveSource = meshArray(mesh["primitives"], "mesh primitives");
        if (primitiveSource.length < 1)
            throw new RangeError("mesh has no primitives");
        const primitives = primitiveSource.map((primitiveValue): ScenePrimitive => {
            if (++primitiveCount > 262144)
                throw new RangeError("too many primitives");
            const primitive = meshObject(primitiveValue, "primitive");
            if (primitive["mode"] !== undefined && primitive["mode"] !== 4)
                throw new Error("unsupported primitive mode");
            const attributes = meshObject(primitive["attributes"], "primitive attributes");
            for (const semantic of Object.keys(attributes))
                if (!semantic.startsWith("_") && semantic !== "POSITION" && semantic !== "NORMAL" && !/^TEXCOORD_\d+$/u.test(semantic)
                    && !/^COLOR_\d+$/u.test(semantic) && semantic !== "JOINTS_0" && semantic !== "WEIGHTS_0" && semantic !== "TANGENT")
                    throw new Error(`unsupported vertex attribute ${semantic}`);
            const accessors = meshArray(document["accessors"], "accessors");
            const positionIndex = meshIndex(attributes["POSITION"], accessors.length, "POSITION accessor");
            const positionDescription = meshObject(accessors[positionIndex], "POSITION accessor");
            const positions = readMeshAccessor(document, binary, positionIndex, 3, 5126, 34962);
            if (positions.count > 1048575)
                throw new RangeError("too many primitive vertices");
            const normals
            = readMeshAccessor(document, binary, meshIndex(attributes["NORMAL"], accessors.length, "NORMAL accessor"), 3, 5126, 34962, positions.count);
            const uvs = readMeshAccessor(document,
            binary, meshIndex(attributes["TEXCOORD_0"], accessors.length, "TEXCOORD_0 accessor"), 2, 5126, 34962, positions.count);
            for (const semantic of Object.keys(attributes).filter(value => /^TEXCOORD_[1-9]\d*$/u.test(value)))
                readMeshAccessor(document, binary, meshIndex(attributes[semantic], accessors.length, `${semantic} accessor`), 2, 5126, 34962, positions.count);
            for (const semantic of Object.keys(attributes).filter(value => /^COLOR_\d+$/u.test(value))) {
                const color = readGltfAccessor(document,
                binary, meshIndex(attributes[semantic], accessors.length, `${semantic} accessor`), ["VEC3", "VEC4"], "vertex");
                if (color.count !== positions.count || color.target !== undefined && color.target !== 34962
                    || (color.componentType === 5126 ? color.normalized : ![5121, 5123].includes(color.componentType) || !color.normalized))
                    throw new Error(`${semantic} accessor is incompatible`);
            }
            const indexNumber = meshIndex(primitive["indices"], accessors.length, "index accessor");
            const indexDescription = meshObject(accessors[indexNumber], "index accessor");
            const componentType = indexDescription["componentType"];
            if (componentType !== 5123 && componentType !== 5125)
                throw new Error("unsupported index component type");
            const indexSource = readMeshAccessor(document, binary, indexNumber, 1, componentType, 34963);
            if (indexSource.count < 3 || indexSource.count > 6291450 || indexSource.count % 3 !== 0)
                throw new RangeError("index count is invalid");
            const vertices = new Float32Array(positions.count * 8);
            const declaredMinimum = positionDescription["min"], declaredMaximum = positionDescription["max"];
            if (!Array.isArray(declaredMinimum) || !Array.isArray(declaredMaximum) || declaredMinimum.length !== 3 || declaredMaximum.length !== 3
                || [...declaredMinimum, ...declaredMaximum].some(value => typeof value !== "number" || !Number.isFinite(value)))
                throw new RangeError("POSITION bounds are invalid");
            let centerX = 0, centerY = 0, centerZ = 0, minimumX = Infinity, minimumY = Infinity, minimumZ = Infinity;
            let maximumX = -Infinity, maximumY = -Infinity, maximumZ = -Infinity;
            for (let vertex = 0; vertex < positions.count; vertex += 1) {
                const output = vertex * 8, positionOffset = positions.start + vertex * positions.stride;
                const normalOffset = normals.start + vertex * normals.stride, uvOffset = uvs.start + vertex * uvs.stride;
                for (let component = 0; component < 3; component += 1) {
                    const value = positions.view.getFloat32(positionOffset + component * 4, true);
                    if (!Number.isFinite(value))
                        throw new RangeError("position must be finite");
                    vertices[output + component] = value;
                }
                minimumX = Math.min(minimumX, vertices[output]!);
                minimumY = Math.min(minimumY, vertices[output + 1]!);
                minimumZ = Math.min(minimumZ, vertices[output + 2]!);
                maximumX = Math.max(maximumX, vertices[output]!);
                maximumY = Math.max(maximumY, vertices[output + 1]!);
                maximumZ = Math.max(maximumZ, vertices[output + 2]!);
                for (let component = 0; component < 3; component += 1) {
                    const value = normals.view.getFloat32(normalOffset + component * 4, true);
                    if (!Number.isFinite(value))
                        throw new RangeError("normal must be finite");
                    vertices[output + 3 + component] = value;
                }
                if (Math.abs(Math.hypot(vertices[output + 3]!, vertices[output + 4]!, vertices[output + 5]!) - 1) > 1e-4)
                    throw new RangeError("normal must be unit length");
                for (let component = 0; component < 2; component += 1) {
                    const value = uvs.view.getFloat32(uvOffset + component * 4, true);
                    if (!Number.isFinite(value))
                        throw new RangeError("UV must be finite");
                    vertices[output + 6 + component] = value;
                }
                centerX += vertices[output]!;
                centerY += vertices[output + 1]!;
                centerZ += vertices[output + 2]!;
            }
            centerX /= positions.count;
            centerY /= positions.count;
            centerZ /= positions.count;
            const actualMinimum = [minimumX, minimumY, minimumZ], actualMaximum = [maximumX, maximumY, maximumZ];
            for (let component = 0; component < 3; component += 1) {
                const minimum = declaredMinimum[component] as number, maximum = declaredMaximum[component] as number;
                if (minimum > maximum)
                    throw new RangeError("POSITION bounds are reversed");
                const tolerance
                = 1e-5 * Math.max(1, Math.abs(actualMinimum[component]!), Math.abs(actualMaximum[component]!), Math.abs(minimum), Math.abs(maximum));
                if (Math.abs(minimum - actualMinimum[component]!) > tolerance || Math.abs(maximum - actualMaximum[component]!) > tolerance)
                    throw new RangeError("POSITION bounds do not match data");
            }
            const indices = componentType === 5125 ? new Uint32Array(indexSource.count) : new Uint16Array(indexSource.count);
            for (let i = 0; i < indices.length; i += 1) {
                const value = componentType === 5125 ? indexSource.view.getUint32(indexSource.start + i * indexSource.stride, true)
                    : indexSource.view.getUint16(indexSource.start + i * indexSource.stride, true);
                if (value >= positions.count)
                    throw new RangeError("index exceeds vertex count");
                indices[i] = value;
            }
            let radiusSquared = 0;
            for (let vertex = 0; vertex < positions.count; vertex += 1) {
                const offset = vertex * 8, dx = vertices[offset]! - centerX, dy = vertices[offset + 1]! - centerY;
                const dz = vertices[offset + 2]! - centerZ;
                radiusSquared = Math.max(radiusSquared, dx * dx + dy * dy + dz * dz);
            }
            const material = primitive["material"] === undefined ? -1 : meshIndex(primitive["material"], materialCount, "primitive material");
            const skinAttributes = attributes["JOINTS_0"] !== undefined || attributes["WEIGHTS_0"] !== undefined
                ? validateSkinnedPrimitiveAttributes(document, binary, attributes, positions.count) : undefined;
            let tangents: Float32Array | undefined;
            if (attributes["TANGENT"] !== undefined) {
                const source = readMeshAccessor(document,
                binary, meshIndex(attributes["TANGENT"], accessors.length, "TANGENT accessor"), 4, 5126, 34962, positions.count);
                tangents = new Float32Array(positions.count * 4);
                for (let vertex = 0; vertex < positions.count; vertex += 1)
                    for (let lane = 0; lane < 4; lane += 1) {
                        const item = source.view.getFloat32(source.start + vertex * source.stride + lane * 4, true);
                        if (!Number.isFinite(item))
                            throw new RangeError("tangent must be finite");
                        tangents[vertex * 4 + lane] = item;
                    }
            }
            let morphTargets: ScenePrimitive["morphTargets"];
            if (primitive["targets"] !== undefined) {
                const targets = meshArray(primitive["targets"], "morph targets");
                if (targets.length < 1 || targets.length > 256)
                    throw new RangeError("morph target count is invalid");
                morphTargets = Object.freeze(targets.map(candidate => {
                    const target = meshObject(candidate, "morph target"), result: {
                        positions?: Float32Array;
                        normals?: Float32Array;
                        tangents?: Float32Array;
                    } = {};
                    for (const [semantic, field] of [["POSITION", "positions"], ["NORMAL", "normals"],
                        ["TANGENT", "tangents"]] as const)
                        if (target[semantic] !== undefined) {
                            const source = readMeshAccessor(document, binary, meshIndex(target[semantic], accessors
                                .length, `${semantic} morph accessor`), 3, 5126, 34962, positions.count), output = new Float32Array(positions.count * 3);
                            for (let vertex = 0; vertex < positions.count; vertex += 1)
                                for (let lane = 0; lane < 3; lane += 1) {
                                    const item = source.view.getFloat32(source.start + vertex * source.stride + lane * 4, true);
                                    if (!Number.isFinite(item))
                                        throw new RangeError("morph delta must be finite");
                                    output[vertex * 3 + lane] = item;
                                }
                            result[field] = output;
                        }
                    if (Object.keys(result).length === 0 || Object.keys(target).some(key => !["POSITION", "NORMAL", "TANGENT"].includes(key)))
                        throw new RangeError("morph target semantics are invalid");
                    return Object.freeze(result);
                }));
            }
            return { vertices, indices, material, boundingCenter: new Float32Array([centerX, centerY, centerZ]),
                boundingRadius: Math.sqrt(radiusSquared), ...(skinAttributes === undefined ? {} : { skinAttributes }),
                ...(tangents === undefined ? {} : { tangents }), ...(morphTargets === undefined ? {} : { morphTargets }) };
        });
        let morphWeights: Float32Array | undefined;
        if (mesh["weights"] !== undefined) {
            const weights = meshArray(mesh["weights"], "mesh morph weights");
            const targetCount = primitives[0]!.morphTargets?.length ?? 0;
            if (weights.length !== targetCount || primitives.some(item => (item.morphTargets?.length ?? 0) !== targetCount))
                throw new RangeError("mesh morph weights are inconsistent");
            morphWeights = new Float32Array(weights.map(item => {
                if (typeof item !== "number" || !Number.isFinite(item))
                    throw new RangeError("morph weight is invalid");
                return item;
            }));
        }
        return { primitives, ...(morphWeights === undefined ? {} : { morphWeights }) };
    });
    return { meshes, primitiveCount };
}
