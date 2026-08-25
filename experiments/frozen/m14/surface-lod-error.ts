import type { ScenePrimitive } from "../../../src/assets/glb-scene.ts";
import type { EdgeCollapsePrimitiveLod } from "../../../src/geometry/primitive-lod.ts";
interface SurfaceBvh {
    readonly order: Uint32Array;
    readonly minimum: Float64Array;
    readonly maximum: Float64Array;
    readonly left: Int32Array;
    readonly right: Int32Array;
    readonly start: Uint32Array;
    readonly count: Uint32Array;
    readonly nodeCount: number;
}
/** AX-INT-GEO-001 */
function skinSurfaceVertices(primitive: ScenePrimitive, jointMatrices: Float32Array): Float64Array {
    const skin = primitive.skinAttributes!;
    const positions = new Float64Array(primitive.vertices.length / 8 * 3);
    for (let vertex = 0; vertex < positions.length / 3; vertex += 1) {
        const source = vertex * 8, x = primitive.vertices[source]!, y = primitive.vertices[source + 1]!, z = primitive.vertices[source + 2]!;
        let outputX = 0, outputY = 0, outputZ = 0;
        for (let slot = 0; slot < 4; slot += 1) {
            const weight = skin.weights[vertex * 4 + slot]!, matrix = skin.joints[vertex * 4 + slot]! * 16;
            outputX += weight * (jointMatrices[matrix]! * x + jointMatrices[matrix + 4]! * y + jointMatrices[matrix + 8]! * z + jointMatrices[matrix + 12]!);
            outputY += weight * (jointMatrices[matrix
                + 1]! * x + jointMatrices[matrix + 5]! * y + jointMatrices[matrix + 9]! * z + jointMatrices[matrix + 13]!);
            outputZ += weight * (jointMatrices[matrix
                + 2]! * x + jointMatrices[matrix + 6]! * y + jointMatrices[matrix + 10]! * z + jointMatrices[matrix + 14]!);
        }
        positions[vertex * 3] = outputX;
        positions[vertex * 3 + 1] = outputY;
        positions[vertex * 3 + 2] = outputZ;
    }
    return positions;
}
/** AX-INT-GEO-002 */
function triangleBounds(positions:
Float64Array, indices: Uint16Array | Uint32Array, triangle: number, minimum: Float64Array, maximum: Float64Array, centroid: Float64Array): void {
    const offset = triangle * 3, a = indices[offset]! * 3, b = indices[offset + 1]! * 3, c = indices[offset + 2]! * 3;
    for (let component = 0; component < 3; component += 1) {
        const av = positions[a + component]!, bv = positions[b + component]!, cv = positions[c + component]!;
        minimum[triangle * 3 + component] = Math.min(av, bv, cv);
        maximum[triangle * 3 + component] = Math.max(av, bv, cv);
        centroid[triangle * 3 + component] = (av + bv + cv) / 3;
    }
}
/** AX-INT-GEO-003 */
function buildSurfaceBvh(positions: Float64Array, indices: Uint16Array | Uint32Array): SurfaceBvh {
    const triangleCount = indices.length / 3, order = new Uint32Array(triangleCount), triangleMinimum
    = new Float64Array(triangleCount * 3), triangleMaximum = new Float64Array(triangleCount * 3), centroid = new Float64Array(triangleCount * 3),
    capacity = triangleCount * 2, minimum = new Float64Array(capacity * 3), maximum = new Float64Array(capacity * 3),
    left = new Int32Array(capacity), right = new Int32Array(capacity), start = new Uint32Array(capacity), count = new Uint32Array(capacity);
    left.fill(-1);
    right.fill(-1);
    for (let triangle = 0; triangle < triangleCount; triangle += 1) {
        order[triangle] = triangle;
        triangleBounds(positions, indices, triangle, triangleMinimum, triangleMaximum, centroid);
    }
    let nodeCount = 0;
    const build = (begin: number, end: number): number => {
        const node = nodeCount++, nodeOffset = node * 3;
        let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity, centroidMinX
        = Infinity, centroidMinY = Infinity, centroidMinZ = Infinity, centroidMaxX = -Infinity, centroidMaxY = -Infinity, centroidMaxZ = -Infinity;
        for (let index = begin; index < end; index += 1) {
            const triangle = order[index]!, offset = triangle * 3;
            minX = Math.min(minX, triangleMinimum[offset]!);
            minY = Math.min(minY, triangleMinimum[offset + 1]!);
            minZ = Math.min(minZ, triangleMinimum[offset + 2]!);
            maxX = Math.max(maxX, triangleMaximum[offset]!);
            maxY = Math.max(maxY, triangleMaximum[offset + 1]!);
            maxZ = Math.max(maxZ, triangleMaximum[offset + 2]!);
            centroidMinX = Math.min(centroidMinX, centroid[offset]!);
            centroidMinY = Math.min(centroidMinY, centroid[offset + 1]!);
            centroidMinZ = Math.min(centroidMinZ, centroid[offset + 2]!);
            centroidMaxX = Math.max(centroidMaxX, centroid[offset]!);
            centroidMaxY = Math.max(centroidMaxY, centroid[offset + 1]!);
            centroidMaxZ = Math.max(centroidMaxZ, centroid[offset + 2]!);
        }
        minimum[nodeOffset] = minX;
        minimum[nodeOffset + 1] = minY;
        minimum[nodeOffset + 2] = minZ;
        maximum[nodeOffset] = maxX;
        maximum[nodeOffset + 1] = maxY;
        maximum[nodeOffset + 2] = maxZ;
        const size = end - begin;
        if (size <= 8) {
            start[node] = begin;
            count[node] = size;
            return node;
        }
        const extentX = centroidMaxX - centroidMinX, extentY = centroidMaxY - centroidMinY, extentZ = centroidMaxZ - centroidMinZ,
        axis = extentX >= extentY && extentX >= extentZ ? 0 : extentY >= extentZ ? 1 : 2, sorted = Array.from(order.subarray(begin, end));
        sorted.sort((a, b) => centroid[a * 3 + axis]! - centroid[b * 3 + axis]! || a - b);
        order.set(sorted, begin);
        const middle = begin + (size >>> 1);
        left[node] = build(begin, middle);
        right[node] = build(middle, end);
        return node;
    };
    build(0, triangleCount);
    return { order, minimum, maximum, left, right, start, count, nodeCount };
}
/** AX-INT-GEO-004 */
function pointTriangleDistanceSquared(px:
number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): number {
    const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy
        - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0)
        return apx * apx + apy * apy + apz * apz;
    const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3)
        return bpx * bpx + bpy * bpy + bpz * bpz;
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const v = d1 / (d1 - d3), qx = ax + v * abx, qy = ay + v * aby, qz = az + v * abz;
        return (px - qx) ** 2 + (py - qy) ** 2 + (pz - qz) ** 2;
    }
    const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6)
        return cpx * cpx + cpy * cpy + cpz * cpz;
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        const w = d2 / (d2 - d6), qx = ax + w * acx, qy = ay + w * acy, qz = az + w * acz;
        return (px - qx) ** 2 + (py - qy) ** 2 + (pz - qz) ** 2;
    }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
        const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)), qx = bx + w * (cx - bx), qy = by + w * (cy - by), qz = bz + w * (cz - bz);
        return (px - qx) ** 2 + (py - qy) ** 2 + (pz - qz) ** 2;
    }
    const denominator = 1 / (va
        + vb + vc), v = vb * denominator, w = vc * denominator, qx = ax + abx * v + acx * w, qy = ay + aby * v + acy * w, qz = az + abz * v + acz * w;
    return (px - qx) ** 2 + (py - qy) ** 2 + (pz - qz) ** 2;
}
/** AX-INT-GEO-005 */
function querySurfaceBvh(bvh: SurfaceBvh, positions: Float64Array, indices: Uint16Array | Uint32Array,
px: number, py: number, pz: number, queryNx: number, queryNy: number, queryNz: number, stack: Int32Array, nearestOut: Uint32Array): number {
    let stackCount = 1, best = Infinity, bestAlignment = -1, bestTriangle = 0;
    stack[0] = 0;
    while (stackCount > 0) {
        const node = stack[--stackCount]!;
        const pruneLimit = best + Math.max(1e-20, best * 1e-12);
        if (surfaceBoxDistanceSquared(bvh, node, px, py, pz) > pruneLimit)
            continue;
        if (bvh.count[node]! > 0) {
            const end = bvh.start[node]! + bvh.count[node]!;
            for (let index = bvh.start[node]!; index < end; index += 1) {
                const triangle = bvh.order[index]!, triangleOffset = triangle * 3, a = indices[triangleOffset]! * 3,
                b = indices[triangleOffset + 1]! * 3, c = indices[triangleOffset + 2]! * 3, distance = pointTriangleDistanceSquared(px,
                py, pz, positions[a]!, positions[a + 1]!, positions[a + 2]!, positions[b]!, positions[b + 1]!, positions[b
                    + 2]!, positions[c]!, positions[c + 1]!, positions[c + 2]!), abx = positions[b]! - positions[a]!, aby = positions[b + 1]! - positions[a
                    + 1]!, abz = positions[b + 2]! - positions[a + 2]!, acx = positions[c]! - positions[a]!, acy = positions[c + 1]! - positions[a
                    + 1]!,
                    acz = positions[c + 2]! - positions[a + 2]!, targetNx = aby * acz - abz * acy, targetNy = abz * acx - abx * acz,
                    targetNz = abx * acy - aby * acx, targetLength = Math.hypot(targetNx, targetNy, targetNz), alignment = targetLength > 1e-12 ? Math
                    .abs(queryNx * targetNx + queryNy * targetNy + queryNz * targetNz) / targetLength : -1, tieTolerance = Math.max(1e-20, best * 1e-12);
                if (distance < best) {
                    best = distance;
                    bestAlignment = alignment;
                    bestTriangle = triangle;
                }
                else if (Math.abs(distance - best) <= tieTolerance && alignment > bestAlignment) {
                    bestAlignment = alignment;
                    bestTriangle = triangle;
                }
            }
        }
        else {
            const left = bvh.left[node]!, right = bvh.right[node]!,
            leftDistance = surfaceBoxDistanceSquared(bvh, left, px, py, pz), rightDistance = surfaceBoxDistanceSquared(bvh, right, px, py, pz);
            if (leftDistance < rightDistance) {
                if (rightDistance <= pruneLimit)
                    stack[stackCount++] = right;
                if (leftDistance <= pruneLimit)
                    stack[stackCount++] = left;
            }
            else {
                if (leftDistance <= pruneLimit)
                    stack[stackCount++] = left;
                if (rightDistance <= pruneLimit)
                    stack[stackCount++] = right;
            }
        }
    }
    nearestOut[0] = bestTriangle;
    return best;
}
/** AX-INT-GEO-009 */
function surfaceBoxDistanceSquared(bvh: SurfaceBvh, node: number, px: number, py: number, pz: number): number {
    const offset
    = node * 3, dx = px < bvh.minimum[offset]! ? bvh.minimum[offset]! - px : px > bvh.maximum[offset]! ? px - bvh.maximum[offset]! : 0, dy = py < bvh
        .minimum[offset + 1]! ? bvh.minimum[offset + 1]! - py : py > bvh.maximum[offset + 1]! ? py - bvh.maximum[offset + 1]! : 0, dz = pz < bvh.minimum[offset
        + 2]! ? bvh.minimum[offset + 2]! - pz : pz > bvh.maximum[offset + 2]! ? pz - bvh.maximum[offset + 2]! : 0;
    return dx * dx + dy * dy + dz * dz;
}
/** AX-GEO-005 */
export function measureSkinnedSurfaceLodError(source:
ScenePrimitive, candidate: EdgeCollapsePrimitiveLod, jointMatrices: Float32Array, subdivisionLevel: number, out: Float64Array): Float64Array {
    const sourceSkin = source.skinAttributes, candidateSkin = candidate.skinAttributes, jointCount = jointMatrices.length / 16;
    if (sourceSkin === undefined || candidateSkin === undefined || source.indices.length < 3 || candidate.indices.length < 3
        || source.indices.length % 3 !== 0 || candidate.indices.length % 3 !== 0 || sourceSkin.joints.length !== source.vertices.length / 2 || sourceSkin
        .weights.length !== source.vertices.length / 2 || candidateSkin.joints.length !== candidate.vertices.length / 2 || candidateSkin.weights.length
        !== candidate.vertices.length / 2 || !(jointMatrices instanceof Float32Array) || jointMatrices.length % 16 !== 0 || jointCount < 1 || jointCount
        > 32 || !Number.isInteger(subdivisionLevel) || subdivisionLevel < 0 || subdivisionLevel > 6 || !(out instanceof Float64Array) || out.length < 6)
        throw new RangeError("surface LOD measurement input is invalid");
    for (const value of jointMatrices)
        if (!Number.isFinite(value))
            throw new RangeError("joint matrix must be finite");
    for (const primitive of [source, candidate]) {
        const skin = primitive.skinAttributes!;
        for (let vertex = 0; vertex < primitive.vertices.length / 8; vertex += 1) {
            let sum = 0;
            for (let slot = 0; slot < 4; slot += 1) {
                const joint = skin.joints[vertex * 4 + slot]!, weight = skin.weights[vertex * 4 + slot]!;
                if (joint >= jointCount || !Number.isFinite(weight) || weight < 0)
                    throw new RangeError("surface LOD influence is invalid");
                sum += weight;
            }
            if (Math.abs(sum - 1) > 2e-5)
                throw new RangeError("surface LOD weights are not normalized");
        }
        for (const index of primitive.indices)
            if (index >= primitive.vertices.length / 8)
                throw new RangeError("surface LOD index is invalid");
    }
    const sourcePositions = skinSurfaceVertices(source,
    jointMatrices), candidatePositions = skinSurfaceVertices(candidate, jointMatrices), sourceBvh = buildSurfaceBvh(sourcePositions,
    source.indices), candidateBvh = buildSurfaceBvh(candidatePositions, candidate.indices), sourceStack = new Int32Array(sourceBvh
        .nodeCount), candidateStack = new Int32Array(candidateBvh.nodeCount), nearest = new Uint32Array(1), segments = 1 << subdivisionLevel;
    let sourceToCandidate = 0, candidateToSource = 0, maximumNormalError = 0, maximumCellDiameter = 0, invalidTriangles = 0;
    const measureDirection = (fromPositions: Float64Array, fromIndices:
    Uint16Array | Uint32Array, toPositions: Float64Array, toIndices: Uint16Array | Uint32Array, toBvh: SurfaceBvh, stack: Int32Array): number => {
        let directed = 0;
        for (let triangle = 0; triangle < fromIndices.length / 3; triangle += 1) {
            const offset = triangle * 3, a = fromIndices[offset]! * 3,
            b = fromIndices[offset + 1]! * 3, c = fromIndices[offset + 2]! * 3, abx = fromPositions[b]! - fromPositions[a]!, aby = fromPositions[b
                + 1]! - fromPositions[a
                + 1]!, abz = fromPositions[b + 2]! - fromPositions[a + 2]!, acx = fromPositions[c]! - fromPositions[a]!, acy = fromPositions[c
                + 1]! - fromPositions[a
                + 1]!, acz = fromPositions[c + 2]! - fromPositions[a + 2]!, bcx = fromPositions[c]! - fromPositions[b]!,
                bcy = fromPositions[c + 1]! - fromPositions[b + 1]!, bcz = fromPositions[c + 2]! - fromPositions[b
                + 2]!, nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx, nLength = Math.hypot(nx, ny, nz);
            if (nLength <= 1e-12) {
                invalidTriangles += 1;
                continue;
            }
            maximumCellDiameter = Math
                .max(maximumCellDiameter, Math.hypot(abx, aby, abz) / segments, Math.hypot(acx, acy, acz) / segments, Math.hypot(bcx, bcy, bcz) / segments);
            for (let i = 0; i <= segments; i += 1)
                for (let j = 0; j <= segments - i; j += 1) {
                    const u = i / segments, v = j / segments, px = fromPositions[a]! + u * abx
                        + v * acx,
                        py = fromPositions[a + 1]! + u * aby + v * acy, pz = fromPositions[a + 2]! + u * abz + v * acz, distance
                        = querySurfaceBvh(toBvh, toPositions, toIndices, px, py, pz, nx / nLength, ny / nLength, nz / nLength, stack, nearest);
                    directed = Math.max(directed, Math.sqrt(distance));
                }
            const centroidX = (fromPositions[a]! + fromPositions[b]! + fromPositions[c]!) / 3, centroidY = (fromPositions[a + 1]! + fromPositions[b
                + 1]! + fromPositions[c + 1]!) / 3, centroidZ = (fromPositions[a + 2]! + fromPositions[b + 2]! + fromPositions[c + 2]!) / 3;
            querySurfaceBvh(toBvh, toPositions, toIndices, centroidX, centroidY, centroidZ, nx / nLength, ny / nLength, nz / nLength, stack, nearest);
            const target = nearest[0]! * 3, ta = toIndices[target]! * 3,
            tb = toIndices[target + 1]! * 3, tc = toIndices[target + 2]! * 3, tabx = toPositions[tb]! - toPositions[ta]!, taby = toPositions[tb
                + 1]! - toPositions[ta
                + 1]!, tabz = toPositions[tb + 2]! - toPositions[ta + 2]!, tacx = toPositions[tc]! - toPositions[ta]!,
                tacy = toPositions[tc + 1]! - toPositions[ta + 1]!, tacz = toPositions[tc + 2]! - toPositions[ta + 2]!,
                tnx = taby * tacz - tabz * tacy, tny = tabz * tacx - tabx * tacz, tnz = tabx * tacy - taby * tacx, tLength = Math.hypot(tnx, tny, tnz);
            if (tLength > 1e-12) {
                const dot = Math.max(0, Math.min(1, Math.abs((nx * tnx + ny * tny + nz * tnz) / (nLength * tLength))));
                maximumNormalError = Math.max(maximumNormalError, Math.acos(dot));
            }
        }
        return directed;
    };
    sourceToCandidate = measureDirection(sourcePositions, source.indices, candidatePositions, candidate.indices, candidateBvh, candidateStack);
    candidateToSource = measureDirection(candidatePositions, candidate.indices, sourcePositions, source.indices, sourceBvh, sourceStack);
    out[0] = Math.max(sourceToCandidate, candidateToSource) + maximumCellDiameter;
    out[1] = maximumNormalError;
    out[2] = invalidTriangles;
    out[3] = sourceToCandidate;
    out[4] = candidateToSource;
    out[5] = maximumCellDiameter;
    return out;
}
