import type { ScenePrimitive, SceneSkin } from "../assets/glb-scene.ts";
export interface JointInfluenceBounds {
    readonly centers: Float32Array;
    readonly radii: Float32Array;
    readonly used: Uint8Array;
    readonly jointCount: number;
}
function validAffine(matrix: Float32Array, offset: number): boolean {
    for (let component = 0; component < 16; component += 1)
        if (!Number.isFinite(matrix[offset + component]))
            return false;
    return Math.abs(matrix[offset
        + 3]!) <= 1e-6 && Math.abs(matrix[offset + 7]!) <= 1e-6 && Math.abs(matrix[offset + 11]!) <= 1e-6 && Math.abs(matrix[offset + 15]! - 1) <= 1e-6;
}
/** AX-ANI-014 */
export function createJointInfluenceBounds(primitive: ScenePrimitive, skin: SceneSkin): JointInfluenceBounds {
    const jointCount = skin.joints.length, attributes = primitive.skinAttributes;
    if (jointCount < 1 || jointCount > 96 || attributes
        === undefined || skin.inverseBindMatrices.length !== jointCount * 16 || primitive.vertices.length < 8 || primitive.vertices.length % 8 !== 0)
        throw new RangeError("joint influence bound input is invalid");
    const vertexCount = primitive.vertices.length / 8;
    if (attributes.joints.length !== vertexCount * 4 || attributes.weights.length !== vertexCount * 4)
        throw new RangeError("joint influence storage is invalid");
    for (let joint = 0; joint < jointCount; joint += 1)
        if (!validAffine(skin.inverseBindMatrices, joint * 16))
            throw new RangeError("inverse bind matrix is invalid");
    const minimum = new Float64Array(jointCount * 3)
        .fill(Number.POSITIVE_INFINITY), maximum = new Float64Array(jointCount * 3).fill(Number.NEGATIVE_INFINITY), used = new Uint8Array(jointCount);
    for (let vertex = 0; vertex < vertexCount; vertex += 1) {
        const vertexOffset
        = vertex * 8, x = primitive.vertices[vertexOffset]!, y = primitive.vertices[vertexOffset + 1]!, z = primitive.vertices[vertexOffset + 2]!;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z))
            throw new RangeError("vertex position is invalid");
        let weightSum = 0;
        for (let influence = 0; influence < 4; influence += 1) {
            const influenceOffset = vertex * 4 + influence, joint = attributes.joints[influenceOffset]!, weight = attributes.weights[influenceOffset]!;
            if (joint >= jointCount || !Number.isFinite(weight) || weight < 0)
                throw new RangeError("joint influence is invalid");
            weightSum += weight;
            if (weight === 0)
                continue;
            const matrixOffset = joint * 16, px = skin.inverseBindMatrices[matrixOffset]! * x + skin.inverseBindMatrices[matrixOffset + 4]! * y + skin
                .inverseBindMatrices[matrixOffset + 8]! * z + skin.inverseBindMatrices[matrixOffset + 12]!, py = skin.inverseBindMatrices[matrixOffset
                + 1]! * x + skin.inverseBindMatrices[matrixOffset + 5]! * y + skin.inverseBindMatrices[matrixOffset + 9]! * z + skin
                .inverseBindMatrices[matrixOffset + 13]!, pz = skin.inverseBindMatrices[matrixOffset + 2]! * x + skin.inverseBindMatrices[matrixOffset
                + 6]! * y + skin.inverseBindMatrices[matrixOffset + 10]! * z + skin.inverseBindMatrices[matrixOffset + 14]!, boundOffset = joint * 3;
            if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz))
                throw new RangeError("joint-local position is invalid");
            minimum[boundOffset] = Math.min(minimum[boundOffset]!, px);
            maximum[boundOffset] = Math.max(maximum[boundOffset]!, px);
            minimum[boundOffset + 1] = Math.min(minimum[boundOffset + 1]!, py);
            maximum[boundOffset + 1] = Math.max(maximum[boundOffset + 1]!, py);
            minimum[boundOffset + 2] = Math.min(minimum[boundOffset + 2]!, pz);
            maximum[boundOffset + 2] = Math.max(maximum[boundOffset + 2]!, pz);
            used[joint] = 1;
        }
        if (Math.abs(weightSum - 1) > 1e-5)
            throw new RangeError("joint weights are not normalized");
    }
    const centers = new Float32Array(jointCount * 3), radii = new Float32Array(jointCount);
    for (let joint = 0; joint < jointCount; joint += 1)
        if (used[joint])
            for (let component = 0; component < 3; component += 1) {
                const offset = joint * 3 + component;
                centers[offset] = (minimum[offset]! + maximum[offset]!) * 0.5;
            }
    for (let vertex = 0; vertex < vertexCount; vertex += 1)
        for (let influence = 0; influence < 4; influence += 1) {
            const influenceOffset = vertex * 4 + influence, weight = attributes.weights[influenceOffset]!;
            if (weight === 0)
                continue;
            const joint = attributes.joints[influenceOffset]!, matrixOffset
            = joint * 16, vertexOffset = vertex * 8, x = primitive.vertices[vertexOffset]!, y = primitive.vertices[vertexOffset + 1]!, z = primitive
                .vertices[vertexOffset + 2]!, px = skin.inverseBindMatrices[matrixOffset]! * x + skin.inverseBindMatrices[matrixOffset + 4]! * y + skin
                .inverseBindMatrices[matrixOffset + 8]! * z + skin.inverseBindMatrices[matrixOffset + 12]!, py = skin.inverseBindMatrices[matrixOffset
                + 1]! * x + skin.inverseBindMatrices[matrixOffset + 5]! * y + skin.inverseBindMatrices[matrixOffset + 9]! * z + skin
                .inverseBindMatrices[matrixOffset + 13]!, pz = skin.inverseBindMatrices[matrixOffset + 2]! * x + skin.inverseBindMatrices[matrixOffset
                + 6]! * y
                + skin.inverseBindMatrices[matrixOffset + 10]! * z + skin.inverseBindMatrices[matrixOffset + 14]!, centerOffset
                = joint * 3, distance = Math.hypot(px - centers[centerOffset]!, py - centers[centerOffset + 1]!, pz - centers[centerOffset + 2]!);
            radii[joint] = Math.max(radii[joint]!, distance);
        }
    return { centers, radii, used, jointCount };
}
/** AX-ANI-015 */
export function updateJointInfluenceBound(outputCenter: Float32Array, bounds: JointInfluenceBounds, jointMatrices: Float32Array): number {
    const count = bounds.jointCount;
    if (outputCenter.length < 3 || count < 1 || count > 96 || bounds.centers.length !== count * 3 || bounds
        .radii.length !== count || bounds.used.length !== count || jointMatrices.length !== count * 16 || outputCenter.buffer === bounds.centers.buffer)
        throw new RangeError("joint influence bound storage is invalid");
    let minX = Number.POSITIVE_INFINITY, minY = Number.POSITIVE_INFINITY,
    minZ = Number.POSITIVE_INFINITY, maxX = Number.NEGATIVE_INFINITY, maxY = Number.NEGATIVE_INFINITY, maxZ = Number.NEGATIVE_INFINITY, usedCount = 0;
    for (let joint = 0; joint < count; joint += 1) {
        if (bounds.used[joint] !== 0
            && bounds.used[joint] !== 1 || !Number.isFinite(bounds.radii[joint]) || bounds.radii[joint]! < 0 || !validAffine(jointMatrices, joint * 16))
            throw new RangeError("joint influence bound data is invalid");
        if (!bounds.used[joint])
            continue;
        const centerOffset = joint * 3,
        matrixOffset = joint * 16, x = bounds.centers[centerOffset]!, y = bounds.centers[centerOffset + 1]!, z = bounds.centers[centerOffset + 2]!;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z))
            throw new RangeError("joint influence center is invalid");
        const tx = jointMatrices[matrixOffset]! * x + jointMatrices[matrixOffset + 4]! * y + jointMatrices[matrixOffset + 8]! * z + jointMatrices[matrixOffset
            + 12]!, ty = jointMatrices[matrixOffset + 1]! * x + jointMatrices[matrixOffset + 5]! * y + jointMatrices[matrixOffset
            + 9]! * z + jointMatrices[matrixOffset + 13]!, tz = jointMatrices[matrixOffset + 2]! * x + jointMatrices[matrixOffset
            + 6]! * y
            + jointMatrices[matrixOffset + 10]! * z + jointMatrices[matrixOffset + 14]!, sx = Math.hypot(jointMatrices[matrixOffset]!,
            jointMatrices[matrixOffset + 1]!, jointMatrices[matrixOffset + 2]!), sy = Math.hypot(jointMatrices[matrixOffset
            + 4]!, jointMatrices[matrixOffset + 5]!, jointMatrices[matrixOffset + 6]!), sz = Math.hypot(jointMatrices[matrixOffset
            + 8]!, jointMatrices[matrixOffset + 9]!, jointMatrices[matrixOffset + 10]!), radius = bounds.radii[joint]! * Math.max(sx, sy, sz);
        if (!Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz) || !Number.isFinite(radius))
            throw new RangeError("transformed joint influence bound is invalid");
        minX = Math.min(minX, tx - radius);
        minY = Math.min(minY, ty - radius);
        minZ = Math.min(minZ, tz - radius);
        maxX = Math.max(maxX, tx + radius);
        maxY = Math.max(maxY, ty + radius);
        maxZ = Math.max(maxZ, tz + radius);
        usedCount += 1;
    }
    if (usedCount === 0)
        throw new RangeError("joint influence bounds contain no used joints");
    const centerX = (minX
        + maxX) * 0.5, centerY = (minY + maxY) * 0.5, centerZ = (minZ + maxZ) * 0.5, radius = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.5;
    outputCenter[0] = centerX;
    outputCenter[1] = centerY;
    outputCenter[2] = centerZ;
    return radius;
}
