import type { ScenePrimitive } from "../../../src/assets/glb-scene.ts";
import type { EdgeCollapsePrimitiveLod } from "../../../src/geometry/primitive-lod.ts";
/** AX-INT-GEO-011 */
function accumulateFaceQuadrics(vertices: Float32Array, indices: Uint16Array | Uint32Array): Float64Array {
    const quadrics = new Float64Array(vertices.length / 8 * 10);
    for (let offset = 0; offset < indices.length; offset += 3) {
        const ia = indices[offset]!, ib = indices[offset + 1]!, ic = indices[offset + 2]!, a = ia * 8, b = ib * 8, c = ic * 8;
        const abx = vertices[b]! - vertices[a]!, aby = vertices[b + 1]! - vertices[a + 1]!, abz = vertices[b + 2]! - vertices[a + 2]!;
        const acx = vertices[c]! - vertices[a]!, acy = vertices[c + 1]! - vertices[a + 1]!, acz = vertices[c + 2]! - vertices[a + 2]!;
        let nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
        const twiceArea = Math.hypot(nx, ny, nz);
        if (twiceArea <= 1e-12)
            continue;
        nx /= twiceArea;
        ny /= twiceArea;
        nz /= twiceArea;
        const d = -(nx * vertices[a]! + ny * vertices[a + 1]! + nz * vertices[a + 2]!);
        const values = [nx * nx, nx * ny, nx * nz, nx * d, ny * ny, ny * nz, ny * d, nz * nz, nz * d, d * d];
        for (const vertex of [ia, ib, ic])
            for (let component = 0; component < 10; component += 1) {
                const destination = vertex * 10 + component;
                quadrics[destination] = quadrics[destination]! + values[component]! * twiceArea;
            }
    }
    return quadrics;
}
/** AX-INT-GEO-020 */
function addFeatureLineQuadric(quadrics:
Float64Array, vertices: Float32Array, a: number, b: number, referenceNx: number, referenceNy: number, referenceNz: number, penalty: number): void {
    const ao = a * 8, bo = b * 8, ex = vertices[bo]! - vertices[ao]!,
    ey = vertices[bo + 1]! - vertices[ao + 1]!, ez = vertices[bo + 2]! - vertices[ao + 2]!, edgeLength = Math.hypot(ex, ey, ez);
    if (edgeLength <= 1e-12)
        return;
    let nx = ey * referenceNz - ez * referenceNy, ny = ez * referenceNx - ex * referenceNz, nz = ex * referenceNy - ey * referenceNx;
    const length = Math.hypot(nx, ny, nz);
    if (length <= 1e-12)
        return;
    nx /= length;
    ny /= length;
    nz /= length;
    const d = -(nx * vertices[ao]! + ny * vertices[ao + 1]! + nz * vertices[ao
        + 2]!), scale = penalty * edgeLength, values = [nx * nx, nx * ny, nx * nz, nx * d, ny * ny, ny * nz, ny * d, nz * nz, nz * d, d * d];
    for (const vertex of [a, b])
        for (let component = 0; component < 10; component += 1) {
            const destination = vertex * 10 + component;
            quadrics[destination] = quadrics[destination]! + values[component]! * scale;
        }
}
/** AX-INT-GEO-012 */
function evaluateQuadric(quadrics: Float64Array, a: number, b: number, x: number, y: number, z: number): number {
    const ao = a * 10, bo = b * 10;
    const q = (component: number): number => quadrics[ao + component]! + quadrics[bo + component]!;
    const value = q(0) * x * x
        + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
    return Math.max(0, value);
}
/** AX-INT-GEO-013 */
function solveQuadricPosition(quadrics: Float64Array, a: number, b: number, vertices: Float32Array, out: Float64Array): void {
    const ao = a * 10, bo = b * 10, q = (component: number): number => quadrics[ao + component]! + quadrics[bo + component]!;
    const m00 = q(0), m01 = q(1), m02 = q(2), m11 = q(4), m12 = q(5), m22 = q(7), r0 = -q(3), r1 = -q(6), r2 = -q(8);
    const determinant = m00 * (m11 * m22 - m12 * m12) - m01 * (m01 * m22 - m12 * m02) + m02 * (m01 * m12 - m11 * m02);
    if (Math.abs(determinant) > 1e-14) {
        out[0] = (r0 * (m11 * m22 - m12 * m12) - m01 * (r1 * m22 - m12 * r2) + m02 * (r1 * m12 - m11 * r2)) / determinant;
        out[1] = (m00 * (r1 * m22 - m12 * r2) - r0 * (m01 * m22 - m12 * m02) + m02 * (m01 * r2 - r1 * m02)) / determinant;
        out[2] = (m00 * (m11 * r2 - r1 * m12) - m01 * (m01 * r2 - r1 * m02) + r0 * (m01 * m12 - m11 * m02)) / determinant;
        if (Number.isFinite(out[0]) && Number.isFinite(out[1]) && Number.isFinite(out[2]))
            return;
    }
    const av = a * 8, bv = b * 8, candidates = [vertices[av]!, vertices[av + 1]!, vertices[av + 2]!, vertices[bv]!, vertices[bv + 1]!, vertices[bv
            + 2]!, (vertices[av]! + vertices[bv]!) * .5, (vertices[av + 1]! + vertices[bv + 1]!) * .5, (vertices[av + 2]! + vertices[bv + 2]!) * .5];
    let best = Infinity, bestIndex = 0;
    for (let index = 0; index < 3; index += 1) {
        const start = index * 3, cost = evaluateQuadric(quadrics, a, b, candidates[start]!, candidates[start + 1]!, candidates[start + 2]!);
        if (cost < best) {
            best = cost;
            bestIndex = start;
        }
    }
    out[0] = candidates[bestIndex]!;
    out[1] = candidates[bestIndex + 1]!;
    out[2] = candidates[bestIndex + 2]!;
}
/** AX-INT-GEO-014 */
function mergeSkinInfluences(joints: Uint16Array, weights: Float32Array, a: number, b: number, outJoints: Uint16Array, outWeights: Float32Array): void {
    const masses = new Map<number, number>();
    for (const vertex of [a, b])
        for (let slot = 0; slot < 4; slot += 1) {
            const weight = weights[vertex * 4 + slot]! * .5;
            if (weight > 0) {
                const joint = joints[vertex * 4 + slot]!;
                masses.set(joint, (masses.get(joint) ?? 0) + weight);
            }
        }
    const ordered = [...masses]
        .sort((left, right) => right[1] - left[1] || left[0] - right[0]).slice(0, 4), sum = ordered.reduce((total, entry) => total + entry[1], 0);
    for (let slot = 0; slot < 4; slot += 1) {
        outJoints[slot] = ordered[slot]?.[0] ?? 0;
        outWeights[slot] = (ordered[slot]?.[1] ?? 0) / sum;
    }
}
/** AX-INT-GEO-015 */
function skinPoint(x:
number, y: number, z: number, joints: Uint16Array, weights: Float32Array, matrixOffset: number, matrices: Float32Array, out: Float64Array): void {
    let ox = 0, oy = 0, oz = 0;
    for (let slot = 0; slot < 4; slot += 1) {
        const weight = weights[slot]!, offset = matrixOffset + joints[slot]! * 16;
        ox += weight * (matrices[offset]! * x + matrices[offset + 4]! * y + matrices[offset + 8]! * z + matrices[offset + 12]!);
        oy += weight * (matrices[offset + 1]! * x + matrices[offset + 5]! * y + matrices[offset + 9]! * z + matrices[offset + 13]!);
        oz += weight * (matrices[offset + 2]! * x + matrices[offset + 6]! * y + matrices[offset + 10]! * z + matrices[offset + 14]!);
    }
    out[0] = ox;
    out[1] = oy;
    out[2] = oz;
}
/** AX-INT-GEO-016 */
function attributeCollapsePreservesTriangles(vertices: Float32Array, indices: Uint16Array
| Uint32Array, incident: readonly number[], retained: number, removed: number, x: number, y: number, z: number, minimumFaceDot: number): boolean {
    for (const triangle of incident) {
        const offset = triangle * 3, ia = indices[offset]!, ib = indices[offset + 1]!, ic = indices[offset + 2]!;
        if ((ia === retained || ib === retained || ic === retained) && (ia === removed || ib === removed || ic === removed))
            continue;
        const point = (vertex: number, component: number):
        number => vertex === retained || vertex === removed ? component === 0 ? x : component === 1 ? y : z : vertices[vertex * 8 + component]!;
        const oa = ia * 8, ob = ib * 8,
        oc = ic * 8, oldAbx = vertices[ob]! - vertices[oa]!, oldAby = vertices[ob + 1]! - vertices[oa + 1]!, oldAbz = vertices[ob + 2]! - vertices[oa
            + 2]!, oldAcx = vertices[oc]! - vertices[oa]!, oldAcy = vertices[oc + 1]! - vertices[oa + 1]!, oldAcz = vertices[oc + 2]! - vertices[oa
            + 2]!, oldNx = oldAby * oldAcz - oldAbz * oldAcy, oldNy = oldAbz * oldAcx - oldAbx * oldAcz, oldNz = oldAbx * oldAcy - oldAby * oldAcx;
        const ax
        = point(ia, 0), ay = point(ia, 1), az = point(ia, 2), abx = point(ib, 0) - ax, aby = point(ib, 1) - ay, abz = point(ib, 2) - az, acx = point(ic,
        0) - ax, acy = point(ic, 1) - ay, acz = point(ic, 2) - az, nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
        const oldLength = Math.hypot(oldNx, oldNy, oldNz), newLength = Math.hypot(nx, ny, nz);
        if (newLength <= 1e-12 || oldLength <= 1e-12 || (oldNx * nx + oldNy * ny + oldNz * nz) / (oldLength * newLength) < minimumFaceDot)
            return false;
    }
    return true;
}
/** AX-INT-GEO-018 */
function poseCollapsePreservesTriangles(sourceVertices: Float32Array, sourceIndices: Uint16Array | Uint32Array, sourceJoints:
Uint16Array, sourceWeights: Float32Array, triangleSources: Uint32Array, vertices: Float32Array, indices: Uint16Array | Uint32Array, joints:
Uint16Array, weights: Float32Array, incident: readonly number[], retained: number, removed: number, x: number, y: number, z: number, mergedJoints:
Uint16Array, mergedWeights: Float32Array, matrices: Float32Array, poseCount: number, poseStride: number, minimumFaceDot: number): boolean {
    const oldPoints
    = [new Float64Array(3), new Float64Array(3), new Float64Array(3)], newPoints = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
    for (const triangle of incident) {
        const offset
        = triangle * 3, triangleIndices = [indices[offset]!, indices[offset + 1]!, indices[offset + 2]!], sourceOffset = triangleSources[triangle]! * 3;
        if (triangleIndices.includes(retained) && triangleIndices.includes(removed))
            continue;
        for (let pose = 0; pose < poseCount; pose += 1) {
            const matrixOffset = pose * poseStride;
            for (let corner = 0; corner < 3; corner += 1) {
                const vertex = triangleIndices[corner]!,
                vertexOffset = vertex * 8, sourceVertex = sourceIndices[sourceOffset + corner]!, sourceVertexOffset = sourceVertex * 8;
                skinPoint(sourceVertices[sourceVertexOffset]!,
                sourceVertices[sourceVertexOffset + 1]!, sourceVertices[sourceVertexOffset + 2]!, sourceJoints.subarray(sourceVertex * 4,
                sourceVertex * 4 + 4), sourceWeights.subarray(sourceVertex * 4, sourceVertex * 4 + 4), matrixOffset, matrices, oldPoints[corner]!);
                if (vertex === retained || vertex === removed)
                    skinPoint(x, y, z, mergedJoints, mergedWeights, matrixOffset, matrices, newPoints[corner]!);
                else
                    skinPoint(vertices[vertexOffset]!, vertices[vertexOffset + 1]!, vertices[vertexOffset + 2]!, joints
                        .subarray(vertex * 4, vertex * 4 + 4), weights.subarray(vertex * 4, vertex * 4 + 4), matrixOffset, matrices, newPoints[corner]!);
            }
            const oldAbx = oldPoints[1]![0]! - oldPoints[0]![0]!,
            oldAby = oldPoints[1]![1]! - oldPoints[0]![1]!, oldAbz = oldPoints[1]![2]! - oldPoints[0]![2]!, oldAcx
            = oldPoints[2]![0]! - oldPoints[0]![0]!, oldAcy = oldPoints[2]![1]! - oldPoints[0]![1]!, oldAcz = oldPoints[2]![2]! - oldPoints[0]![2]!,
            oldNx = oldAby * oldAcz - oldAbz * oldAcy, oldNy = oldAbz * oldAcx - oldAbx * oldAcz, oldNz = oldAbx * oldAcy - oldAby * oldAcx;
            const newAbx = newPoints[1]![0]! - newPoints[0]![0]!, newAby = newPoints[1]![1]! - newPoints[0]![1]!, newAbz
            = newPoints[1]![2]! - newPoints[0]![2]!, newAcx = newPoints[2]![0]! - newPoints[0]![0]!, newAcy = newPoints[2]![1]! - newPoints[0]![1]!,
            newAcz = newPoints[2]![2]! - newPoints[0]![2]!, newNx = newAby * newAcz - newAbz * newAcy, newNy = newAbz * newAcx - newAbx * newAcz,
            newNz = newAbx * newAcy - newAby * newAcx, oldLength = Math.hypot(oldNx, oldNy, oldNz), newLength = Math.hypot(newNx, newNy, newNz);
            if (oldLength <= 1e-12 || newLength <= 1e-12 || (oldNx * newNx + oldNy * newNy + oldNz * newNz) / (oldLength * newLength) < minimumFaceDot)
                return false;
        }
    }
    return true;
}
/** AX-INT-GEO-019 */
function skinTriangleNormal(vertices: Float32Array, indices: Uint16Array
| Uint32Array, joints: Uint16Array, weights: Float32Array, triangle: number, matrixOffset: number, matrices: Float32Array, out: Float64Array): void {
    const points = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
    for (let corner = 0; corner < 3; corner += 1) {
        const vertex = indices[triangle * 3 + corner]!, offset = vertex * 8;
        skinPoint(vertices[offset]!, vertices[offset + 1]!, vertices[offset
            + 2]!, joints.subarray(vertex * 4, vertex * 4 + 4), weights.subarray(vertex * 4, vertex * 4 + 4), matrixOffset, matrices, points[corner]!);
    }
    const abx = points[1]![0]! - points[0]![0]!, aby = points[1]![1]! - points[0]![1]!, abz = points[1]![2]! - points[0]![2]!,
    acx = points[2]![0]! - points[0]![0]!, acy = points[2]![1]! - points[0]![1]!, acz = points[2]![2]! - points[0]![2]!,
    nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx, length = Math.hypot(nx, ny, nz);
    if (length <= 1e-12) {
        out.fill(0);
        return;
    }
    out[0] = nx / length;
    out[1] = ny / length;
    out[2] = nz / length;
}
interface Candidate {
    readonly a: number;
    readonly b: number;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly cost: number;
    readonly mergedJoints: Uint16Array;
    readonly mergedWeights: Float32Array;
}
/** AX-GEO-006 */
export function createPoseAwareAttributeLod(source: ScenePrimitive, poseJointMatrices: Float32Array, poseCount: number, targetTriangleRatio: number,
maximumPositionError: number, maximumNormalRadians: number, maximumUvDistance: number, maximumInfluenceDistance: number): EdgeCollapsePrimitiveLod {
    const skin = source.skinAttributes, sourceVertexCount = source.vertices.length / 8, sourceTriangleCount = source.indices.length / 3;
    if (skin === undefined || !(source.vertices instanceof Float32Array)
        || source.vertices.length < 24 || source.vertices.length % 8 !== 0 || (!(source.indices instanceof Uint16Array) && !(source
        .indices instanceof Uint32Array)) || source.indices.length < 3 || source.indices.length % 3 !== 0 || skin.joints.length !== sourceVertexCount * 4
        || skin.weights.length !== sourceVertexCount * 4 || !(poseJointMatrices instanceof Float32Array) || !Number.isInteger(poseCount)
        || poseCount < 1 || poseCount > 32 || !Number.isFinite(targetTriangleRatio) || targetTriangleRatio < .1 || targetTriangleRatio > .95
        || !Number.isFinite(maximumPositionError) || maximumPositionError <= 0 || maximumPositionError > 1e6 || !Number.isFinite(maximumNormalRadians)
        || maximumNormalRadians < 0 || maximumNormalRadians > Math.PI / 2 || !Number.isFinite(maximumUvDistance) || maximumUvDistance
        < 0 || maximumUvDistance > 4 || !Number.isFinite(maximumInfluenceDistance) || maximumInfluenceDistance < 0 || maximumInfluenceDistance > 2)
        throw new RangeError("pose-aware LOD input is invalid");
    let maximumJoint = 0;
    for (let vertex = 0; vertex < sourceVertexCount; vertex += 1) {
        let sum = 0;
        for (let slot = 0; slot < 4; slot += 1) {
            const weight = skin.weights[vertex * 4 + slot]!, joint = skin.joints[vertex * 4 + slot]!;
            if (!Number.isFinite(weight) || weight < 0)
                throw new RangeError("pose-aware LOD influence is invalid");
            sum += weight;
            if (weight > 0)
                maximumJoint = Math.max(maximumJoint, joint);
        }
        if (Math.abs(sum - 1) > 2e-5)
            throw new RangeError("pose-aware LOD weights are not normalized");
        const offset = vertex * 8, normalLength = Math.hypot(source.vertices[offset + 3]!, source.vertices[offset + 4]!, source.vertices[offset + 5]!);
        for (let component = 0; component < 8; component += 1)
            if (!Number.isFinite(source.vertices[offset + component]))
                throw new RangeError("pose-aware LOD vertex is not finite");
        if (Math.abs(normalLength - 1) > 2e-4)
            throw new RangeError("pose-aware LOD normal is not normalized");
    }
    const jointCount = maximumJoint + 1, poseStride = jointCount * 16;
    if (poseJointMatrices.length !== poseCount * poseStride)
        throw new RangeError("pose-aware LOD pose storage is invalid");
    for (const value of poseJointMatrices)
        if (!Number.isFinite(value))
            throw new RangeError("pose-aware LOD matrix is not finite");
    for (const index of source.indices)
        if (index >= sourceVertexCount)
            throw new RangeError("pose-aware LOD index is invalid");
    let vertices = source.vertices.slice(), indices: Uint16Array | Uint32Array = source.indices.slice(), joints = skin.joints
        .slice(), weights
        = skin.weights.slice(), sourceVertices = Uint32Array.from({ length: sourceVertexCount }, (_, index) => index), triangleSources = Uint32Array
        .from({ length: sourceTriangleCount }, (_, index) => index), removedDegenerateCount = 0, maximumCollapseDistance = 0, passCount = 0;
    const targetTriangles = Math.ceil(sourceTriangleCount * targetTriangleRatio),
    normalDotLimit = Math.cos(maximumNormalRadians), uvLimitSquared = maximumUvDistance * maximumUvDistance,
    positionScratch = new Float64Array(3), skinnedA = new Float64Array(3), skinnedB = new Float64Array(3), skinnedMerged = new Float64Array(3);
    while (indices.length / 3 > targetTriangles && passCount < 32) {
        const count = vertices.length / 8,
        quadrics = accumulateFaceQuadrics(vertices, indices), edgeCounts = new Map<string, number>(), edgeFirstNormals = new Map<string, readonly [
            number,
            number,
            number
        ]>(), edgeTriangles = new Map<string, [
            number,
            number
        ]>(), incident: number[][] = Array.from({ length: count }, () => []), duplicateLocked = new Uint8Array(count),
        constraintDegree = new Uint8Array(count), constraintEdges = new Set<string>(), positionOwners = new Map<string, number>();
        for (let offset = 0; offset < indices.length; offset += 3) {
            const triangle = offset / 3, a = indices[offset]!, b = indices[offset
                + 1]!, c = indices[offset + 2]!, ao = a * 8, bo = b * 8, co = c * 8, abx = vertices[bo]! - vertices[ao]!, aby = vertices[bo
                + 1]! - vertices[ao + 1]!, abz = vertices[bo + 2]! - vertices[ao + 2]!, acx = vertices[co]! - vertices[ao]!, acy = vertices[co
                + 1]! - vertices[ao
                + 1]!, acz = vertices[co + 2]! - vertices[ao + 2]!, nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz
                = abx * acy - aby * acx, faceLength = Math.hypot(nx, ny, nz), faceNormal = [nx / faceLength, ny / faceLength, nz / faceLength] as const;
            incident[a]!.push(triangle);
            incident[b]!.push(triangle);
            incident[c]!.push(triangle);
            for (const [left, right] of [[a, b], [b, c], [c, a]] as const) {
                const low = Math.min(left, right),
                high = Math.max(left, right), key = `${low}:${high}`, firstNormal = edgeFirstNormals.get(key), triangles = edgeTriangles.get(key);
                edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
                if (triangles === undefined)
                    edgeTriangles.set(key, [triangle, -1]);
                else if (triangles[1] < 0)
                    triangles[1] = triangle;
                if (firstNormal === undefined)
                    edgeFirstNormals.set(key, faceNormal);
                else if (firstNormal[0] * faceNormal[0] + firstNormal[1] * faceNormal[1] + firstNormal[2] * faceNormal[2] < normalDotLimit) {
                    constraintEdges.add(key);
                    constraintDegree[low] = constraintDegree[low]! + 1;
                    constraintDegree[high] = constraintDegree[high]! + 1;
                }
            }
        }
        for (let vertex = 0; vertex < count; vertex += 1) {
            const offset = vertex * 8, key = `${vertices[offset]},${vertices[offset + 1]},${vertices[offset + 2]}`, owner = positionOwners.get(key);
            if (owner === undefined)
                positionOwners.set(key, vertex);
            else {
                duplicateLocked[owner] = 1;
                duplicateLocked[vertex] = 1;
            }
        }
        for (const [key, edgeCount] of edgeCounts)
            if (edgeCount === 1) {
                const separator = key.indexOf(":"), a = Number(key.slice(0, separator)), b = Number(key.slice(separator + 1));
                if (!constraintEdges.has(key)) {
                    constraintEdges.add(key);
                    constraintDegree[a] = constraintDegree[a]! + 1;
                    constraintDegree[b] = constraintDegree[b]! + 1;
                }
            }
        const poseNormalA = new Float64Array(3), poseNormalB = new Float64Array(3);
        for (const [key, triangles] of edgeTriangles)
            if (triangles[1] >= 0) {
                const separator = key.indexOf(":"), a = Number(key.slice(0, separator)), b = Number(key.slice(separator + 1));
                for (let pose = 0; pose < poseCount; pose += 1) {
                    skinTriangleNormal(vertices, indices, joints, weights, triangles[0], pose * poseStride, poseJointMatrices, poseNormalA);
                    skinTriangleNormal(vertices, indices, joints, weights, triangles[1], pose * poseStride, poseJointMatrices, poseNormalB);
                    if (poseNormalA[0]! * poseNormalB[0]! + poseNormalA[1]! * poseNormalB[1]! + poseNormalA[2]! * poseNormalB[2]! < normalDotLimit) {
                        if (!constraintEdges.has(key)) {
                            constraintEdges.add(key);
                            constraintDegree[a] = constraintDegree[a]! + 1;
                            constraintDegree[b] = constraintDegree[b]! + 1;
                        }
                        break;
                    }
                }
            }
        for (const key of constraintEdges) {
            const separator = key.indexOf(":"), a = Number(key.slice(0, separator)), b = Number(key.slice(separator + 1)), normal = edgeFirstNormals.get(key);
            if (normal !== undefined)
                addFeatureLineQuadric(quadrics, vertices, a, b, normal[0], normal[1], normal[2], 10);
        }
        const candidates: Candidate[] = [];
        for (const [key, edgeCount] of edgeCounts) {
            const constrained = constraintEdges.has(key);
            if (edgeCount !== 2 && !constrained)
                continue;
            const separator = key.indexOf(":"), a = Number(key.slice(0, separator)), b = Number(key.slice(separator + 1)), ao = a * 8, bo = b * 8;
            if (duplicateLocked[a] || duplicateLocked[b]
                || (constraintDegree[a]! > 0 || constraintDegree[b]! > 0) && (!constrained || constraintDegree[a]! > 2 || constraintDegree[b]! > 2))
                continue;
            const normalDot = vertices[ao + 3]! * vertices[bo + 3]! + vertices[ao + 4]! * vertices[bo
                + 4]! + vertices[ao + 5]! * vertices[bo + 5]!, du = vertices[ao + 6]! - vertices[bo + 6]!, dv = vertices[ao + 7]! - vertices[bo + 7]!;
            if (normalDot < normalDotLimit || du * du + dv * dv > uvLimitSquared)
                continue;
            let influenceDistance = 0;
            for (let slot = 0; slot < 4; slot += 1) {
                const joint = joints[a * 4 + slot]!, left = weights[a * 4 + slot]!;
                if (left === 0)
                    continue;
                let right = 0;
                for (let other = 0; other < 4; other += 1)
                    if (joints[b * 4 + other] === joint)
                        right += weights[b * 4 + other]!;
                influenceDistance += Math.abs(left - right);
            }
            for (let slot = 0; slot < 4; slot += 1) {
                const joint = joints[b * 4 + slot]!, right = weights[b * 4 + slot]!;
                if (right === 0)
                    continue;
                let present = false;
                for (let other = 0; other < 4; other += 1)
                    if (weights[a * 4 + other]! > 0 && joints[a * 4 + other] === joint)
                        present = true;
                if (!present)
                    influenceDistance += right;
            }
            if (influenceDistance > maximumInfluenceDistance)
                continue;
            solveQuadricPosition(quadrics, a, b, vertices, positionScratch);
            const proposedPositions = [[positionScratch[0]!, positionScratch[1]!,
                    positionScratch[2]!], [vertices[ao]!, vertices[ao + 1]!, vertices[ao + 2]!], [vertices[bo]!, vertices[bo + 1]!, vertices[bo
                        + 2]!], [(vertices[ao]! + vertices[bo]!) * .5,
                    (vertices[ao + 1]! + vertices[bo + 1]!) * .5, (vertices[ao + 2]! + vertices[bo + 2]!) * .5]];
            proposedPositions.sort((left, right) =>
            evaluateQuadric(quadrics, a, b, left[0]!, left[1]!, left[2]!) - evaluateQuadric(quadrics, a, b, right[0]!, right[1]!, right[2]!));
            const validPosition = proposedPositions.find(position => attributeCollapsePreservesTriangles(vertices,
            indices, [...incident[a]!, ...incident[b]!], a, b, position[0]!, position[1]!, position[2]!, normalDotLimit));
            if (validPosition === undefined)
                continue;
            positionScratch[0] = validPosition[0]!;
            positionScratch[1] = validPosition[1]!;
            positionScratch[2] = validPosition[2]!;
            const mergedJoints = new Uint16Array(4), mergedWeights = new Float32Array(4);
            mergeSkinInfluences(joints, weights, a, b, mergedJoints, mergedWeights);
            let poseError = 0;
            const aJoints = joints.subarray(a * 4, a * 4 + 4),
            aWeights = weights.subarray(a * 4, a * 4 + 4), bJoints = joints.subarray(b * 4, b * 4 + 4), bWeights = weights.subarray(b * 4, b * 4 + 4);
            for (let pose = 0; pose < poseCount; pose += 1) {
                const matrixOffset = pose * poseStride;
                skinPoint(vertices[ao]!, vertices[ao + 1]!, vertices[ao + 2]!, aJoints, aWeights, matrixOffset, poseJointMatrices, skinnedA);
                skinPoint(vertices[bo]!, vertices[bo + 1]!, vertices[bo + 2]!, bJoints, bWeights, matrixOffset, poseJointMatrices, skinnedB);
                skinPoint(positionScratch[0]!,
                positionScratch[1]!, positionScratch[2]!, mergedJoints, mergedWeights, matrixOffset, poseJointMatrices, skinnedMerged);
                poseError
                    = Math
                        .max(poseError,
                        Math.hypot(skinnedMerged[0]! - skinnedA[0]!, skinnedMerged[1]! - skinnedA[1]!, skinnedMerged[2]! - skinnedA[2]!),
                        Math.hypot(skinnedMerged[0]! - skinnedB[0]!, skinnedMerged[1]! - skinnedB[1]!, skinnedMerged[2]! - skinnedB[2]!));
            }
            if (poseError > maximumPositionError)
                continue;
            if (!poseCollapsePreservesTriangles(source.vertices, source.indices, skin
                .joints,
                skin.weights, triangleSources, vertices, indices, joints, weights, [...incident[a]!, ...incident[b]!], a, b, positionScratch[0]!,
                positionScratch[1]!, positionScratch[2]!, mergedJoints, mergedWeights, poseJointMatrices, poseCount, poseStride, normalDotLimit))
                continue;
            const cost = evaluateQuadric(quadrics, a, b, positionScratch[0]!, positionScratch[1]!,
            positionScratch[2]!) + poseError * poseError + (1 - normalDot) + du * du + dv * dv + influenceDistance * influenceDistance;
            candidates.push({ a, b, x: positionScratch[0]!, y: positionScratch[1]!, z: positionScratch[2]!, cost, mergedJoints, mergedWeights });
        }
        candidates.sort((left, right) => left.cost - right.cost || left.a - right.a || left.b - right.b);
        if (candidates.length === 0)
            break;
        const collapse = Uint32Array.from({ length: count }, (_, index) => index), selected = new Uint8Array(count);
        let accepted = 0;
        for (const candidate of candidates) {
            if (selected[candidate.a] || selected[candidate.b])
                continue;
            collapse[candidate.b] = candidate.a;
            const ao = candidate.a * 8, bo = candidate.b * 8;
            vertices[ao] = candidate.x;
            vertices[ao + 1] = candidate.y;
            vertices[ao + 2] = candidate.z;
            const nx = vertices[ao + 3]! + vertices[bo
                + 3]!, ny = vertices[ao + 4]! + vertices[bo + 4]!, nz = vertices[ao + 5]! + vertices[bo + 5]!, length = Math.hypot(nx, ny, nz);
            vertices[ao + 3] = nx / length;
            vertices[ao + 4] = ny / length;
            vertices[ao + 5] = nz / length;
            vertices[ao + 6] = (vertices[ao + 6]! + vertices[bo + 6]!) * .5;
            vertices[ao + 7] = (vertices[ao + 7]! + vertices[bo + 7]!) * .5;
            joints.set(candidate.mergedJoints, candidate.a * 4);
            weights.set(candidate.mergedWeights, candidate.a * 4);
            selected[candidate.a] = 1;
            selected[candidate.b] = 1;
            for (const triangle of [...incident[candidate.a]!, ...incident[candidate.b]!])
                for (let corner = 0; corner < 3; corner += 1)
                    selected[indices[triangle * 3 + corner]!] = 1;
            maximumCollapseDistance = Math
                .max(maximumCollapseDistance, Math.hypot(vertices[bo]! - candidate.x, vertices[bo + 1]! - candidate.y, vertices[bo + 2]! - candidate.z));
            accepted += 1;
            if (indices.length / 3 - accepted >= targetTriangles)
                continue;
            break;
        }
        if (accepted === 0)
            break;
        const remapped = new Uint32Array(indices.length), remappedTriangleSources = new Uint32Array(indices.length / 3);
        let usedCount = 0;
        for (let offset = 0; offset < indices.length; offset += 3) {
            const a = collapse[indices[offset]!]!, b = collapse[indices[offset + 1]!]!, c = collapse[indices[offset + 2]!]!;
            if (a === b || b === c || a === c) {
                removedDegenerateCount += 1;
                continue;
            }
            remappedTriangleSources[usedCount / 3] = triangleSources[offset / 3]!;
            remapped[usedCount++] = a;
            remapped[usedCount++] = b;
            remapped[usedCount++] = c;
        }
        const used = new Uint8Array(count);
        for (let index = 0; index < usedCount; index += 1)
            used[remapped[index]!] = 1;
        const map = new Uint32Array(count);
        let nextCount = 0;
        for (let vertex = 0; vertex < count; vertex += 1)
            if (used[vertex])
                map[vertex] = nextCount++;
        const nextVertices = new Float32Array(nextCount * 8),
        nextJoints = new Uint16Array(nextCount * 4), nextWeights = new Float32Array(nextCount * 4), nextSources = new Uint32Array(nextCount);
        for (let vertex = 0; vertex < count; vertex += 1)
            if (used[vertex]) {
                const next = map[vertex]!;
                nextVertices.set(vertices.subarray(vertex * 8, vertex * 8 + 8), next * 8);
                nextJoints.set(joints.subarray(vertex * 4, vertex * 4 + 4), next * 4);
                nextWeights.set(weights.subarray(vertex * 4, vertex * 4 + 4), next * 4);
                nextSources[next] = sourceVertices[vertex]!;
            }
        const nextIndices = nextCount <= 65536 ? new Uint16Array(usedCount) : new Uint32Array(usedCount);
        for (let index = 0; index < usedCount; index += 1)
            nextIndices[index] = map[remapped[index]!]!;
        vertices = nextVertices;
        joints = nextJoints;
        weights = nextWeights;
        sourceVertices = nextSources;
        indices = nextIndices;
        triangleSources = remappedTriangleSources.slice(0, usedCount / 3);
        passCount += 1;
    }
    const count = vertices.length / 8;
    let cx = 0, cy = 0, cz = 0;
    for (let vertex = 0; vertex < count; vertex += 1) {
        cx += vertices[vertex * 8]!;
        cy += vertices[vertex * 8 + 1]!;
        cz += vertices[vertex * 8 + 2]!;
    }
    cx /= count;
    cy /= count;
    cz /= count;
    let radiusSquared = 0;
    for (let vertex = 0; vertex < count; vertex += 1)
        radiusSquared
            = Math.max(radiusSquared, (vertices[vertex * 8]! - cx) ** 2 + (vertices[vertex * 8 + 1]! - cy) ** 2 + (vertices[vertex * 8 + 2]! - cz) ** 2);
    return { vertices, indices, skinAttributes:
    { joints, weights }, sourceVertices, material: source.material, boundingCenter: new Float32Array([cx, cy, cz]), boundingRadius: Math
            .sqrt(radiusSquared), sourceVertexCount, sourceTriangleCount, removedDegenerateCount, maximumPositionError, passCount, maximumCollapseDistance };
}
