import { intersectIndexedTriangleRay } from "../src/interaction/triangle-picking.ts";
interface LabBvh {
    readonly order: Uint32Array;
    readonly minimum: Float32Array;
    readonly maximum: Float32Array;
    /** Internal: child indices. Leaf: left = -(start + 1), right = count. */
    readonly left: Int32Array;
    readonly right: Int32Array;
    readonly stack: Int32Array;
    readonly nodeCount: number;
    readonly byteLength: number;
}
export interface TriangleBvhExperimentResult {
    readonly triangleCount: number;
    readonly coherentVisited: number;
    readonly shuffledVisited: number;
    readonly coherentParameter: number;
    readonly shuffledParameter: number;
    readonly coherentBuildMs: number;
    readonly shuffledBuildMs: number;
    readonly coherentQueryMs: number;
    readonly shuffledQueryMs: number;
    readonly byteLength: number;
    readonly adopted: boolean;
}
function buildLabBvh(vertices: Float32Array, indices: Uint32Array, leafSize: number): LabBvh {
    const triangleCount = indices.length / 3;
    let leafCapacity = 1;
    while (leafCapacity * leafSize < triangleCount)
        leafCapacity *= 2;
    const nodeCapacity = leafCapacity * 2 - 1;
    const order = new Uint32Array(triangleCount), triangleMinimum = new Float32Array(triangleCount * 3);
    const triangleMaximum = new Float32Array(triangleCount * 3), centroid = new Float32Array(triangleCount * 3);
    const minimum = new Float32Array(nodeCapacity * 3), maximum = new Float32Array(nodeCapacity * 3);
    const left = new Int32Array(nodeCapacity), right = new Int32Array(nodeCapacity);
    for (let triangle = 0; triangle < triangleCount; triangle += 1) {
        order[triangle] = triangle;
        const triangleOffset = triangle * 3;
        const a = indices[triangleOffset]! * 3, b = indices[triangleOffset + 1]! * 3, c = indices[triangleOffset + 2]! * 3;
        for (let axis = 0; axis < 3; axis += 1) {
            const av = vertices[a + axis]!, bv = vertices[b + axis]!, cv = vertices[c + axis]!;
            triangleMinimum[triangleOffset + axis] = Math.min(av, bv, cv);
            triangleMaximum[triangleOffset + axis] = Math.max(av, bv, cv);
            centroid[triangleOffset + axis] = (av + bv + cv) / 3;
        }
    }
    let nodeCount = 0;
    const build = (begin: number, end: number): number => {
        const node = nodeCount++;
        if (node >= nodeCapacity)
            throw new Error("triangle BVH node capacity is insufficient");
        const nodeOffset = node * 3;
        let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity;
        let maxZ = -Infinity, centroidMinX = Infinity, centroidMinY = Infinity, centroidMinZ = Infinity;
        let centroidMaxX = -Infinity, centroidMaxY = -Infinity, centroidMaxZ = -Infinity;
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
        if (size <= leafSize) {
            left[node] = -(begin + 1);
            right[node] = size;
            return node;
        }
        const extentX = centroidMaxX - centroidMinX, extentY = centroidMaxY - centroidMinY, extentZ = centroidMaxZ - centroidMinZ;
        const axis = extentX >= extentY && extentX >= extentZ ? 0 : extentY >= extentZ ? 1 : 2;
        const sorted = Array.from(order.subarray(begin, end));
        sorted.sort((a, b) => centroid[a * 3 + axis]! - centroid[b * 3 + axis]! || a - b);
        order.set(sorted, begin);
        const middle = begin + (size >>> 1);
        left[node] = build(begin, middle);
        right[node] = build(middle, end);
        return node;
    };
    build(0, triangleCount);
    // A balanced median tree over the experiment's bounded corpus is at most 17 levels deep.
    const stack = new Int32Array(32);
    const byteLength = order.byteLength + minimum.byteLength + maximum.byteLength + left.byteLength + right.byteLength + stack.byteLength;
    return { order, minimum, maximum, left, right, stack, nodeCount, byteLength };
}
function rayNode(bvh: LabBvh, node: number, origin: Float32Array, direction: Float32Array, limit: number): boolean {
    let near = 0, far = limit;
    const offset = node * 3;
    for (let axis = 0; axis < 3; axis += 1) {
        const value = direction[axis]!, source = origin[axis]!;
        const min = bvh.minimum[offset + axis]!, max = bvh.maximum[offset + axis]!;
        if (Math.abs(value) < 1e-12) {
            if (source < min || source > max)
                return false;
            continue;
        }
        let first = (min - source) / value, second = (max - source) / value;
        if (first > second) {
            const swap = first;
            first = second;
            second = swap;
        }
        near = Math.max(near, first);
        far = Math.min(far, second);
        if (near > far)
            return false;
    }
    return true;
}
function queryLabBvh(bvh: LabBvh, vertices: Float32Array, indices: Uint32Array, origin: Float32Array, direction: Float32Array, hit: Float64Array): {
    visited: number;
    parameter: number;
} {
    let stackCount = 1, visited = 0, best = Infinity;
    bvh.stack[0] = 0;
    while (stackCount > 0) {
        const node = bvh.stack[--stackCount]!;
        if (!rayNode(bvh, node, origin, direction, best))
            continue;
        if (bvh.left[node]! < 0) {
            const start = -bvh.left[node]! - 1, end = start + bvh.right[node]!;
            for (let index = start; index < end; index += 1) {
                const triangle = bvh.order[index]!;
                visited += 1;
                if (intersectIndexedTriangleRay(origin, direction, vertices, indices, triangle, 3, 0, 1e-8, 0, hit)
                    && hit[0]! < best)
                    best = hit[0]!;
            }
        }
        else {
            bvh.stack[stackCount++] = bvh.right[node]!;
            bvh.stack[stackCount++] = bvh.left[node]!;
        }
    }
    return { visited, parameter: best };
}
/** M23 research only. */
export function runTriangleBvhExperiment(width: number, height: number, leafSize: number): TriangleBvhExperimentResult {
    if (!Number.isInteger(width) || width < 2 || width > 512 || !Number.isInteger(height) || height < 2 || height > 512
        || !Number.isInteger(leafSize) || leafSize < 2 || leafSize > 32)
        throw new RangeError("triangle BVH experiment input is invalid");
    const vertices = new Float32Array(width * height * 3), triangleCount = (width - 1) * (height - 1) * 2;
    for (let y = 0; y < height; y += 1)
        for (let x = 0; x < width; x += 1) {
            const offset = (y * width + x) * 3;
            vertices[offset] = x;
            vertices[offset + 1] = y;
        }
    const indices = new Uint32Array(triangleCount * 3);
    let cursor = 0;
    for (let y = 0; y < height - 1; y += 1)
        for (let x = 0; x < width - 1; x += 1) {
            const a = y * width + x, b = a + 1;
            const c = a + width, d = c + 1;
            indices[cursor++] = a;
            indices[cursor++] = b;
            indices[cursor++] = d;
            indices[cursor++] = a;
            indices[cursor++] = d;
            indices[cursor++] = c;
        }
    const shuffled = new Uint32Array(indices.length), permutation = new Uint32Array(triangleCount);
    for (let triangle = 0; triangle < triangleCount; triangle += 1)
        permutation[triangle] = triangle;
    let random = 0x9e3779b9;
    for (let index = triangleCount - 1; index > 0; index -= 1) {
        random = Math.imul(random ^ random >>> 16, 0x21f0aaad) >>> 0;
        const other = random % (index + 1), swap = permutation[index]!;
        permutation[index] = permutation[other]!;
        permutation[other] = swap;
    }
    for (let triangle = 0; triangle < triangleCount; triangle += 1)
        shuffled.set(indices.subarray(permutation[triangle]! * 3, permutation[triangle]! * 3 + 3), triangle * 3);
    const firstBuild = performance.now(), coherent = buildLabBvh(vertices, indices, leafSize), coherentBuildMs = performance.now() - firstBuild;
    const secondBuild = performance.now(), adverse = buildLabBvh(vertices, shuffled, leafSize), shuffledBuildMs = performance.now() - secondBuild;
    const origin = new Float32Array([(width - 1) * .5 + .25, (height - 1) * .5 + .37, 10]);
    const direction = new Float32Array([0, 0, -1]), hit = new Float64Array(4);
    const firstQuery = performance.now(), coherentResult = queryLabBvh(coherent, vertices, indices, origin, direction, hit);
    const coherentQueryMs = performance.now() - firstQuery, secondQuery = performance.now();
    const shuffledResult = queryLabBvh(adverse, vertices, shuffled, origin, direction, hit), shuffledQueryMs = performance.now() - secondQuery;
    return Object.freeze({ triangleCount, coherentVisited: coherentResult.visited, shuffledVisited: shuffledResult.visited,
        coherentParameter: coherentResult.parameter, shuffledParameter: shuffledResult.parameter, coherentBuildMs, shuffledBuildMs,
        coherentQueryMs, shuffledQueryMs, byteLength: coherent.byteLength, adopted: coherentResult.visited <= triangleCount * .01
            && shuffledResult.visited <= triangleCount * .01 && coherent.byteLength <= triangleCount * 18 });
}
