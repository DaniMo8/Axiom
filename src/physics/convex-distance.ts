const LIMIT = 10000;
const TOLERANCE = 1e-9;
export interface PhysicsConvexWorkspace {
    readonly maximumVertices: number;
    readonly maximumIterations: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    supportA: Float64Array | null;
    supportB: Float64Array | null;
    difference: Float64Array | null;
    barycentric: Float64Array | null;
    candidateBarycentric: Float64Array | null;
    candidatePoint: Float64Array | null;
    count: number;
    maximumVertices: number;
    maximumIterations: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<PhysicsConvexWorkspace, State>();
function requireConvexWorkspace(owner: PhysicsConvexWorkspace): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.supportA === null || !Object.isFrozen(owner))
        throw new TypeError("convex workspace is closed or foreign");
    return state;
}
function supportConvex(vertices: Float64Array, count: number, x: number, y: number, z: number): number {
    let selected = 0, best = -Infinity;
    for (let index = 0; index < count; index += 1) {
        const offset = index * 3, projection = vertices[offset]! * x + vertices[offset + 1]! * y + vertices[offset + 2]! * z;
        const selectedOffset = selected * 3;
        if (projection > best || projection === best && (vertices[offset]! < vertices[selectedOffset]!
            || vertices[offset] === vertices[selectedOffset] && (vertices[offset + 1]! < vertices[selectedOffset + 1]!
                || vertices[offset + 1] === vertices[selectedOffset + 1] && vertices[offset + 2]! < vertices[selectedOffset + 2]!))) {
            best = projection;
            selected = index;
        }
    }
    return selected;
}
function triangleOrigin(state: State, ia: number, ib: number, ic: number): number {
    const w = state.difference!, bary = state.candidateBarycentric!, point = state.candidatePoint!;
    bary.fill(0);
    const a = ia * 3, b = ib * 3, c = ic * 3, ax = w[a]!, ay = w[a + 1]!, az = w[a + 2]!;
    const bx = w[b]!, by = w[b + 1]!, bz = w[b + 2]!, cx = w[c]!, cy = w[c + 1]!, cz = w[c + 2]!;
    const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
    const apx = -ax, apy = -ay, apz = -az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) {
        bary[ia] = 1;
        point[0] = ax;
        point[1] = ay;
        point[2] = az;
    }
    else {
        const bpx = -bx, bpy = -by, bpz = -bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
        if (d3 >= 0 && d4 <= d3) {
            bary[ib] = 1;
            point[0] = bx;
            point[1] = by;
            point[2] = bz;
        }
        else {
            const vc = d1 * d4 - d3 * d2;
            if (vc <= 0 && d1 >= 0 && d3 <= 0) {
                const v = d1 / (d1 - d3);
                bary[ia] = 1 - v;
                bary[ib] = v;
                point[0] = ax + v * abx;
                point[1] = ay + v * aby;
                point[2] = az + v * abz;
            }
            else {
                const cpx = -cx, cpy = -cy, cpz = -cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
                if (d6 >= 0 && d5 <= d6) {
                    bary[ic] = 1;
                    point[0] = cx;
                    point[1] = cy;
                    point[2] = cz;
                }
                else {
                    const vb = d5 * d2 - d1 * d6;
                    if (vb <= 0 && d2 >= 0 && d6 <= 0) {
                        const v = d2 / (d2 - d6);
                        bary[ia] = 1 - v;
                        bary[ic] = v;
                        point[0] = ax + v * acx;
                        point[1] = ay + v * acy;
                        point[2] = az + v * acz;
                    }
                    else {
                        const va = d3 * d6 - d5 * d4;
                        if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
                            const v = (d4 - d3) / ((d4 - d3) + (d5 - d6));
                            bary[ib] = 1 - v;
                            bary[ic] = v;
                            point[0] = bx + v * (cx - bx);
                            point[1] = by + v * (cy - by);
                            point[2] = bz + v * (cz - bz);
                        }
                        else {
                            const inverse = 1 / (va + vb + vc), v = vb * inverse, q = vc * inverse;
                            bary[ia] = 1 - v - q;
                            bary[ib] = v;
                            bary[ic] = q;
                            point[0] = ax + abx * v + acx * q;
                            point[1] = ay + aby * v + acy * q;
                            point[2] = az + abz * v + acz * q;
                        }
                    }
                }
            }
        }
    }
    return point[0]! * point[0]! + point[1]! * point[1]! + point[2]! * point[2]!;
}
function reduceConvexSimplex(state: State): number {
    const w = state.difference!, bary = state.barycentric!;
    bary.fill(0);
    if (state.count === 1) {
        bary[0] = 1;
        state.candidatePoint![0] = w[0]!;
        state.candidatePoint![1] = w[1]!;
        state.candidatePoint![2] = w[2]!;
        return w[0]! * w[0]! + w[1]! * w[1]! + w[2]! * w[2]!;
    }
    if (state.count === 2) {
        const dx = w[3]! - w[0]!, dy = w[4]! - w[1]!, dz = w[5]! - w[2]!, length = dx * dx + dy * dy + dz * dz;
        const t = length === 0 ? 0 : Math.min(1, Math.max(0, -(w[0]! * dx + w[1]! * dy + w[2]! * dz) / length));
        bary[0] = 1 - t;
        bary[1] = t;
    }
    else if (state.count === 3) {
        triangleOrigin(state, 0, 1, 2);
        bary.set(state.candidateBarycentric!);
    }
    else {
        const ax = w[0]! - w[9]!, ay = w[1]! - w[10]!, az = w[2]! - w[11]!, bx = w[3]! - w[9]!, by
        = w[4]! - w[10]!, bz = w[5]! - w[11]!, cx = w[6]! - w[9]!, cy = w[7]! - w[10]!, cz = w[8]! - w[11]!, rx = -w[9]!, ry = -w[10]!, rz = -w[11]!;
        const det = ax * (by * cz - bz * cy) - bx * (ay * cz - az * cy) + cx * (ay * bz - az * by);
        if (Math.abs(det) > 1e-18) {
            const u = (rx * (by * cz - bz * cy)
                - bx * (ry * cz - rz * cy) + cx * (ry * bz - rz * by)) / det, v = (ax * (ry * cz - rz * cy) - rx * (ay * cz - az * cy) + cx * (ay * rz
                - az * ry)) / det, q = (ax * (by * rz - bz * ry) - bx * (ay * rz - az * ry) + rx * (ay * bz - az * by)) / det, d = 1 - u - v - q;
            if (u >= -1e-12 && v >= -1e-12 && q >= -1e-12 && d >= -1e-12) {
                bary[0] = u;
                bary[1] = v;
                bary[2] = q;
                bary[3] = d;
                return -1;
            }
        }
        let best = Infinity;
        for (let face = 0; face < 4; face += 1) {
            const ia = face === 0 ? 0 : face === 1 ? 0 : face === 2 ? 0 : 1, ib = face === 0 ? 1 : face
                === 1 ? 1 : face === 2 ? 2 : 2, ic = face === 0 ? 2 : face === 1 ? 3 : face === 2 ? 3 : 3, distance = triangleOrigin(state, ia, ib, ic);
            if (distance < best) {
                best = distance;
                bary.set(state.candidateBarycentric!);
            }
        }
    }
    let write = 0, px = 0, py = 0, pz = 0;
    for (let read = 0; read < state.count; read += 1)
        if (bary[read]! > 1e-14) {
            const source = read * 3, target = write * 3, weight = bary[read]!;
            state.supportA![target] = state.supportA![source]!;
            state.supportA![target + 1] = state.supportA![source + 1]!;
            state.supportA![target + 2] = state.supportA![source + 2]!;
            state.supportB![target] = state.supportB![source]!;
            state.supportB![target + 1] = state.supportB![source + 1]!;
            state.supportB![target + 2] = state.supportB![source + 2]!;
            w[target] = w[source]!;
            w[target + 1] = w[source + 1]!;
            w[target + 2] = w[source + 2]!;
            bary[write] = weight;
            px += w[target]! * weight;
            py += w[target + 1]! * weight;
            pz += w[target + 2]! * weight;
            write += 1;
        }
    for (let index = write; index < 4; index += 1)
        bary[index] = 0;
    state.count = write;
    state.candidatePoint![0] = px;
    state.candidatePoint![1] = py;
    state.candidatePoint![2] = pz;
    return px * px + py * py + pz * pz;
}
function writeConvexResult(state: State, distanceSquared: number, output: Float64Array): number {
    let ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
    for (let index = 0; index < state.count; index += 1) {
        const weight = state.barycentric![index]!, offset = index * 3;
        ax += state.supportA![offset]! * weight;
        ay += state.supportA![offset + 1]! * weight;
        az += state.supportA![offset + 2]! * weight;
        bx += state.supportB![offset]! * weight;
        by += state.supportB![offset + 1]! * weight;
        bz += state.supportB![offset + 2]! * weight;
    }
    const distance = distanceSquared < 0 ? 0 : Math.sqrt(distanceSquared);
    output[0] = distance;
    if (distance > TOLERANCE) {
        output[1] = (bx - ax) / distance;
        output[2] = (by - ay) / distance;
        output[3] = (bz - az) / distance;
    }
    else {
        output[1] = 1;
        output[2] = 0;
        output[3] = 0;
    }
    output[4] = ax;
    output[5] = ay;
    output[6] = az;
    output[7] = bx;
    output[8] = by;
    output[9] = bz;
    return distance <= TOLERANCE ? 1 : 0;
}
/** AX-PHY-036 */
export function createPhysicsConvexWorkspace(maximumVertices: number, maximumIterations: number): PhysicsConvexWorkspace {
    if (!Number.isInteger(maximumVertices) || maximumVertices < 4 || maximumVertices > 256 || !Number.isInteger(maximumIterations)
        || maximumIterations < 4 || maximumIterations > 64)
        throw new RangeError("convex workspace limits are invalid");
    const supportA = new Float64Array(12),
    supportB = new Float64Array(12), difference = new Float64Array(12), barycentric = new Float64Array(4), candidateBarycentric = new Float64Array(4),
    candidatePoint = new Float64Array(3), arrays = [supportA, supportB, difference, barycentric, candidateBarycentric, candidatePoint];
    const state: State = { supportA, supportB, difference, barycentric, candidateBarycentric, candidatePoint, count: 0, maximumVertices, maximumIterations,
        byteLength: arrays.reduce((sum, array) => sum + array.byteLength, 0), closed: false };
    const owner
    = Object.freeze(Object.defineProperties({}, { maximumVertices: { enumerable: true, value: maximumVertices }, maximumIterations: { enumerable: true,
            value: maximumIterations }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as PhysicsConvexWorkspace;
    states.set(owner, state);
    return owner;
}
/** AX-PHY-037 */
export function testPhysicsConvexDistance(owner:
PhysicsConvexWorkspace, a: Float64Array, aCount: number, b: Float64Array, bCount: number, output: Float64Array): number {
    const state = requireConvexWorkspace(owner);
    if (!(a instanceof Float64Array) || !(b instanceof Float64Array) || !Number.isInteger(aCount) || aCount < 4 || aCount > state.maximumVertices
        || !Number.isInteger(bCount) || bCount < 4 || bCount > state.maximumVertices || a.length < aCount * 3 || b.length < bCount * 3
        || !(output instanceof Float64Array) || output.length < 10)
        throw new RangeError("convex distance storage is invalid");
    for (let index = 0; index < aCount * 3; index += 1)
        if (!Number.isFinite(a[index]) || Math.abs(a[index]!) > LIMIT)
            throw new RangeError("convex A is invalid");
    for (let index = 0; index < bCount * 3; index += 1)
        if (!Number.isFinite(b[index]) || Math.abs(b[index]!) > LIMIT)
            throw new RangeError("convex B is invalid");
    state.count = 0;
    let dirX = 1, dirY = 0, dirZ = 0, previous = Infinity;
    for (let iteration = 0; iteration < state.maximumIterations; iteration += 1) {
        const ai = supportConvex(a, aCount, dirX, dirY, dirZ), bi = supportConvex(b, bCount, -dirX, -dirY,
        -dirZ), ao = ai * 3, bo = bi * 3, target = state.count * 3, wx = a[ao]! - b[bo]!, wy = a[ao + 1]! - b[bo + 1]!, wz = a[ao + 2]! - b[bo + 2]!;
        if (Number.isFinite(previous) && previous + wx * dirX + wy * dirY + wz * dirZ <= TOLERANCE * Math.max(1, previous))
            return writeConvexResult(state, previous, output);
        let duplicate = false;
        for (let old = 0; old < state.count; old += 1) {
            const offset = old * 3;
            if (state.difference![offset] === wx && state.difference![offset + 1] === wy
                && state.difference![offset + 2] === wz)
                duplicate = true;
        }
        if (duplicate)
            return -1;
        state.supportA![target] = a[ao]!;
        state.supportA![target + 1] = a[ao + 1]!;
        state.supportA![target + 2] = a[ao + 2]!;
        state.supportB![target] = b[bo]!;
        state.supportB![target + 1] = b[bo + 1]!;
        state.supportB![target + 2] = b[bo + 2]!;
        state.difference![target] = wx;
        state.difference![target + 1] = wy;
        state.difference![target + 2] = wz;
        state.count += 1;
        const distanceSquared = reduceConvexSimplex(state);
        if (distanceSquared < 0 || distanceSquared <= TOLERANCE * TOLERANCE)
            return writeConvexResult(state, distanceSquared, output);
        previous = distanceSquared;
        dirX = -state.candidatePoint![0]!;
        dirY = -state.candidatePoint![1]!;
        dirZ = -state.candidatePoint![2]!;
    }
    return -1;
}
/** AX-PHY-038 */
export function destroyPhysicsConvexWorkspace(owner: PhysicsConvexWorkspace): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("convex workspace is foreign");
    if (state.closed)
        return;
    state.supportA = null;
    state.supportB = null;
    state.difference = null;
    state.barycentric = null;
    state.candidateBarycentric = null;
    state.candidatePoint = null;
    state.byteLength = 0;
    state.closed = true;
}
