const LIMIT = 10000;
const MAX_ITEMS = 1000000;
const MAX_BYTES = 256 * 1024 * 1024;
const LEAF_SIZE = 8;
export interface StaticTriangleCollision {
    readonly vertexCount: number;
    readonly triangleCount: number;
    readonly nodeCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface StaticTriangleCollisionSnapshot {
    readonly vertexCount: number;
    readonly triangleCount: number;
    readonly nodeCount: number;
    readonly byteLength: number;
    readonly geometryHash: string;
}
interface State {
    positions: Float64Array | null;
    indices: Uint32Array | null;
    features: Uint32Array | null;
    order: Uint32Array | null;
    bounds: Float64Array | null;
    left: Int32Array | null;
    right: Int32Array | null;
    stack: Int32Array | null;
    vertexCount: number;
    triangleCount: number;
    nodeCount: number;
    byteLength: number;
    geometryHash: string;
    closed: boolean;
}
const states = new WeakMap<StaticTriangleCollision, State>();
function requireOwner(owner: StaticTriangleCollision): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.positions === null || !Object.isFrozen(owner))
        throw new TypeError("static triangle collision is closed or foreign");
    return state;
}
function mix(hash: number, value: number): number {
    hash ^= value >>> 0;
    return Math.imul(hash, 0x01000193) >>> 0;
}
function coordinateWords(value: number, words: Uint32Array, view: DataView): void {
    view.setFloat64(0, value, true);
    words[0] = view.getUint32(0, true);
    words[1] = view.getUint32(4, true);
}
function compareVertex(positions: Float64Array, a: number, b: number): number {
    const ao = a * 3, bo = b * 3;
    return positions[ao]! - positions[bo]! || positions[ao + 1]! - positions[bo + 1]!
        || positions[ao + 2]! - positions[bo + 2]! || a - b;
}
function featureHash(positions: Float64Array, ia: number, ib: number, ic: number, words: Uint32Array, view: DataView): number {
    let a = ia, b = ib, c = ic;
    if (compareVertex(positions, a, b) > 0) {
        const t = a;
        a = b;
        b = t;
    }
    if (compareVertex(positions, b, c) > 0) {
        const t = b;
        b = c;
        c = t;
    }
    if (compareVertex(positions, a, b) > 0) {
        const t = a;
        a = b;
        b = t;
    }
    let hash = 0x811c9dc5;
    for (const index of [a, b, c]) {
        const offset = index * 3;
        for (let axis = 0; axis < 3; axis += 1) {
            coordinateWords(positions[offset + axis]!, words, view);
            hash = mix(mix(hash, words[0]!), words[1]!);
        }
    }
    return hash || 1;
}
function buildNode(state: State, begin: number, end: number): number {
    const order = state.order!, positions = state.positions!, indices = state.indices!, bounds = state.bounds!;
    const node = state.nodeCount++, nodeOffset = node * 6;
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let cminX = Infinity, cminY = Infinity, cminZ = Infinity, cmaxX = -Infinity, cmaxY = -Infinity, cmaxZ = -Infinity;
    for (let cursor = begin; cursor < end; cursor += 1) {
        const triangle = order[cursor]!, io = triangle * 3;
        const a = indices[io]! * 3, b = indices[io + 1]! * 3, c = indices[io + 2]! * 3;
        const ax = positions[a]!, ay = positions[a + 1]!, az = positions[a + 2]!;
        const bx = positions[b]!, by = positions[b + 1]!, bz = positions[b + 2]!;
        const cx = positions[c]!, cy = positions[c + 1]!, cz = positions[c + 2]!;
        minX = Math.min(minX, ax, bx, cx);
        minY = Math.min(minY, ay, by, cy);
        minZ = Math.min(minZ, az, bz, cz);
        maxX = Math.max(maxX, ax, bx, cx);
        maxY = Math.max(maxY, ay, by, cy);
        maxZ = Math.max(maxZ, az, bz, cz);
        const x = (ax + bx + cx) / 3, y = (ay + by + cy) / 3, z = (az + bz + cz) / 3;
        cminX = Math.min(cminX, x);
        cminY = Math.min(cminY, y);
        cminZ = Math.min(cminZ, z);
        cmaxX = Math.max(cmaxX, x);
        cmaxY = Math.max(cmaxY, y);
        cmaxZ = Math.max(cmaxZ, z);
    }
    bounds[nodeOffset] = minX;
    bounds[nodeOffset + 1] = minY;
    bounds[nodeOffset + 2] = minZ;
    bounds[nodeOffset + 3] = maxX;
    bounds[nodeOffset + 4] = maxY;
    bounds[nodeOffset + 5] = maxZ;
    const count = end - begin;
    if (count <= LEAF_SIZE) {
        state.left![node] = -(begin + 1);
        state.right![node] = count;
        return node;
    }
    const ex = cmaxX - cminX, ey = cmaxY - cminY, ez = cmaxZ - cminZ;
    const axis = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2;
    order.subarray(begin, end).sort((ta, tb) => {
        const toa = ta * 3, tob = tb * 3;
        const ca = (positions[indices[toa]! * 3 + axis]! + positions[indices[toa + 1]! * 3 + axis]!
            + positions[indices[toa + 2]! * 3 + axis]!) / 3;
        const cb = (positions[indices[tob]! * 3 + axis]! + positions[indices[tob + 1]! * 3 + axis]!
            + positions[indices[tob + 2]! * 3 + axis]!) / 3;
        return ca - cb || state.features![ta]! - state.features![tb]! || ta - tb;
    });
    const middle = begin + (count >>> 1);
    state.left![node] = buildNode(state, begin, middle);
    state.right![node] = buildNode(state, middle, end);
    return node;
}
/** AX-PHY-028 */
export function createStaticTriangleCollision(inputPositions: Float64Array, inputIndices: Uint32Array): StaticTriangleCollision {
    if (!(inputPositions instanceof Float64Array) || inputPositions.length < 3 || inputPositions.length % 3 !== 0
        || inputPositions.length / 3 > MAX_ITEMS || !(inputIndices instanceof Uint32Array) || inputIndices.length < 3
        || inputIndices.length % 3 !== 0 || inputIndices.length / 3 > MAX_ITEMS)
        throw new RangeError("static triangle geometry shape is invalid");
    const vertexCount = inputPositions.length / 3, triangleCount = inputIndices.length / 3;
    const nodeCapacity = triangleCount * 2 - 1;
    const estimate = inputPositions.byteLength + inputIndices.byteLength + triangleCount * 8
        + nodeCapacity * 32 + 32 * 4;
    if (estimate > MAX_BYTES)
        throw new RangeError("static triangle geometry exceeds the memory budget");
    const positions = new Float64Array(inputPositions), indices = new Uint32Array(inputIndices);
    for (let i = 0; i < positions.length; i += 1)
        if (!Number.isFinite(positions[i]) || Math.abs(positions[i]!) > LIMIT)
            throw new RangeError("static triangle coordinate is invalid");
    const features = new Uint32Array(triangleCount), order = new Uint32Array(triangleCount);
    const scratch = new ArrayBuffer(8), words = new Uint32Array(scratch), view = new DataView(scratch);
    for (let triangle = 0; triangle < triangleCount; triangle += 1) {
        const offset = triangle * 3, ia = indices[offset]!, ib = indices[offset + 1]!, ic = indices[offset + 2]!;
        if (ia >= vertexCount || ib >= vertexCount || ic >= vertexCount || ia === ib || ib === ic || ic === ia)
            throw new RangeError("static triangle index is invalid");
        const a = ia * 3, b = ib * 3, c = ic * 3;
        const abx = positions[b]! - positions[a]!, aby = positions[b + 1]! - positions[a + 1]!, abz = positions[b + 2]! - positions[a + 2]!;
        const acx = positions[c]! - positions[a]!, acy = positions[c + 1]! - positions[a + 1]!, acz = positions[c + 2]! - positions[a + 2]!;
        const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
        if (nx * nx + ny * ny + nz * nz <= 1e-24)
            throw new RangeError("static triangle is degenerate");
        features[triangle] = featureHash(positions, ia, ib, ic, words, view);
        order[triangle] = triangle;
    }
    const canonicalFeatures = Array.from(features).sort((a, b) => a - b);
    let geometryHash = 0x811c9dc5;
    for (const feature of canonicalFeatures)
        geometryHash = mix(geometryHash, feature);
    const bounds = new Float64Array(nodeCapacity * 6), left = new Int32Array(nodeCapacity), right = new Int32Array(nodeCapacity);
    const stackDepth = Math.max(32, Math.ceil(Math.log2(triangleCount)) * 2 + 4), stack = new Int32Array(stackDepth);
    const arrays = [positions, indices, features, order, bounds, left, right, stack];
    const state: State = { positions, indices, features, order, bounds, left, right, stack, vertexCount, triangleCount,
        nodeCount: 0, byteLength: arrays.reduce((sum, value) => sum + value.byteLength, 0),
        geometryHash: geometryHash.toString(16).padStart(8, "0"), closed: false };
    buildNode(state, 0, triangleCount);
    const owner = Object.freeze(Object.defineProperties({}, {
        vertexCount: { enumerable: true, value: vertexCount }, triangleCount: { enumerable: true, value: triangleCount },
        nodeCount: { enumerable: true, get: () => state.closed ? 0 : state.nodeCount },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed }
    })) as StaticTriangleCollision;
    states.set(owner, state);
    return owner;
}
function closestPoint(px: number, py: number,
pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, output: Float64Array): void {
    const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
    const apx = px - ax, apy = py - ay, apz = pz - az;
    const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) {
        output[4] = ax;
        output[5] = ay;
        output[6] = az;
        return;
    }
    const bpx = px - bx, bpy = py - by, bpz = pz - bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) {
        output[4] = bx;
        output[5] = by;
        output[6] = bz;
        return;
    }
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const v = d1 / (d1 - d3);
        output[4] = ax + v * abx;
        output[5] = ay + v * aby;
        output[6] = az + v * abz;
        return;
    }
    const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
    const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) {
        output[4] = cx;
        output[5] = cy;
        output[6] = cz;
        return;
    }
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        const w = d2 / (d2 - d6);
        output[4] = ax + w * acx;
        output[5] = ay + w * acy;
        output[6] = az + w * acz;
        return;
    }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
        const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
        output[4] = bx + w * (cx - bx);
        output[5] = by + w * (cy - by);
        output[6] = bz + w * (cz - bz);
        return;
    }
    const inverse = 1 / (va + vb + vc), v = vb * inverse, w = vc * inverse;
    output[4] = ax + abx * v + acx * w;
    output[5] = ay + aby * v + acy * w;
    output[6] = az + abz * v + acz * w;
}
/** AX-PHY-029 */
export function queryStaticTriangleSphere(owner: StaticTriangleCollision, x: number, y: number, z: number, radius: number, output: Float64Array): number {
    const state = requireOwner(owner);
    if (![x, y, z, radius].every(Number.isFinite) || Math.abs(x) > LIMIT || Math.abs(y) > LIMIT || Math.abs(z) > LIMIT
        || radius < 1e-4 || radius > 1e4 || !(output instanceof Float64Array) || output.length < 8)
        throw new RangeError("static triangle sphere query is invalid");
    let stackCount = 1, bestDistanceSquared = Infinity, bestFeature = 0xffffffff;
    state.stack![0] = 0;
    while (stackCount > 0) {
        const node = state.stack![--stackCount]!, bo = node * 6;
        const dx = x < state.bounds![bo]! ? state.bounds![bo]! - x : x > state.bounds![bo + 3]! ? x - state.bounds![bo + 3]! : 0;
        const dy = y < state.bounds![bo + 1]! ? state.bounds![bo + 1]! - y : y > state.bounds![bo + 4]! ? y - state.bounds![bo + 4]! : 0;
        const dz = z < state.bounds![bo + 2]! ? state.bounds![bo + 2]! - z : z > state.bounds![bo + 5]! ? z - state.bounds![bo + 5]! : 0;
        if (dx * dx + dy * dy + dz * dz > radius * radius + 1e-12 * Math.max(1, radius * radius))
            continue;
        if (state.left![node]! >= 0) {
            if (stackCount + 2 > state.stack!.length)
                return -1;
            state.stack![stackCount++] = state.right![node]!;
            state.stack![stackCount++] = state.left![node]!;
            continue;
        }
        const start = -state.left![node]! - 1, end = start + state.right![node]!;
        for (let cursor = start; cursor < end; cursor += 1) {
            const triangle = state.order![cursor]!, io = triangle * 3;
            const a = state.indices![io]! * 3, b = state.indices![io + 1]! * 3, c = state.indices![io + 2]! * 3;
            closestPoint(x, y, z, state.positions![a]!, state.positions![a + 1]!, state.positions![a + 2]!, state.positions![b]!,
            state.positions![b + 1]!, state.positions![b + 2]!, state.positions![c]!, state.positions![c + 1]!, state.positions![c + 2]!, output);
            const qx = x - output[4]!, qy = y - output[5]!, qz = z - output[6]!, distanceSquared = qx * qx + qy * qy + qz * qz;
            const feature = state.features![triangle]!;
            if (distanceSquared < bestDistanceSquared || distanceSquared === bestDistanceSquared && feature < bestFeature) {
                bestDistanceSquared = distanceSquared;
                bestFeature = feature;
                output[1] = output[4]!;
                output[2] = output[5]!;
                output[3] = output[6]!;
            }
        }
    }
    if (bestDistanceSquared > radius * radius + 1e-12 * Math.max(1, radius * radius))
        return 0;
    const distance = Math.sqrt(bestDistanceSquared), qx = x - output[1]!, qy = y - output[2]!, qz = z - output[3]!;
    if (distance > 1e-15) {
        output[1] = qx / distance;
        output[2] = qy / distance;
        output[3] = qz / distance;
    }
    else {
        output[1] = 0;
        output[2] = 1;
        output[3] = 0;
    }
    output[0] = distance - radius;
    output[4] = x - qx;
    output[5] = y - qy;
    output[6] = z - qz;
    output[7] = bestFeature;
    return 1;
}
/** AX-PHY-030 */
export function readStaticTriangleCollisionSnapshot(owner: StaticTriangleCollision): StaticTriangleCollisionSnapshot {
    const state = requireOwner(owner);
    return Object.freeze({ vertexCount: state.vertexCount, triangleCount: state.triangleCount, nodeCount: state.nodeCount,
        byteLength: state.byteLength, geometryHash: state.geometryHash });
}
/** AX-PHY-031 */
export function destroyStaticTriangleCollision(owner: StaticTriangleCollision): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("static triangle collision is foreign");
    if (state.closed)
        return;
    state.positions = null;
    state.indices = null;
    state.features = null;
    state.order = null;
    state.bounds = null;
    state.left = null;
    state.right = null;
    state.stack = null;
    state.byteLength = 0;
    state.closed = true;
}
/** AX-PHY-032 */
export function createHeightfieldTriangleCollision(width:
number, depth: number, cellSizeX: number, cellSizeZ: number, heights: Float64Array, diagonalPolicy: "alternating"): StaticTriangleCollision {
    if (!Number.isInteger(width) || width < 2 || width > 4096 || !Number.isInteger(depth) || depth < 2 || depth > 4096
        || !Number.isFinite(cellSizeX) || cellSizeX < 1e-4 || cellSizeX > 1e4 || !Number.isFinite(cellSizeZ)
        || cellSizeZ < 1e-4 || cellSizeZ > 1e4 || !(heights instanceof Float64Array)
        || heights.length !== width * depth || diagonalPolicy !== "alternating" || (width - 1) * cellSizeX > LIMIT
        || (depth - 1) * cellSizeZ > LIMIT)
        throw new RangeError("heightfield collision configuration is invalid");
    const vertices = width * depth, triangles = (width - 1) * (depth - 1) * 2;
    if (vertices > MAX_ITEMS || triangles > MAX_ITEMS || vertices * 24 + triangles * 12 > MAX_BYTES / 2)
        throw new RangeError("heightfield collision exceeds the compilation budget");
    const positions = new Float64Array(vertices * 3), indices = new Uint32Array(triangles * 3);
    for (let z = 0; z < depth; z += 1)
        for (let x = 0; x < width; x += 1) {
            const vertex = z * width + x, height = heights[vertex]!;
            if (!Number.isFinite(height) || Math.abs(height) > LIMIT)
                throw new RangeError("heightfield height is invalid");
            positions[vertex * 3] = x * cellSizeX;
            positions[vertex * 3 + 1] = height;
            positions[vertex * 3 + 2] = z * cellSizeZ;
        }
    let cursor = 0;
    for (let z = 0; z < depth - 1; z += 1)
        for (let x = 0; x < width - 1; x += 1) {
            const a = z * width + x, b = a + 1, c = a + width, d = c + 1;
            if (((x + z) & 1) === 0) {
                indices[cursor++] = a;
                indices[cursor++] = c;
                indices[cursor++] = d;
                indices[cursor++] = a;
                indices[cursor++] = d;
                indices[cursor++] = b;
            }
            else {
                indices[cursor++] = a;
                indices[cursor++] = c;
                indices[cursor++] = b;
                indices[cursor++] = b;
                indices[cursor++] = c;
                indices[cursor++] = d;
            }
        }
    return createStaticTriangleCollision(positions, indices);
}
