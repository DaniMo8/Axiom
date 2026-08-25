import type { DecodedGltfScene, SkinAttributes } from "./gltf-types.ts";
export interface RigValidationReport {
    readonly jointCount: number;
    readonly rootJointCount: number;
    readonly weightedVertexCount: number;
    readonly zeroWeightVertexCount: number;
    readonly nonNormalizedVertexCount: number;
    readonly maximumInfluences: number;
    readonly valid: boolean;
}
export interface RigWeightRepairResult {
    readonly attributes: SkinAttributes;
    readonly repairedVertexCount: number;
}
const MAX_NODES = 65535, MAX_SKINS = 256, MAX_JOINTS = 65535, MAX_MESHES = 65535, MAX_PRIMITIVES = 262144, MAX_PRIMITIVE_VERTICES
= 1048575, MAX_INSPECTED_VERTICES = 4194304, ZERO_SUM_EPSILON = 1e-6, ANALYSIS_NORMALIZED_TOLERANCE = 1e-4, REPAIR_TOLERANCE = 1e-6;
function data(value: unknown, key: string, label: string): unknown {
    if (value === null || typeof value !== "object")
        throw new TypeError(`${label} is invalid`);
    let descriptor: PropertyDescriptor | undefined;
    try {
        descriptor = Object.getOwnPropertyDescriptor(value, key);
    }
    catch {
        throw new TypeError(`${label} is invalid`);
    }
    if (descriptor === undefined || !("value" in descriptor))
        throw new TypeError(`${label} is invalid`);
    return descriptor.value;
}
function denseArray(value: unknown, maximum: number, label: string): readonly unknown[] {
    let prototype: object | null, descriptors: PropertyDescriptorMap, array: boolean;
    try {
        array = Array.isArray(value);
        prototype = Object.getPrototypeOf(value);
        descriptors = Object.getOwnPropertyDescriptors(value);
    }
    catch {
        throw new TypeError(`${label} is invalid`);
    }
    const lengthDescriptor = descriptors["length"], length = lengthDescriptor !== undefined && "value" in lengthDescriptor
        ? lengthDescriptor.value : -1;
    if (!array || prototype !== Array.prototype || !Number.isSafeInteger(length) || length < 0)
        throw new TypeError(`${label} is invalid`);
    if (length > maximum)
        throw new RangeError(`${label} capacity is invalid`);
    const keys = Reflect.ownKeys(descriptors);
    if (keys.some(key => typeof key !== "string" || key !== "length"
        && !/^(?:0|[1-9]\d*)$/u.test(key)) || length > 0 && keys.length !== length + 1)
        throw new TypeError(`${label} must be a dense data array`);
    const copy: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
        const descriptor = descriptors[String(index)];
        if (descriptor === undefined || !("value" in descriptor))
            throw new TypeError(`${label} must be a dense data array`);
        copy.push(descriptor.value);
    }
    return copy;
}
function typedCopy<T extends Uint16Array | Uint32Array | Float32Array>(value:
unknown, constructor: Uint16ArrayConstructor | Uint32ArrayConstructor | Float32ArrayConstructor, maximumLength: number, label: string): T {
    let length: number;
    try {
        if (!(value instanceof constructor) || Object.getPrototypeOf(value) !== constructor.prototype
            || !(value.buffer instanceof ArrayBuffer))
            throw new Error();
        length = value.length;
    }
    catch {
        throw new TypeError(`${label} is invalid`);
    }
    if (length > maximumLength)
        throw new RangeError(`${label} exceeds capacity`);
    try {
        return new constructor(value as never) as T;
    }
    catch {
        throw new TypeError(`${label} is invalid`);
    }
}
function integer(value: unknown, minimum: number, maximum: number, label: string): number {
    if (typeof value !== "number"
        || !Number.isInteger(value) || value < minimum || value > maximum)
        throw new RangeError(`${label} is invalid`);
    return value;
}
/** AX-ADB-068 */
export function analyzeSceneRig(scene: DecodedGltfScene, skinIndex: number): RigValidationReport {
    const nodes = denseArray(data(scene, "nodes", "rig scene nodes"), MAX_NODES, "rig scene nodes"), skins = denseArray(data(scene, "skins",
    "rig scene skins"), MAX_SKINS, "rig scene skins"), meshes = denseArray(data(scene, "meshes", "rig scene meshes"), MAX_MESHES, "rig scene meshes");
    if (nodes.length < 1 || skins.length < 1 || !Number.isSafeInteger(skinIndex) || skinIndex < 0 || skinIndex >= skins.length)
        throw new RangeError("rig skin index or scene capacity is invalid");
    const skin = skins[skinIndex], joints = typedCopy<Uint32Array>(data(skin,
    "joints", "rig joints"), Uint32Array, MAX_JOINTS, "rig joints"), inverseBindMatrices = typedCopy<Float32Array>(data(skin,
    "inverseBindMatrices", "rig inverse bind matrices"), Float32Array, MAX_JOINTS * 16, "rig inverse bind matrices");
    if (joints.length < 1 || joints.length > MAX_JOINTS)
        throw new RangeError("rig joint capacity is invalid");
    const jointOrdinals = new Map<number, number>(), parents = new Int32Array(nodes.length), selectedMeshes = new Uint8Array(meshes.length);
    parents.fill(-2);
    for (let nodeIndex = 0; nodeIndex < nodes.length; nodeIndex += 1) {
        const node = nodes[nodeIndex], parent = integer(data(node, "parent",
        "rig node parent"), -1, nodes.length - 1, "rig node parent"), mesh = integer(data(node, "mesh", "rig node mesh"), -1, Math.max(-1, meshes
            .length - 1), "rig node mesh"), nodeSkin = integer(data(node, "skin", "rig node skin"), -1, Math.max(-1, skins.length - 1), "rig node skin");
        parents[nodeIndex] = parent;
        if (nodeSkin === skinIndex && mesh >= 0)
            selectedMeshes[mesh] = 1;
    }
    for (let ordinal = 0; ordinal < joints.length; ordinal += 1) {
        const nodeIndex = joints[ordinal]!;
        if (nodeIndex >= nodes.length || jointOrdinals.has(nodeIndex))
            throw new RangeError("rig joint hierarchy is invalid");
        jointOrdinals.set(nodeIndex, ordinal);
        const matrix = typedCopy<Float32Array>(data(nodes[nodeIndex], "localMatrix", "rig rest transform"), Float32Array, 16, "rig rest transform");
        if (matrix.length !== 16)
            throw new RangeError("rig rest transform is invalid");
        for (let index = 0; index < matrix.length; index += 1)
            if (!Number.isFinite(matrix[index]))
                throw new RangeError("rig rest transform is invalid");
        if (Math.abs(matrix[3]!) > 1e-5 || Math.abs(matrix[7]!) > 1e-5 || Math.abs(matrix[11]!) > 1e-5
            || Math.abs(matrix[15]! - 1) > 1e-5)
            throw new RangeError("rig rest transform is invalid");
    }
    if (inverseBindMatrices.length !== joints.length * 16)
        throw new RangeError("rig inverse bind matrices are invalid");
    for (let index = 0; index < inverseBindMatrices.length; index += 1)
        if (!Number.isFinite(inverseBindMatrices[index]))
            throw new RangeError("rig inverse bind matrices are invalid");
    const visitState = new Uint8Array(nodes.length), containsJoint = new Uint8Array(nodes.length), path: number[] = [];
    function parentChainContainsJoint(start: number): boolean {
        let cursor = start;
        path.length = 0;
        while (cursor !== -1 && visitState[cursor] === 0) {
            visitState[cursor] = 1;
            path.push(cursor);
            cursor = parents[cursor]!;
        }
        if (cursor !== -1 && visitState[cursor] === 1)
            throw new RangeError("rig joint hierarchy contains a cycle");
        let found = cursor !== -1 && containsJoint[cursor] === 1;
        for (let index = path.length - 1; index >= 0; index -= 1) {
            const nodeIndex = path[index]!;
            found = jointOrdinals.has(nodeIndex) || found;
            containsJoint[nodeIndex] = found ? 1 : 0;
            visitState[nodeIndex] = 2;
        }
        return found;
    }
    let rootJointCount = 0;
    for (const nodeIndex of joints)
        if (parents[nodeIndex] === -1 || !parentChainContainsJoint(parents[nodeIndex]!))
            rootJointCount += 1;
    if (rootJointCount < 1)
        throw new RangeError("rig has no joint root");
    let weightedVertexCount = 0, zeroWeightVertexCount = 0, nonNormalizedVertexCount = 0, maximumInfluences = 0, primitiveCount = 0, inspectedVertexCount = 0;
    for (let meshIndex = 0; meshIndex < selectedMeshes.length; meshIndex += 1)
        if (selectedMeshes[meshIndex] === 1) {
            const primitives = denseArray(data(meshes[meshIndex], "primitives", "rig mesh primitives"), MAX_PRIMITIVES, "rig mesh primitives");
            if ((primitiveCount += primitives.length) > MAX_PRIMITIVES)
                throw new RangeError("rig primitive capacity is invalid");
            for (const primitive of primitives) {
                let descriptor: PropertyDescriptor | undefined;
                try {
                    descriptor = primitive !== null && typeof primitive === "object"
                        ? Object.getOwnPropertyDescriptor(primitive, "skinAttributes") : undefined;
                }
                catch {
                    throw new TypeError("rig skin attributes are invalid");
                }
                if (descriptor === undefined)
                    continue;
                if (!("value" in descriptor))
                    throw new TypeError("rig skin attributes are invalid");
                const attributes = descriptor.value;
                if (attributes === undefined)
                    continue;
                const attributeJoints = typedCopy<Uint16Array>(data(attributes, "joints",
                "rig skin joints"), Uint16Array, MAX_PRIMITIVE_VERTICES * 4, "rig skin joints"), weights = typedCopy<Float32Array>(data(attributes,
                "weights", "rig skin weights"), Float32Array, MAX_PRIMITIVE_VERTICES * 4, "rig skin weights");
                if (attributeJoints.length !== weights.length || weights.length % 4 !== 0 || weights.length / 4 > MAX_PRIMITIVE_VERTICES
                    || (inspectedVertexCount += weights.length / 4) > MAX_INSPECTED_VERTICES)
                    throw new RangeError("rig skin attributes are invalid or exceed capacity");
                for (let offset = 0; offset < weights.length; offset += 4) {
                    let total = 0, influences = 0;
                    for (let lane = 0; lane < 4; lane += 1) {
                        const weight = weights[offset + lane]!, joint = attributeJoints[offset + lane]!;
                        if (!Number.isFinite(weight) || weight < 0 || joint >= joints.length)
                            throw new RangeError("rig vertex influence is invalid");
                        total += weight;
                        if (weight > 0)
                            influences += 1;
                    }
                    if (!Number.isFinite(total))
                        throw new RangeError("rig vertex influence is invalid");
                    if (total <= ZERO_SUM_EPSILON)
                        zeroWeightVertexCount += 1;
                    else {
                        weightedVertexCount += 1;
                        if (Math.abs(total - 1) > ANALYSIS_NORMALIZED_TOLERANCE)
                            nonNormalizedVertexCount += 1;
                    }
                    maximumInfluences = Math.max(maximumInfluences, influences);
                }
            }
        }
    return Object.freeze({ jointCount: joints.length, rootJointCount, weightedVertexCount, zeroWeightVertexCount,
        nonNormalizedVertexCount, maximumInfluences, valid: zeroWeightVertexCount === 0 && nonNormalizedVertexCount === 0 });
}
/** AX-ADB-069 */
export function repairRigSkinWeights(source: SkinAttributes, jointCount: number): RigWeightRepairResult {
    const sourceJoints = typedCopy<Uint16Array>(data(source, "joints", "rig weight repair joints"),
    Uint16Array, MAX_PRIMITIVE_VERTICES * 4, "rig weight repair joints"), sourceWeights = typedCopy<Float32Array>(data(source,
    "weights", "rig weight repair weights"), Float32Array, MAX_PRIMITIVE_VERTICES * 4, "rig weight repair weights");
    if (sourceJoints.length !== sourceWeights.length || sourceWeights.length % 4 !== 0
        || sourceWeights.length / 4 > MAX_PRIMITIVE_VERTICES || !Number.isSafeInteger(jointCount)
        || jointCount < 1 || jointCount > MAX_JOINTS)
        throw new RangeError("rig weight repair input is invalid");
    const joints = new Uint16Array(sourceJoints), weights = new Float32Array(sourceWeights);
    let repairedVertexCount = 0;
    for (let offset = 0; offset < weights.length; offset += 4) {
        let total = 0, greatestLane = 0;
        for (let lane = 0; lane < 4; lane += 1) {
            const weight = weights[offset + lane]!, joint = joints[offset + lane]!;
            if (!Number.isFinite(weight) || weight < 0 || joint >= jointCount)
                throw new RangeError("rig weight repair influence is invalid");
            if (weight > weights[offset + greatestLane]!)
                greatestLane = lane;
            total += weight;
        }
        if (!Number.isFinite(total))
            throw new RangeError("rig weight repair influence is invalid");
        if (total <= ZERO_SUM_EPSILON) {
            joints[offset] = 0;
            weights[offset] = 1;
            for (let lane = 1; lane < 4; lane += 1) {
                joints[offset + lane] = 0;
                weights[offset + lane] = 0;
            }
            repairedVertexCount += 1;
        }
        else if (Math.abs(total - 1) > REPAIR_TOLERANCE) {
            let otherTotal = 0;
            for (let lane = 0; lane < 4; lane += 1)
                if (lane !== greatestLane) {
                    weights[offset + lane] = Math.fround(weights[offset + lane]! / total);
                    otherTotal += weights[offset + lane]!;
                }
            weights[offset + greatestLane] = Math.fround(1 - otherTotal);
            if (!Number.isFinite(weights[offset + greatestLane]) || weights[offset + greatestLane]! < 0
                || weights[offset + greatestLane]! > 1)
                throw new RangeError("rig weight repair normalization failed");
            repairedVertexCount += 1;
        }
        for (let lane = 0; lane < 4; lane += 1)
            if (Object.is(weights[offset + lane], -0))
                weights[offset + lane] = 0;
    }
    return Object.freeze({ attributes: Object.freeze({ joints, weights }), repairedVertexCount });
}
