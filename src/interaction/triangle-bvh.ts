import { intersectIndexedTriangleRay } from "./triangle-picking.ts";
export interface TriangleBvh {
    readonly triangleCount: number;
    readonly nodeCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface TriangleBvhMetrics {
    readonly triangleCount: number;
    readonly nodeCount: number;
    readonly byteLength: number;
    readonly nodeVisits: number;
    readonly triangleVisits: number;
}
interface TriangleBvhState {
    triangleCount: number;
    nodeCount: number;
    byteLength: number;
    closed: boolean;
    stride: number;
    positionOffset: number;
    nodeCursor: number;
    lastNodeVisits: number;
    lastTriangleVisits: number;
    vertices: Float32Array;
    indices: Uint16Array | Uint32Array;
    order: Uint32Array;
    centroid: Float32Array;
    triangleMinimum: Float32Array;
    triangleMaximum: Float32Array;
    minimum: Float32Array;
    maximum: Float32Array;
    left: Int32Array;
    right: Int32Array;
    stack: Int32Array;
    hit: Float64Array;
}
const triangleBvhStates = new WeakMap<TriangleBvh, TriangleBvhState>();
function requireTriangleBvh(bvh: TriangleBvh): TriangleBvhState {
    const state = triangleBvhStates.get(bvh);
    if (state === undefined || state.closed || !Object.isFrozen(bvh))
        throw new TypeError("triangle BVH is unavailable");
    return state;
}
function buildTriangleBvhNode(state: TriangleBvhState, begin: number, end: number, leafSize: number): number {
    const node = state.nodeCursor++, nodeOffset = node * 3;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let centroidMinX = Infinity, centroidMinY = Infinity, centroidMinZ = Infinity;
    let centroidMaxX = -Infinity, centroidMaxY = -Infinity, centroidMaxZ = -Infinity;
    for (let cursor = begin; cursor < end; cursor += 1) {
        const triangle = state.order[cursor]!, offset = triangle * 3;
        minX = Math.min(minX, state.triangleMinimum[offset]!);
        minY = Math.min(minY, state.triangleMinimum[offset + 1]!);
        minZ = Math.min(minZ, state.triangleMinimum[offset + 2]!);
        maxX = Math.max(maxX, state.triangleMaximum[offset]!);
        maxY = Math.max(maxY, state.triangleMaximum[offset + 1]!);
        maxZ = Math.max(maxZ, state.triangleMaximum[offset + 2]!);
        centroidMinX = Math.min(centroidMinX, state.centroid[offset]!);
        centroidMinY = Math.min(centroidMinY, state.centroid[offset + 1]!);
        centroidMinZ = Math.min(centroidMinZ, state.centroid[offset + 2]!);
        centroidMaxX = Math.max(centroidMaxX, state.centroid[offset]!);
        centroidMaxY = Math.max(centroidMaxY, state.centroid[offset + 1]!);
        centroidMaxZ = Math.max(centroidMaxZ, state.centroid[offset + 2]!);
    }
    state.minimum[nodeOffset] = minX;
    state.minimum[nodeOffset + 1] = minY;
    state.minimum[nodeOffset + 2] = minZ;
    state.maximum[nodeOffset] = maxX;
    state.maximum[nodeOffset + 1] = maxY;
    state.maximum[nodeOffset + 2] = maxZ;
    const size = end - begin;
    if (size <= leafSize) {
        state.left[node] = -(begin + 1);
        state.right[node] = size;
        return node;
    }
    const extentX = centroidMaxX - centroidMinX, extentY = centroidMaxY - centroidMinY, extentZ = centroidMaxZ - centroidMinZ;
    const axis = extentX >= extentY && extentX >= extentZ ? 0 : extentY >= extentZ ? 1 : 2;
    state.order.subarray(begin, end).sort((a, b) => state.centroid[a * 3 + axis]! - state.centroid[b * 3 + axis]! || a - b);
    const middle = begin + (size >>> 1);
    state.left[node] = buildTriangleBvhNode(state, begin, middle, leafSize);
    state.right[node] = buildTriangleBvhNode(state, middle, end, leafSize);
    return node;
}
function rayBvhNode(state: TriangleBvhState, node: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, limit: number): boolean {
    let near = 0, far = limit;
    const offset = node * 3;
    for (let axis = 0; axis < 3; axis += 1) {
        const direction = axis === 0 ? dx : axis === 1 ? dy : dz, origin = axis === 0 ? ox : axis === 1 ? oy : oz;
        const minimum = state.minimum[offset + axis]!, maximum = state.maximum[offset + axis]!;
        if (Math.abs(direction) < 1e-30) {
            if (origin < minimum || origin > maximum)
                return false;
            continue;
        }
        let first = (minimum - origin) / direction, second = (maximum - origin) / direction;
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
/** AX-RAY-004 */
export function createTriangleBvh(vertices:
Float32Array, indices: Uint16Array | Uint32Array, stride: number, positionOffset: number, leafSize: number): TriangleBvh {
    if (!(vertices instanceof Float32Array) || !(indices instanceof Uint16Array || indices instanceof Uint32Array)
        || indices.length < 3 || indices.length % 3 !== 0 || indices.length / 3 > 2000000 || !Number.isInteger(stride)
        || stride < 3 || stride > 32 || !Number.isInteger(positionOffset) || positionOffset < 0 || positionOffset > stride - 3
        || !Number.isInteger(leafSize) || leafSize < 8 || leafSize > 32)
        throw new RangeError("triangle BVH configuration is invalid");
    const triangleCount = indices.length / 3, order = new Uint32Array(triangleCount), centroid = new Float32Array(triangleCount * 3);
    const triangleMinimum = new Float32Array(triangleCount * 3), triangleMaximum = new Float32Array(triangleCount * 3);
    for (let triangle = 0; triangle < triangleCount; triangle += 1) {
        const triangleOffset = triangle * 3, a = indices[triangleOffset]! * stride + positionOffset;
        const b = indices[triangleOffset + 1]! * stride + positionOffset, c = indices[triangleOffset + 2]! * stride + positionOffset;
        if (a + 2 >= vertices.length || b + 2 >= vertices.length || c + 2 >= vertices.length)
            throw new RangeError("triangle BVH index is invalid");
        order[triangle] = triangle;
        for (let axis = 0; axis < 3; axis += 1) {
            const av = vertices[a + axis]!, bv = vertices[b + axis]!, cv = vertices[c + axis]!;
            if (!Number.isFinite(av) || !Number.isFinite(bv) || !Number.isFinite(cv))
                throw new RangeError("triangle BVH position is invalid");
            triangleMinimum[triangleOffset + axis] = Math.min(av, bv, cv);
            triangleMaximum[triangleOffset + axis] = Math.max(av, bv, cv);
            centroid[triangleOffset + axis] = (av + bv + cv) / 3;
        }
    }
    let leafCapacity = 1;
    while (leafCapacity * leafSize < triangleCount)
        leafCapacity *= 2;
    const capacity = leafCapacity * 2 - 1, minimum = new Float32Array(capacity * 3), maximum = new Float32Array(capacity * 3);
    const left = new Int32Array(capacity), right = new Int32Array(capacity), stack = new Int32Array(32), hit = new Float64Array(4);
    const byteLength = order.byteLength + minimum.byteLength + maximum.byteLength + left.byteLength + right.byteLength
        + stack.byteLength + hit.byteLength;
    const state: TriangleBvhState = { triangleCount, nodeCount: 0, byteLength, closed: false, stride, positionOffset,
        nodeCursor: 0, lastNodeVisits: 0, lastTriangleVisits: 0, vertices, indices, order, centroid, triangleMinimum,
        triangleMaximum, minimum, maximum, left, right, stack, hit };
    buildTriangleBvhNode(state, 0, triangleCount, leafSize);
    state.nodeCount = state.nodeCursor;
    state.centroid = state.triangleMinimum = state.triangleMaximum = new Float32Array(0);
    let facade: TriangleBvh;
    facade = Object.freeze(Object.defineProperties({}, {
        triangleCount: { enumerable: true, get: () => state.closed ? 0 : state.triangleCount },
        nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodeCount },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed }
    })) as TriangleBvh;
    triangleBvhStates.set(facade, state);
    return facade;
}
/** AX-RAY-005 */
export function intersectTriangleBvhRay(bvh:
TriangleBvh, origin: Float32Array, direction: Float32Array, epsilon: number, cullMode: number, output: Float64Array): boolean {
    const state = requireTriangleBvh(bvh);
    if (!(origin instanceof Float32Array) || origin.length < 3 || !(direction instanceof Float32Array) || direction.length < 3
        || !Number.isFinite(epsilon) || epsilon < 1e-12 || epsilon > 1e-3 || !Number.isInteger(cullMode) || cullMode < 0
        || cullMode > 2 || !(output instanceof Float64Array) || output.length < 5 || output.buffer === origin.buffer
        || output.buffer === direction.buffer || output.buffer === state.vertices.buffer || output.buffer === state.indices.buffer)
        throw new RangeError("triangle BVH ray inputs are invalid");
    const ox = origin[0]!, oy = origin[1]!, oz = origin[2]!, dx = direction[0]!, dy = direction[1]!, dz = direction[2]!;
    if (!Number.isFinite(ox) || !Number.isFinite(oy) || !Number.isFinite(oz) || !Number.isFinite(dx) || !Number.isFinite(dy)
        || !Number.isFinite(dz) || dx * dx + dy * dy + dz * dz <= epsilon * epsilon)
        throw new RangeError("triangle BVH ray is invalid");
    let stackCount = 1, best = Infinity, bestTriangle = -1;
    state.stack[0] = 0;
    state.lastNodeVisits = 0;
    state.lastTriangleVisits = 0;
    while (stackCount > 0) {
        const node = state.stack[--stackCount]!;
        state.lastNodeVisits += 1;
        if (!rayBvhNode(state, node, ox, oy, oz, dx, dy, dz, best))
            continue;
        if (state.left[node]! >= 0) {
            state.stack[stackCount++] = state.right[node]!;
            state.stack[stackCount++] = state.left[node]!;
            continue;
        }
        const start = -state.left[node]! - 1, end = start + state.right[node]!;
        for (let cursor = start; cursor < end; cursor += 1) {
            const triangle = state.order[cursor]!;
            state.lastTriangleVisits += 1;
            if (intersectIndexedTriangleRay(origin, direction,
            state.vertices, state.indices, triangle, state.stride, state.positionOffset, epsilon, cullMode, state.hit) && (state.hit[0]! < best
                || state.hit[0] === best && triangle < bestTriangle)) {
                best = state.hit[0]!;
                bestTriangle = triangle;
                output[1] = state.hit[0]!;
                output[2] = state.hit[1]!;
                output[3] = state.hit[2]!;
                output[4] = state.hit[3]!;
            }
        }
    }
    if (bestTriangle < 0)
        return false;
    output[0] = bestTriangle;
    return true;
}
/** AX-RAY-006 */
export function readTriangleBvhMetrics(bvh: TriangleBvh): TriangleBvhMetrics {
    const state = requireTriangleBvh(bvh);
    return Object.freeze({ triangleCount: state.triangleCount, nodeCount: state.nodeCount,
        byteLength: state.byteLength, nodeVisits: state.lastNodeVisits, triangleVisits: state.lastTriangleVisits });
}
/** AX-RAY-007 */
export function validateTriangleBvh(bvh: TriangleBvh): boolean {
    const state = requireTriangleBvh(bvh), seen = new Uint8Array(state.triangleCount), stack: number[] = [0];
    let nodes = 0, leaves = 0;
    while (stack.length > 0) {
        const node = stack.pop()!;
        if (node < 0 || node >= state.nodeCount)
            throw new Error("triangle BVH topology is corrupt");
        nodes += 1;
        const offset = node * 3;
        if (!Number.isFinite(state.minimum[offset]) || !Number.isFinite(state.minimum[offset + 1])
            || !Number.isFinite(state.minimum[offset + 2]) || !Number.isFinite(state.maximum[offset])
            || !Number.isFinite(state.maximum[offset + 1]) || !Number.isFinite(state.maximum[offset + 2])
            || state.minimum[offset]! > state.maximum[offset]! || state.minimum[offset + 1]! > state.maximum[offset + 1]!
            || state.minimum[offset + 2]! > state.maximum[offset + 2]!)
            throw new Error("triangle BVH bounds are corrupt");
        if (state.left[node]! >= 0) {
            const left = state.left[node]!, right = state.right[node]!;
            if (left <= node || right <= left || right >= state.nodeCount)
                throw new Error("triangle BVH child is corrupt");
            for (let axis = 0; axis < 3; axis += 1)
                if (state.minimum[offset + axis]! > state.minimum[left * 3 + axis]!
                    || state.minimum[offset + axis]! > state.minimum[right * 3 + axis]!
                    || state.maximum[offset + axis]! < state.maximum[left * 3 + axis]!
                    || state.maximum[offset + axis]! < state.maximum[right * 3 + axis]!)
                    throw new Error("triangle BVH containment is corrupt");
            stack.push(right, left);
            continue;
        }
        const start = -state.left[node]! - 1, count = state.right[node]!;
        if (start < 0 || count < 1 || start + count > state.triangleCount)
            throw new Error("triangle BVH leaf is corrupt");
        leaves += count;
        for (let cursor = start; cursor < start + count; cursor += 1) {
            const triangle = state.order[cursor]!;
            if (triangle >= seen.length || seen[triangle] !== 0)
                throw new Error("triangle BVH order is corrupt");
            seen[triangle] = 1;
            for (let corner = 0; corner < 3; corner += 1) {
                const vertex = state.indices[triangle * 3 + corner]! * state.stride + state.positionOffset;
                for (let axis = 0; axis < 3; axis += 1)
                    if (state.vertices[vertex + axis]! < state.minimum[offset + axis]!
                        || state.vertices[vertex + axis]! > state.maximum[offset + axis]!)
                        throw new Error("triangle BVH leaf bounds are corrupt");
            }
        }
    }
    if (nodes !== state.nodeCount || leaves !== state.triangleCount || state.byteLength !== state.order.byteLength
        + state.minimum.byteLength + state.maximum.byteLength + state.left.byteLength + state.right.byteLength
        + state.stack.byteLength + state.hit.byteLength)
        throw new Error("triangle BVH ownership is corrupt");
    return true;
}
/** AX-RAY-008 */
export function destroyTriangleBvh(bvh: TriangleBvh): void {
    const state = triangleBvhStates.get(bvh);
    if (state === undefined || !Object.isFrozen(bvh))
        throw new TypeError("triangle BVH is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.triangleCount = state.nodeCount = state.nodeCursor = state.byteLength = 0;
    state.vertices = new Float32Array(0);
    state.indices = new Uint16Array(0);
    state.order = new Uint32Array(0);
    state.centroid = state.triangleMinimum = state.triangleMaximum = state.minimum = state.maximum = new Float32Array(0);
    state.left = state.right = state.stack = new Int32Array(0);
    state.hit = new Float64Array(0);
}
