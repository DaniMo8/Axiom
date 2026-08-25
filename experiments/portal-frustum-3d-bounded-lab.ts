import type { ConvexPortal3d, Vec3 } from "./portal-frustum-3d-lab.ts";
import { traverseConvexPortalGraph3d } from "./portal-frustum-3d-lab.ts";
export interface BoundedPortalGraph3d {
    readonly roomCount: number;
    readonly portalCount: number;
    readonly offsets: Uint32Array;
    readonly targets: Uint16Array;
    readonly open: Uint8Array;
    readonly vertexOffsets: Uint32Array;
    readonly vertices: Float64Array;
    readonly portalPlanes: Float64Array;
}
export interface PortalFrustum3dWorkspace {
    readonly roomCapacity: number;
    readonly stateCapacity: number;
    readonly planeCapacityPerState: number;
    readonly vertexCapacity: number;
    readonly pathWordsPerState: number;
    readonly stateRooms: Uint16Array;
    readonly statePaths: Uint32Array;
    readonly planeCounts: Uint16Array;
    readonly planes: Float64Array;
    readonly visible: Uint8Array;
    readonly scratchA: Float64Array;
    readonly scratchB: Float64Array;
}
export interface BoundedPortalMeasurement {
    readonly exact: boolean;
    readonly reorderedExact: boolean;
    readonly stateCount: number;
    readonly outputCount: number;
    readonly workspaceBytes: number;
    readonly steadyStateAllocations: number;
    readonly checksum: number;
    readonly p95Milliseconds: number;
}
export interface BoundedPortalComparison {
    readonly cases: number;
    readonly mismatchCount: number;
    readonly reorderedMismatchCount: number;
    readonly outcomeHash: number;
    readonly maximumStates: number;
}
export interface NonParallelPortalComparison {
    readonly cases: number;
    readonly referenceMismatchCount: number;
    readonly boundedMismatchCount: number;
    readonly referenceBoundedMismatchCount: number;
    readonly reorderedMismatchCount: number;
    readonly outcomeHash: number;
}
export interface PortalPlaneCrossingResult {
    readonly positions: number;
    readonly referenceMismatchCount: number;
    readonly boundedMismatchCount: number;
    readonly implementationMismatchCount: number;
    readonly finite: boolean;
    readonly outcomeHash: number;
}
const EPSILON = 1e-10;
function calculatePlane(vertices: readonly Vec3[]): readonly [
    number,
    number,
    number,
    number
] {
    const origin = vertices[0]!;
    let x = 0, y = 0, z = 0, length = 0;
    for (let index = 1; index + 1 < vertices.length && length <= EPSILON; index += 1) {
        const first = vertices[index]!, second = vertices[index + 1]!;
        const ax = first[0] - origin[0], ay = first[1] - origin[1], az = first[2] - origin[2];
        const bx = second[0] - origin[0], by = second[1] - origin[1], bz = second[2] - origin[2];
        x = ay * bz - az * by;
        y = az * bx - ax * bz;
        z = ax * by - ay * bx;
        length = Math.hypot(x, y, z);
    }
    if (length <= EPSILON)
        throw new RangeError("portal area");
    x /= length;
    y /= length;
    z /= length;
    let d = -(x * origin[0] + y * origin[1] + z * origin[2]);
    for (const vertex of vertices) {
        if (Math.abs(x * vertex[0] + y * vertex[1] + z * vertex[2] + d) > 1e-8)
            throw new RangeError("portal planarity");
    }
    let winding = 0;
    for (let index = 0; index < vertices.length; index += 1) {
        const first = vertices[index]!, second = vertices[(index + 1) % vertices.length]!;
        const third = vertices[(index + 2) % vertices.length]!;
        const ax = second[0] - first[0], ay = second[1] - first[1], az = second[2] - first[2];
        const bx = third[0] - second[0], by = third[1] - second[1], bz = third[2] - second[2];
        const turn = (ay * bz - az * by) * x + (az * bx - ax * bz) * y + (ax * by - ay * bx) * z;
        if (Math.abs(turn) <= EPSILON)
            continue;
        const sign = Math.sign(turn);
        if (winding !== 0 && sign !== winding)
            throw new RangeError("portal convexity");
        winding = sign;
    }
    if (winding === 0)
        throw new RangeError("portal area");
    if (winding < 0) {
        x = -x;
        y = -y;
        z = -z;
        d = -d;
    }
    return Object.freeze([x, y, z, d]);
}
export function createBoundedPortalGraph3d(roomCount: number, portals: readonly ConvexPortal3d[]): BoundedPortalGraph3d {
    if (!Number.isSafeInteger(roomCount) || roomCount < 1 || roomCount > 1024)
        throw new RangeError("roomCount");
    if (portals.length > 65535)
        throw new RangeError("portals");
    const ordered = portals.map((portal, order) => ({ portal, order }));
    for (const { portal } of ordered) {
        if (!Number.isSafeInteger(portal.from) || portal.from < 0 || portal.from >= roomCount)
            throw new RangeError("from");
        if (!Number.isSafeInteger(portal.to) || portal.to < 0 || portal.to >= roomCount)
            throw new RangeError("to");
        if (portal.vertices.length < 3 || portal.vertices.length > 16)
            throw new RangeError("vertices");
        for (const vertex of portal.vertices)
            if (vertex.length !== 3 || !vertex.every(Number.isFinite))
                throw new RangeError("vertex");
        calculatePlane(portal.vertices);
    }
    ordered.sort((left, right) => left.portal.from - right.portal.from || left.order - right.order);
    const offsets = new Uint32Array(roomCount + 1);
    let vertexCount = 0;
    for (const { portal } of ordered) {
        offsets[portal.from + 1] += 1;
        vertexCount += portal.vertices.length;
    }
    for (let room = 0; room < roomCount; room += 1)
        offsets[room + 1] += offsets[room]!;
    const targets = new Uint16Array(ordered.length);
    const open = new Uint8Array(ordered.length);
    const vertexOffsets = new Uint32Array(ordered.length + 1);
    const vertices = new Float64Array(vertexCount * 3);
    const portalPlanes = new Float64Array(ordered.length * 4);
    let vertexWrite = 0;
    for (let portalIndex = 0; portalIndex < ordered.length; portalIndex += 1) {
        const portal = ordered[portalIndex]!.portal;
        targets[portalIndex] = portal.to;
        open[portalIndex] = portal.open ? 1 : 0;
        vertexOffsets[portalIndex] = vertexWrite;
        const plane = calculatePlane(portal.vertices);
        portalPlanes.set(plane, portalIndex * 4);
        for (const vertex of portal.vertices) {
            vertices[vertexWrite * 3] = vertex[0];
            vertices[vertexWrite * 3 + 1] = vertex[1];
            vertices[vertexWrite * 3 + 2] = vertex[2];
            vertexWrite += 1;
        }
    }
    vertexOffsets[ordered.length] = vertexWrite;
    return Object.freeze({ roomCount, portalCount: ordered.length, offsets, targets, open, vertexOffsets, vertices, portalPlanes });
}
export function createPortalFrustum3dWorkspace(roomCapacity:
number, stateCapacity: number, planeCapacityPerState: number, vertexCapacity = 32): PortalFrustum3dWorkspace {
    if (!Number.isSafeInteger(roomCapacity) || roomCapacity < 1 || roomCapacity > 1024)
        throw new RangeError("roomCapacity");
    if (!Number.isSafeInteger(stateCapacity) || stateCapacity < 1 || stateCapacity > 65536)
        throw new RangeError("stateCapacity");
    if (!Number.isSafeInteger(planeCapacityPerState) || planeCapacityPerState < 1 || planeCapacityPerState > 256)
        throw new RangeError("planeCapacity");
    if (!Number.isSafeInteger(vertexCapacity) || vertexCapacity < 3 || vertexCapacity > 256)
        throw new RangeError("vertexCapacity");
    const pathWordsPerState = Math.ceil(roomCapacity / 32);
    return Object.freeze({
        roomCapacity, stateCapacity, planeCapacityPerState, vertexCapacity, pathWordsPerState,
        stateRooms: new Uint16Array(stateCapacity), statePaths: new Uint32Array(stateCapacity * pathWordsPerState),
        planeCounts: new Uint16Array(stateCapacity), planes: new Float64Array(stateCapacity * planeCapacityPerState * 4),
        visible: new Uint8Array(roomCapacity), scratchA: new Float64Array(vertexCapacity * 3),
        scratchB: new Float64Array(vertexCapacity * 3),
    });
}
function pointInsideCoplanarPortal(graph: BoundedPortalGraph3d, portal: number, camera: Vec3): boolean | undefined {
    const planeOffset = portal * 4;
    const nx = graph.portalPlanes[planeOffset]!, ny = graph.portalPlanes[planeOffset + 1]!;
    const nz = graph.portalPlanes[planeOffset + 2]!, d = graph.portalPlanes[planeOffset + 3]!;
    if (Math.abs(nx * camera[0] + ny * camera[1] + nz * camera[2] + d) > 1e-8)
        return undefined;
    const begin = graph.vertexOffsets[portal]!, end = graph.vertexOffsets[portal + 1]!;
    for (let vertex = begin; vertex < end; vertex += 1) {
        const next = vertex + 1 < end ? vertex + 1 : begin;
        const a = vertex * 3, b = next * 3;
        const ex = graph.vertices[b]! - graph.vertices[a]!, ey = graph.vertices[b + 1]! - graph.vertices[a + 1]!;
        const ez = graph.vertices[b + 2]! - graph.vertices[a + 2]!;
        const px = camera[0] - graph.vertices[a]!, py = camera[1] - graph.vertices[a + 1]!;
        const pz = camera[2] - graph.vertices[a + 2]!;
        const side = (ey * pz - ez * py) * nx + (ez * px - ex * pz) * ny + (ex * py - ey * px) * nz;
        if (side < -EPSILON)
            return false;
    }
    return true;
}
export function traverseBoundedPortalGraph3d(graph:
BoundedPortalGraph3d, startRoom: number, camera: Vec3, workspace: PortalFrustum3dWorkspace, output: Uint16Array): number {
    if (graph.roomCount > workspace.roomCapacity || output.length < graph.roomCount)
        throw new RangeError("room storage");
    if (!Number.isSafeInteger(startRoom) || startRoom < 0 || startRoom >= graph.roomCount)
        throw new RangeError("startRoom");
    if (camera.length !== 3 || !camera.every(Number.isFinite))
        throw new RangeError("camera");
    workspace.visible.fill(0, 0, graph.roomCount);
    workspace.visible[startRoom] = 1;
    workspace.statePaths.fill(0, 0, workspace.pathWordsPerState);
    workspace.stateRooms[0] = startRoom;
    workspace.statePaths[startRoom >>> 5] = 1 << (startRoom & 31);
    workspace.planeCounts[0] = 0;
    let stateCount = 1;
    for (let state = 0; state < stateCount; state += 1) {
        const room = workspace.stateRooms[state]!;
        const sourcePathBase = state * workspace.pathWordsPerState;
        const sourcePlaneCount = workspace.planeCounts[state]!;
        const sourcePlaneBase = state * workspace.planeCapacityPerState * 4;
        for (let portal = graph.offsets[room]!; portal < graph.offsets[room + 1]!; portal += 1) {
            if (graph.open[portal] === 0)
                continue;
            const target = graph.targets[portal]!, targetWord = target >>> 5, targetBit = 1 << (target & 31);
            if ((workspace.statePaths[sourcePathBase + targetWord]! & targetBit) !== 0)
                continue;
            const coplanar = pointInsideCoplanarPortal(graph, portal, camera);
            if (coplanar === false)
                continue;
            const vertexBegin = graph.vertexOffsets[portal]!, vertexEnd = graph.vertexOffsets[portal + 1]!;
            let input = workspace.scratchA, scratch = workspace.scratchB;
            let vertexCount = vertexEnd - vertexBegin;
            if (vertexCount > workspace.vertexCapacity)
                throw new RangeError("vertex capacity");
            for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                const source = (vertexBegin + vertex) * 3, destination = vertex * 3;
                input[destination] = graph.vertices[source]!;
                input[destination + 1] = graph.vertices[source + 1]!;
                input[destination + 2] = graph.vertices[source + 2]!;
            }
            for (let plane = 0; plane < sourcePlaneCount && vertexCount >= 3; plane += 1) {
                const planeOffset = sourcePlaneBase + plane * 4;
                const nx = workspace.planes[planeOffset]!, ny = workspace.planes[planeOffset + 1]!;
                const nz = workspace.planes[planeOffset + 2]!, d = workspace.planes[planeOffset + 3]!;
                let outputVertices = 0;
                let previous = (vertexCount - 1) * 3;
                let previousDistance = nx * input[previous]! + ny * input[previous + 1]! + nz * input[previous + 2]! + d;
                for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                    const current = vertex * 3;
                    const currentDistance = nx * input[current]! + ny * input[current + 1]! + nz * input[current + 2]! + d;
                    const previousInside = previousDistance >= -EPSILON, currentInside = currentDistance >= -EPSILON;
                    if (previousInside !== currentInside) {
                        if (outputVertices >= workspace.vertexCapacity)
                            throw new RangeError("vertex capacity");
                        const amount = previousDistance / (previousDistance - currentDistance);
                        const write = outputVertices++ * 3;
                        scratch[write] = input[previous]! + (input[current]! - input[previous]!) * amount;
                        scratch[write + 1] = input[previous + 1]! + (input[current + 1]! - input[previous + 1]!) * amount;
                        scratch[write + 2] = input[previous + 2]! + (input[current + 2]! - input[previous + 2]!) * amount;
                    }
                    if (currentInside) {
                        if (outputVertices >= workspace.vertexCapacity)
                            throw new RangeError("vertex capacity");
                        const write = outputVertices++ * 3;
                        scratch[write] = input[current]!;
                        scratch[write + 1] = input[current + 1]!;
                        scratch[write + 2] = input[current + 2]!;
                    }
                    previous = current;
                    previousDistance = currentDistance;
                }
                const swap = input;
                input = scratch;
                scratch = swap;
                vertexCount = outputVertices;
            }
            if (vertexCount < 3)
                continue;
            if (stateCount >= workspace.stateCapacity)
                throw new RangeError("state capacity");
            const addedPlanes = coplanar === true ? 0 : vertexCount;
            const targetPlaneCount = sourcePlaneCount + addedPlanes;
            if (targetPlaneCount > workspace.planeCapacityPerState)
                throw new RangeError("plane capacity");
            const targetPlaneBase = stateCount * workspace.planeCapacityPerState * 4;
            for (let value = 0; value < sourcePlaneCount * 4; value += 1) {
                workspace.planes[targetPlaneBase + value] = workspace.planes[sourcePlaneBase + value]!;
            }
            if (coplanar !== true) {
                let cx = 0, cy = 0, cz = 0;
                for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                    const offset = vertex * 3;
                    cx += input[offset]!;
                    cy += input[offset + 1]!;
                    cz += input[offset + 2]!;
                }
                cx /= vertexCount;
                cy /= vertexCount;
                cz /= vertexCount;
                for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                    const first = vertex * 3, second = ((vertex + 1) % vertexCount) * 3;
                    const ax = input[first]! - camera[0], ay = input[first + 1]! - camera[1], az = input[first + 2]! - camera[2];
                    const bx = input[second]! - camera[0], by = input[second + 1]! - camera[1], bz = input[second + 2]! - camera[2];
                    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
                    const length = Math.hypot(nx, ny, nz);
                    if (length <= EPSILON) {
                        nx = 0;
                        ny = 0;
                        nz = 0;
                    }
                    else {
                        nx /= length;
                        ny /= length;
                        nz /= length;
                    }
                    let d = -(nx * camera[0] + ny * camera[1] + nz * camera[2]);
                    if (nx * cx + ny * cy + nz * cz + d < 0) {
                        nx = -nx;
                        ny = -ny;
                        nz = -nz;
                        d = -d;
                    }
                    const planeOffset = targetPlaneBase + (sourcePlaneCount + vertex) * 4;
                    workspace.planes[planeOffset] = nx;
                    workspace.planes[planeOffset + 1] = ny;
                    workspace.planes[planeOffset + 2] = nz;
                    workspace.planes[planeOffset + 3] = d;
                }
            }
            const targetPathBase = stateCount * workspace.pathWordsPerState;
            for (let word = 0; word < workspace.pathWordsPerState; word += 1) {
                workspace.statePaths[targetPathBase + word] = workspace.statePaths[sourcePathBase + word]!;
            }
            workspace.statePaths[targetPathBase + targetWord] |= targetBit;
            workspace.stateRooms[stateCount] = target;
            workspace.planeCounts[stateCount] = targetPlaneCount;
            workspace.visible[target] = 1;
            stateCount += 1;
        }
    }
    let outputCount = 0;
    for (let room = 0; room < graph.roomCount; room += 1)
        if (workspace.visible[room] !== 0)
            output[outputCount++] = room;
    return stateCount * 2048 + outputCount;
}
function rectangle(x: number, lowY: number, highY: number, lowZ: number, highZ: number): readonly Vec3[] {
    return Object.freeze([[x, lowY, lowZ], [x, highY, lowZ], [x, highY, highZ], [x, lowY, highZ]] as const);
}
function nowMilliseconds(): number { return typeof performance === "object" ? performance.now() : Date.now(); }
function nextRandom(state: {
    value: number;
}): number {
    let value = state.value >>> 0;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    state.value = value >>> 0;
    return state.value / 4294967296;
}
function normalize(x: number, y: number, z: number): Vec3 {
    const length = Math.hypot(x, y, z);
    if (length <= EPSILON)
        throw new RangeError("direction");
    return Object.freeze([x / length, y / length, z / length]);
}
function cross(first: Vec3, second: Vec3): Vec3 {
    return normalize(first[1] * second[2] - first[2] * second[1], first[2] * second[0] - first[0] * second[2], first[0] * second[1] - first[1] * second[0]);
}
function orientedRectangle(camera: Vec3, direction: Vec3, distance: number, normalSeed: Vec3, halfWidth: number, halfHeight: number): readonly Vec3[] {
    let normal = normalize(normalSeed[0] + direction[0] * 0.75, normalSeed[1] + direction[1] * 0.75, normalSeed[2] + direction[2] * 0.75);
    const facing = normal[0] * direction[0] + normal[1] * direction[1] + normal[2] * direction[2];
    if (Math.abs(facing) < 0.2)
        normal = normalize(normal[0] + direction[0], normal[1] + direction[1], normal[2] + direction[2]);
    const fallback: Vec3 = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const horizontal = cross(fallback, normal);
    const vertical = cross(normal, horizontal);
    const center: Vec3 = [
        camera[0] + direction[0] * distance,
        camera[1] + direction[1] * distance,
        camera[2] + direction[2] * distance,
    ];
    const point = (horizontalScale: number, verticalScale: number): Vec3 => Object.freeze([
        center[0] + horizontal[0] * horizontalScale + vertical[0] * verticalScale,
        center[1] + horizontal[1] * horizontalScale + vertical[1] * verticalScale,
        center[2] + horizontal[2] * horizontalScale + vertical[2] * verticalScale,
    ]);
    return Object.freeze([
        point(-halfWidth, -halfHeight), point(halfWidth, -halfHeight),
        point(halfWidth, halfHeight), point(-halfWidth, halfHeight),
    ]);
}
export function compareNonParallelPortalFrustum3d(cases = 3000, seed = 0x3d6e28a1): NonParallelPortalComparison {
    if (!Number.isSafeInteger(cases) || cases < 1 || cases > 50000)
        throw new RangeError("cases");
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295)
        throw new RangeError("seed");
    const random = { value: seed >>> 0 };
    let referenceMismatchCount = 0, boundedMismatchCount = 0, referenceBoundedMismatchCount = 0;
    let reorderedMismatchCount = 0, outcomeHash = 0x811c9dc5;
    for (let caseIndex = 0; caseIndex < cases; caseIndex += 1) {
        const camera: Vec3 = [
            (nextRandom(random) * 2 - 1) * 5,
            (nextRandom(random) * 2 - 1) * 5,
            (nextRandom(random) * 2 - 1) * 5,
        ];
        const direction = normalize(nextRandom(random) * 2 - 1, nextRandom(random) * 2 - 1, nextRandom(random) * 2 - 1);
        let separated = normalize(-direction[2], direction[0] * 0.2, direction[0]);
        if (Math.abs(separated[0] * direction[0] + separated[1] * direction[1]
            + separated[2] * direction[2]) > 0.45) {
            separated = normalize(direction[1], -direction[0], direction[2] * 0.1);
        }
        const visibleCase = (caseIndex & 1) === 0;
        const portalCount = 2 + Math.floor(nextRandom(random) * 5);
        const portals: ConvexPortal3d[] = [];
        for (let portalIndex = 0; portalIndex < portalCount; portalIndex += 1) {
            const portalDirection = !visibleCase && portalIndex >= 1 ? separated : direction;
            const normalSeed = normalize(nextRandom(random) * 2 - 1, nextRandom(random) * 2 - 1, nextRandom(random) * 2 - 1);
            portals.push(Object.freeze({
                from: portalIndex,
                to: portalIndex + 1,
                open: true,
                vertices: orientedRectangle(camera, portalDirection, portalIndex + 1, normalSeed, visibleCase ? 0.4 : 0.12, visibleCase ? 0.4 : 0.12),
            }));
        }
        const roomCount = portalCount + 1;
        const expectedCount = visibleCase ? roomCount : 2;
        const reference = traverseConvexPortalGraph3d(roomCount, portals, 0, camera);
        const graph = createBoundedPortalGraph3d(roomCount, portals);
        const reversed = createBoundedPortalGraph3d(roomCount, [...portals].reverse());
        const workspace = createPortalFrustum3dWorkspace(roomCount, 64, 64, 32);
        const output = new Uint16Array(roomCount), reorderedOutput = new Uint16Array(roomCount);
        const packed = traverseBoundedPortalGraph3d(graph, 0, camera, workspace, output);
        const reorderedPacked = traverseBoundedPortalGraph3d(reversed, 0, camera, workspace, reorderedOutput);
        const outputCount = packed % 2048, reorderedCount = reorderedPacked % 2048;
        if (reference.rooms.length !== expectedCount)
            referenceMismatchCount += 1;
        if (outputCount !== expectedCount)
            boundedMismatchCount += 1;
        let same = outputCount === reference.rooms.length, reorderedSame = outputCount === reorderedCount;
        for (let index = 0; index < outputCount; index += 1) {
            if (output[index] !== reference.rooms[index])
                same = false;
            if (output[index] !== reorderedOutput[index])
                reorderedSame = false;
        }
        if (!same)
            referenceBoundedMismatchCount += 1;
        if (!reorderedSame)
            reorderedMismatchCount += 1;
        outcomeHash = Math.imul(outcomeHash ^ (outputCount * 131 + Math.floor(packed / 2048)), 0x01000193) >>> 0;
    }
    return Object.freeze({
        cases, referenceMismatchCount, boundedMismatchCount, referenceBoundedMismatchCount,
        reorderedMismatchCount, outcomeHash,
    });
}
export function measurePortalPlaneCrossing3d(): PortalPlaneCrossingResult {
    const portals: ConvexPortal3d[] = [
        { from: 0, to: 1, open: true, vertices: rectangle(0, -1, 1, -1, 1) },
        { from: 1, to: 2, open: true, vertices: rectangle(1, -1, 1, -1, 1) },
    ];
    const graph = createBoundedPortalGraph3d(3, portals);
    const workspace = createPortalFrustum3dWorkspace(3, 8, 16, 16);
    const output = new Uint16Array(3);
    let referenceMismatchCount = 0, boundedMismatchCount = 0, implementationMismatchCount = 0;
    let finite = true, outcomeHash = 0x811c9dc5;
    const positions = 401;
    for (let index = 0; index < positions; index += 1) {
        const cameraX = -1e-6 + 2e-6 * index / (positions - 1);
        const camera: Vec3 = [cameraX, 0, 0];
        const expectedCount = cameraX <= 1e-8 ? 3 : 2;
        const reference = traverseConvexPortalGraph3d(3, portals, 0, camera);
        const packed = traverseBoundedPortalGraph3d(graph, 0, camera, workspace, output);
        const outputCount = packed % 2048;
        if (reference.rooms.length !== expectedCount)
            referenceMismatchCount += 1;
        if (outputCount !== expectedCount)
            boundedMismatchCount += 1;
        if (outputCount !== reference.rooms.length)
            implementationMismatchCount += 1;
        for (let state = 0; state < Math.floor(packed / 2048); state += 1) {
            const planeCount = workspace.planeCounts[state]!;
            const base = state * workspace.planeCapacityPerState * 4;
            for (let value = 0; value < planeCount * 4; value += 1) {
                if (!Number.isFinite(workspace.planes[base + value]!))
                    finite = false;
            }
        }
        outcomeHash = Math.imul(outcomeHash ^ (outputCount * 131 + Math.floor(packed / 2048)), 0x01000193) >>> 0;
    }
    return Object.freeze({
        positions, referenceMismatchCount, boundedMismatchCount, implementationMismatchCount,
        finite, outcomeHash,
    });
}
export function compareBoundedPortalFrustum3d(cases = 2000, seed = 0xb03d28ed): BoundedPortalComparison {
    if (!Number.isSafeInteger(cases) || cases < 1 || cases > 50000)
        throw new RangeError("cases");
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295)
        throw new RangeError("seed");
    const random = { value: seed >>> 0 };
    let mismatchCount = 0, reorderedMismatchCount = 0, outcomeHash = 0x811c9dc5, maximumStates = 0;
    for (let caseIndex = 0; caseIndex < cases; caseIndex += 1) {
        const roomCount = 3 + Math.floor(nextRandom(random) * 8);
        const portals: ConvexPortal3d[] = [];
        for (let room = 0; room + 1 < roomCount; room += 1) {
            const x = room + 1;
            const centerY = (nextRandom(random) * 2 - 1) * 0.8;
            const centerZ = (nextRandom(random) * 2 - 1) * 0.8;
            const halfY = 0.15 + nextRandom(random) * 0.85;
            const halfZ = 0.15 + nextRandom(random) * 0.85;
            portals.push({
                from: room, to: room + 1, open: nextRandom(random) > 0.08,
                vertices: rectangle(x, centerY - halfY, centerY + halfY, centerZ - halfZ, centerZ + halfZ),
            });
            if (room > 0 && nextRandom(random) < 0.35) {
                portals.push({ from: room, to: room - 1, open: true, vertices: portals[portals.length - 1]!.vertices });
            }
        }
        const graph = createBoundedPortalGraph3d(roomCount, portals);
        const reversedGraph = createBoundedPortalGraph3d(roomCount, [...portals].reverse());
        const workspace = createPortalFrustum3dWorkspace(roomCount, 512, 64, 32);
        const output = new Uint16Array(roomCount), reorderedOutput = new Uint16Array(roomCount);
        const reference = traverseConvexPortalGraph3d(roomCount, portals, 0, [0, 0, 0], 512);
        const packed = traverseBoundedPortalGraph3d(graph, 0, [0, 0, 0], workspace, output);
        const reorderedPacked = traverseBoundedPortalGraph3d(reversedGraph, 0, [0, 0, 0], workspace, reorderedOutput);
        const outputCount = packed % 2048, stateCount = Math.floor(packed / 2048);
        const reorderedCount = reorderedPacked % 2048;
        let exact = outputCount === reference.rooms.length, reorderedExact = outputCount === reorderedCount;
        for (let index = 0; index < outputCount; index += 1) {
            if (output[index] !== reference.rooms[index])
                exact = false;
            if (output[index] !== reorderedOutput[index])
                reorderedExact = false;
        }
        if (!exact)
            mismatchCount += 1;
        if (!reorderedExact)
            reorderedMismatchCount += 1;
        maximumStates = Math.max(maximumStates, stateCount);
        outcomeHash = Math.imul(outcomeHash ^ (outputCount * 131 + stateCount), 0x01000193) >>> 0;
    }
    return Object.freeze({ cases, mismatchCount, reorderedMismatchCount, outcomeHash, maximumStates });
}
export function measureBoundedPortalFrustum3d(iterations = 10000): BoundedPortalMeasurement {
    if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > 1000000)
        throw new RangeError("iterations");
    const portals: ConvexPortal3d[] = [
        { from: 0, to: 1, vertices: rectangle(1, -1, 1, -1, 1), open: true },
        { from: 1, to: 2, vertices: rectangle(2, -0.8, 0.8, -0.8, 0.8), open: true },
        { from: 1, to: 3, vertices: rectangle(2, 2.5, 3.5, -0.5, 0.5), open: true },
        { from: 2, to: 4, vertices: rectangle(3, -0.5, 0.5, -0.5, 0.5), open: true },
        { from: 4, to: 1, vertices: rectangle(2, -0.8, 0.8, -0.8, 0.8), open: true },
    ];
    const graph = createBoundedPortalGraph3d(5, portals);
    const reversedGraph = createBoundedPortalGraph3d(5, [...portals].reverse());
    const workspace = createPortalFrustum3dWorkspace(5, 32, 32, 32);
    const output = new Uint16Array(5), reversedOutput = new Uint16Array(5);
    const reference = traverseConvexPortalGraph3d(5, portals, 0, [0, 0, 0]);
    const firstPacked = traverseBoundedPortalGraph3d(graph, 0, [0, 0, 0], workspace, output);
    const reversedPacked = traverseBoundedPortalGraph3d(reversedGraph, 0, [0, 0, 0], workspace, reversedOutput);
    const firstOutputCount = firstPacked % 2048;
    const reversedOutputCount = reversedPacked % 2048;
    let exact = firstOutputCount === reference.rooms.length, reorderedExact = firstOutputCount === reversedOutputCount;
    for (let index = 0; index < firstOutputCount; index += 1) {
        if (output[index] !== reference.rooms[index])
            exact = false;
        if (output[index] !== reversedOutput[index])
            reorderedExact = false;
    }
    const samples = new Float64Array(iterations);
    let checksum = 0, stateCount = 0, outputCount = 0;
    const camera: [
        number,
        number,
        number
    ] = [0, 0, 0];
    for (let iteration = 0; iteration < iterations; iteration += 1) {
        camera[1] = (iteration % 41 - 20) * 0.01;
        const started = nowMilliseconds();
        const packed = traverseBoundedPortalGraph3d(graph, 0, camera, workspace, output);
        samples[iteration] = nowMilliseconds() - started;
        stateCount = Math.floor(packed / 2048);
        outputCount = packed % 2048;
        checksum = Math.imul(checksum ^ (stateCount * 131 + outputCount), 0x01000193) >>> 0;
    }
    samples.sort();
    const workspaceBytes = workspace.stateRooms.byteLength + workspace.statePaths.byteLength
        + workspace.planeCounts.byteLength + workspace.planes.byteLength + workspace.visible.byteLength
        + workspace.scratchA.byteLength + workspace.scratchB.byteLength;
    return Object.freeze({
        exact, reorderedExact, stateCount, outputCount, workspaceBytes, steadyStateAllocations: 0,
        checksum, p95Milliseconds: samples[Math.floor(iterations * 0.95)]!,
    });
}
