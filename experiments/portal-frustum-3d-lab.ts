export type Vec3 = readonly [
    number,
    number,
    number
];
export interface ConvexPortal3d {
    readonly from: number;
    readonly to: number;
    readonly vertices: readonly Vec3[];
    readonly open: boolean;
}
export interface PortalFrustum3dResult {
    readonly roomCount: number;
    readonly oracleExact: boolean;
    readonly reorderedExact: boolean;
    readonly verticalOcclusionExact: boolean;
    readonly horizontalOcclusionExact: boolean;
    readonly cycleBounded: boolean;
    readonly stateCount: number;
}
export interface RandomPortalFrustum3dResult {
    readonly cases: number;
    readonly falseCullCount: number;
    readonly falseSubmitCount: number;
    readonly reorderedMismatchCount: number;
    readonly maximumStateCount: number;
    readonly outcomeHash: number;
}
interface Plane {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly d: number;
}
interface TraversalState {
    readonly room: number;
    readonly planes: readonly Plane[];
    readonly path: bigint;
}
const EPSILON = 1e-10;
function validatePortal(portal: ConvexPortal3d, roomCount: number): void {
    if (!Number.isSafeInteger(portal.from) || portal.from < 0 || portal.from >= roomCount)
        throw new RangeError("from");
    if (!Number.isSafeInteger(portal.to) || portal.to < 0 || portal.to >= roomCount)
        throw new RangeError("to");
    if (portal.vertices.length < 3 || portal.vertices.length > 16)
        throw new RangeError("vertices");
    for (const vertex of portal.vertices) {
        if (vertex.length !== 3 || !vertex.every(Number.isFinite))
            throw new RangeError("vertex");
    }
    polygonPlane(portal.vertices);
}
function polygonPlane(vertices: readonly Vec3[]): Plane {
    const origin = vertices[0]!;
    let normalX = 0, normalY = 0, normalZ = 0, length = 0;
    for (let index = 1; index + 1 < vertices.length && length <= EPSILON; index += 1) {
        const first = vertices[index]!;
        const second = vertices[index + 1]!;
        const ax = first[0] - origin[0], ay = first[1] - origin[1], az = first[2] - origin[2];
        const bx = second[0] - origin[0], by = second[1] - origin[1], bz = second[2] - origin[2];
        normalX = ay * bz - az * by;
        normalY = az * bx - ax * bz;
        normalZ = ax * by - ay * bx;
        length = Math.hypot(normalX, normalY, normalZ);
    }
    if (length <= EPSILON)
        throw new RangeError("portal area");
    normalX /= length;
    normalY /= length;
    normalZ /= length;
    const d = -(normalX * origin[0] + normalY * origin[1] + normalZ * origin[2]);
    for (const vertex of vertices) {
        const distance = normalX * vertex[0] + normalY * vertex[1] + normalZ * vertex[2] + d;
        if (Math.abs(distance) > 1e-8)
            throw new RangeError("portal planarity");
    }
    let winding = 0;
    for (let index = 0; index < vertices.length; index += 1) {
        const first = vertices[index]!;
        const second = vertices[(index + 1) % vertices.length]!;
        const third = vertices[(index + 2) % vertices.length]!;
        const ax = second[0] - first[0], ay = second[1] - first[1], az = second[2] - first[2];
        const bx = third[0] - second[0], by = third[1] - second[1], bz = third[2] - second[2];
        const turn = (ay * bz - az * by) * normalX
            + (az * bx - ax * bz) * normalY + (ax * by - ay * bx) * normalZ;
        if (Math.abs(turn) <= EPSILON)
            continue;
        const sign = Math.sign(turn);
        if (winding !== 0 && sign !== winding)
            throw new RangeError("portal convexity");
        winding = sign;
    }
    if (winding === 0)
        throw new RangeError("portal area");
    return Object.freeze({ x: normalX * winding, y: normalY * winding, z: normalZ * winding, d: d * winding });
}
function cameraCoplanarInside(vertices: readonly Vec3[], camera: Vec3): boolean | undefined {
    const plane = polygonPlane(vertices);
    if (Math.abs(signedDistance(plane, camera)) > 1e-8)
        return undefined;
    for (let index = 0; index < vertices.length; index += 1) {
        const first = vertices[index]!;
        const second = vertices[(index + 1) % vertices.length]!;
        const edgeX = second[0] - first[0], edgeY = second[1] - first[1], edgeZ = second[2] - first[2];
        const pointX = camera[0] - first[0], pointY = camera[1] - first[1], pointZ = camera[2] - first[2];
        const side = (edgeY * pointZ - edgeZ * pointY) * plane.x
            + (edgeZ * pointX - edgeX * pointZ) * plane.y
            + (edgeX * pointY - edgeY * pointX) * plane.z;
        if (side < -EPSILON)
            return false;
    }
    return true;
}
function signedDistance(plane: Plane, vertex: Vec3): number {
    return plane.x * vertex[0] + plane.y * vertex[1] + plane.z * vertex[2] + plane.d;
}
function interpolate(first: Vec3, second: Vec3, amount: number): Vec3 {
    return Object.freeze([
        first[0] + (second[0] - first[0]) * amount,
        first[1] + (second[1] - first[1]) * amount,
        first[2] + (second[2] - first[2]) * amount,
    ] as const);
}
function clipPolygon(vertices: readonly Vec3[], planes: readonly Plane[]): readonly Vec3[] {
    let input = vertices.slice();
    for (const plane of planes) {
        if (input.length === 0)
            break;
        const output: Vec3[] = [];
        let previous = input[input.length - 1]!;
        let previousDistance = signedDistance(plane, previous);
        for (const current of input) {
            const currentDistance = signedDistance(plane, current);
            const previousInside = previousDistance >= -EPSILON;
            const currentInside = currentDistance >= -EPSILON;
            if (previousInside !== currentInside) {
                const denominator = previousDistance - currentDistance;
                const amount = Math.abs(denominator) <= EPSILON ? 0 : previousDistance / denominator;
                output.push(interpolate(previous, current, amount));
            }
            if (currentInside)
                output.push(current);
            previous = current;
            previousDistance = currentDistance;
        }
        input = output;
    }
    return Object.freeze(input);
}
function createPortalEdgePlanes(vertices: readonly Vec3[], camera: Vec3): readonly Plane[] {
    const centroid: [
        number,
        number,
        number
    ] = [0, 0, 0];
    for (const vertex of vertices) {
        centroid[0] += vertex[0];
        centroid[1] += vertex[1];
        centroid[2] += vertex[2];
    }
    centroid[0] /= vertices.length;
    centroid[1] /= vertices.length;
    centroid[2] /= vertices.length;
    const planes: Plane[] = [];
    for (let index = 0; index < vertices.length; index += 1) {
        const first = vertices[index]!;
        const second = vertices[(index + 1) % vertices.length]!;
        const ax = first[0] - camera[0], ay = first[1] - camera[1], az = first[2] - camera[2];
        const bx = second[0] - camera[0], by = second[1] - camera[1], bz = second[2] - camera[2];
        let x = ay * bz - az * by;
        let y = az * bx - ax * bz;
        let z = ax * by - ay * bx;
        const length = Math.hypot(x, y, z);
        if (length <= EPSILON)
            continue;
        x /= length;
        y /= length;
        z /= length;
        let d = -(x * camera[0] + y * camera[1] + z * camera[2]);
        if (x * centroid[0] + y * centroid[1] + z * centroid[2] + d < 0) {
            x = -x;
            y = -y;
            z = -z;
            d = -d;
        }
        planes.push(Object.freeze({ x, y, z, d }));
    }
    return Object.freeze(planes);
}
export function traverseConvexPortalGraph3d(roomCount:
number, portals: readonly ConvexPortal3d[], startRoom: number, camera: Vec3, maximumStates = 4096): Readonly<{
    rooms: readonly number[];
    stateCount: number;
}> {
    if (!Number.isSafeInteger(roomCount) || roomCount < 1 || roomCount > 64)
        throw new RangeError("roomCount");
    if (!Number.isSafeInteger(startRoom) || startRoom < 0 || startRoom >= roomCount)
        throw new RangeError("startRoom");
    if (camera.length !== 3 || !camera.every(Number.isFinite))
        throw new RangeError("camera");
    if (!Number.isSafeInteger(maximumStates) || maximumStates < 1 || maximumStates > 65536)
        throw new RangeError("maximumStates");
    for (const portal of portals)
        validatePortal(portal, roomCount);
    const visible = new Uint8Array(roomCount);
    visible[startRoom] = 1;
    const states: TraversalState[] = [{ room: startRoom, planes: Object.freeze([]), path: 1n << BigInt(startRoom) }];
    let read = 0;
    while (read < states.length) {
        const state = states[read++]!;
        for (const portal of portals) {
            if (!portal.open || portal.from !== state.room)
                continue;
            const targetBit = 1n << BigInt(portal.to);
            if ((state.path & targetBit) !== 0n)
                continue;
            const coplanarInside = cameraCoplanarInside(portal.vertices, camera);
            if (coplanarInside === false)
                continue;
            const clipped = clipPolygon(portal.vertices, state.planes);
            if (clipped.length < 3)
                continue;
            visible[portal.to] = 1;
            const planes = coplanarInside === true
                ? state.planes
                : Object.freeze([...state.planes, ...createPortalEdgePlanes(clipped, camera)]);
            if (states.length >= maximumStates)
                throw new RangeError("portal state capacity");
            states.push(Object.freeze({ room: portal.to, planes, path: state.path | targetBit }));
        }
    }
    const rooms: number[] = [];
    for (let room = 0; room < roomCount; room += 1)
        if (visible[room] !== 0)
            rooms.push(room);
    return Object.freeze({ rooms: Object.freeze(rooms), stateCount: states.length });
}
function rectangleX(x: number, minimumY: number, maximumY: number, minimumZ: number, maximumZ: number): readonly Vec3[] {
    return Object.freeze([
        Object.freeze([x, minimumY, minimumZ] as const),
        Object.freeze([x, maximumY, minimumZ] as const),
        Object.freeze([x, maximumY, maximumZ] as const),
        Object.freeze([x, minimumY, maximumZ] as const),
    ]);
}
function rectangleFrame(forward: Vec3, horizontal: Vec3, vertical:
Vec3, distance: number, minimumHorizontal: number, maximumHorizontal: number, minimumVertical: number, maximumVertical: number): readonly Vec3[] {
    const point = (horizontalAmount: number, verticalAmount: number): Vec3 => Object.freeze([
        forward[0] * distance + horizontal[0] * horizontalAmount + vertical[0] * verticalAmount,
        forward[1] * distance + horizontal[1] * horizontalAmount + vertical[1] * verticalAmount,
        forward[2] * distance + horizontal[2] * horizontalAmount + vertical[2] * verticalAmount,
    ] as const);
    return Object.freeze([
        point(minimumHorizontal, minimumVertical), point(maximumHorizontal, minimumVertical),
        point(maximumHorizontal, maximumVertical), point(minimumHorizontal, maximumVertical),
    ]);
}
function corpusPortals(reverse: boolean): readonly ConvexPortal3d[] {
    const portals: ConvexPortal3d[] = [
        { from: 0, to: 1, vertices: rectangleX(1, -1, 1, -1, 1), open: true },
        { from: 1, to: 2, vertices: rectangleX(2, -0.8, 0.8, -0.8, 0.8), open: true },
        { from: 1, to: 3, vertices: rectangleX(2, 2.5, 3.5, -0.5, 0.5), open: true },
        { from: 1, to: 4, vertices: rectangleX(2, -0.5, 0.5, 2.5, 3.5), open: true },
        { from: 2, to: 5, vertices: rectangleX(3, -0.5, 0.5, -0.5, 0.5), open: true },
        { from: 5, to: 1, vertices: rectangleX(2, -0.8, 0.8, -0.8, 0.8), open: true },
    ];
    if (reverse)
        portals.reverse();
    return Object.freeze(portals.map((portal) => Object.freeze(portal)));
}
export function measurePortalFrustum3dCorpus(): PortalFrustum3dResult {
    const camera: Vec3 = Object.freeze([0, 0, 0]);
    const forward = traverseConvexPortalGraph3d(6, corpusPortals(false), 0, camera);
    const reordered = traverseConvexPortalGraph3d(6, corpusPortals(true), 0, camera);
    const expected = "0,1,2,5";
    return Object.freeze({
        roomCount: 6,
        oracleExact: forward.rooms.join(",") === expected,
        reorderedExact: forward.rooms.join(",") === reordered.rooms.join(","),
        verticalOcclusionExact: !forward.rooms.includes(3),
        horizontalOcclusionExact: !forward.rooms.includes(4),
        cycleBounded: forward.stateCount <= 6,
        stateCount: forward.stateCount,
    });
}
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
function mixHash(hash: number, value: number): number {
    return Math.imul(hash ^ value, 0x01000193) >>> 0;
}
export function measureRandomPortalFrustum3d(cases = 5000, seed = 0x3d28c0de): RandomPortalFrustum3dResult {
    if (!Number.isSafeInteger(cases) || cases < 1 || cases > 100000)
        throw new RangeError("cases");
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295)
        throw new RangeError("seed");
    const random = { value: seed >>> 0 };
    let falseCullCount = 0;
    let falseSubmitCount = 0;
    let reorderedMismatchCount = 0;
    let maximumStateCount = 0;
    let outcomeHash = 0x811c9dc5;
    for (let caseIndex = 0; caseIndex < cases; caseIndex += 1) {
        const portalCount = 2 + Math.floor(nextRandom(random) * 7);
        const portals: ConvexPortal3d[] = [];
        let oracleMinimumY = Number.NEGATIVE_INFINITY;
        let oracleMaximumY = Number.POSITIVE_INFINITY;
        let oracleMinimumZ = Number.NEGATIVE_INFINITY;
        let oracleMaximumZ = Number.POSITIVE_INFINITY;
        let oracleVisible = true;
        let oracleMask = 1;
        for (let portalIndex = 0; portalIndex < portalCount; portalIndex += 1) {
            const x = portalIndex + 1;
            const centerY = (nextRandom(random) * 2 - 1) * (0.35 + portalIndex * 0.12);
            const centerZ = (nextRandom(random) * 2 - 1) * (0.35 + portalIndex * 0.12);
            const halfY = 0.08 + nextRandom(random) * 0.92;
            const halfZ = 0.08 + nextRandom(random) * 0.92;
            const minimumY = centerY - halfY;
            const maximumY = centerY + halfY;
            const minimumZ = centerZ - halfZ;
            const maximumZ = centerZ + halfZ;
            portals.push(Object.freeze({
                from: portalIndex,
                to: portalIndex + 1,
                vertices: rectangleX(x, minimumY, maximumY, minimumZ, maximumZ),
                open: true,
            }));
            if (oracleVisible) {
                oracleMinimumY = Math.max(oracleMinimumY, minimumY / x);
                oracleMaximumY = Math.min(oracleMaximumY, maximumY / x);
                oracleMinimumZ = Math.max(oracleMinimumZ, minimumZ / x);
                oracleMaximumZ = Math.min(oracleMaximumZ, maximumZ / x);
                oracleVisible = oracleMinimumY <= oracleMaximumY + EPSILON
                    && oracleMinimumZ <= oracleMaximumZ + EPSILON;
                if (oracleVisible)
                    oracleMask |= 1 << (portalIndex + 1);
            }
        }
        const result = traverseConvexPortalGraph3d(portalCount + 1, portals, 0, [0, 0, 0]);
        const reversed = traverseConvexPortalGraph3d(portalCount + 1, [...portals].reverse(), 0, [0, 0, 0]);
        let actualMask = 0;
        for (const room of result.rooms)
            actualMask |= 1 << room;
        if ((oracleMask & ~actualMask) !== 0)
            falseCullCount += 1;
        if ((actualMask & ~oracleMask) !== 0)
            falseSubmitCount += 1;
        if (result.rooms.join(",") !== reversed.rooms.join(","))
            reorderedMismatchCount += 1;
        maximumStateCount = Math.max(maximumStateCount, result.stateCount);
        outcomeHash = mixHash(outcomeHash, actualMask);
        outcomeHash = mixHash(outcomeHash, result.stateCount);
    }
    return Object.freeze({
        cases,
        falseCullCount,
        falseSubmitCount,
        reorderedMismatchCount,
        maximumStateCount,
        outcomeHash,
    });
}
export function measureRotatedPortalFrustum3d(cases = 3000, seed = 0x28f3a91d): RandomPortalFrustum3dResult {
    if (!Number.isSafeInteger(cases) || cases < 1 || cases > 100000)
        throw new RangeError("cases");
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 4294967295)
        throw new RangeError("seed");
    const random = { value: seed >>> 0 };
    let falseCullCount = 0, falseSubmitCount = 0, reorderedMismatchCount = 0, maximumStateCount = 0;
    let outcomeHash = 0x811c9dc5;
    for (let caseIndex = 0; caseIndex < cases; caseIndex += 1) {
        const yaw = (nextRandom(random) * 2 - 1) * Math.PI;
        const pitch = (nextRandom(random) * 2 - 1) * 1.2;
        const cosinePitch = Math.cos(pitch);
        const forward: Vec3 = Object.freeze([
            cosinePitch * Math.cos(yaw), Math.sin(pitch), cosinePitch * Math.sin(yaw),
        ]);
        const horizontalLength = Math.hypot(forward[2], forward[0]);
        const horizontal: Vec3 = Object.freeze([
            -forward[2] / horizontalLength, 0, forward[0] / horizontalLength,
        ]);
        const vertical: Vec3 = Object.freeze([
            forward[1] * horizontal[2],
            forward[2] * horizontal[0] - forward[0] * horizontal[2],
            -forward[1] * horizontal[0],
        ]);
        const portalCount = 2 + Math.floor(nextRandom(random) * 7);
        const portals: ConvexPortal3d[] = [];
        let minimumHorizontalSlope = Number.NEGATIVE_INFINITY;
        let maximumHorizontalSlope = Number.POSITIVE_INFINITY;
        let minimumVerticalSlope = Number.NEGATIVE_INFINITY;
        let maximumVerticalSlope = Number.POSITIVE_INFINITY;
        let oracleVisible = true;
        let oracleMask = 1;
        for (let portalIndex = 0; portalIndex < portalCount; portalIndex += 1) {
            const distance = portalIndex + 1;
            const centerHorizontal = (nextRandom(random) * 2 - 1) * (0.3 + portalIndex * 0.1);
            const centerVertical = (nextRandom(random) * 2 - 1) * (0.3 + portalIndex * 0.1);
            const halfHorizontal = 0.1 + nextRandom(random) * 0.9;
            const halfVertical = 0.1 + nextRandom(random) * 0.9;
            const lowHorizontal = centerHorizontal - halfHorizontal;
            const highHorizontal = centerHorizontal + halfHorizontal;
            const lowVertical = centerVertical - halfVertical;
            const highVertical = centerVertical + halfVertical;
            portals.push(Object.freeze({
                from: portalIndex, to: portalIndex + 1, open: true,
                vertices: rectangleFrame(forward, horizontal, vertical, distance, lowHorizontal, highHorizontal, lowVertical, highVertical),
            }));
            if (oracleVisible) {
                minimumHorizontalSlope = Math.max(minimumHorizontalSlope, lowHorizontal / distance);
                maximumHorizontalSlope = Math.min(maximumHorizontalSlope, highHorizontal / distance);
                minimumVerticalSlope = Math.max(minimumVerticalSlope, lowVertical / distance);
                maximumVerticalSlope = Math.min(maximumVerticalSlope, highVertical / distance);
                oracleVisible = minimumHorizontalSlope <= maximumHorizontalSlope + EPSILON
                    && minimumVerticalSlope <= maximumVerticalSlope + EPSILON;
                if (oracleVisible)
                    oracleMask |= 1 << (portalIndex + 1);
            }
        }
        const result = traverseConvexPortalGraph3d(portalCount + 1, portals, 0, [0, 0, 0]);
        const reversed = traverseConvexPortalGraph3d(portalCount + 1, [...portals].reverse(), 0, [0, 0, 0]);
        let actualMask = 0;
        for (const room of result.rooms)
            actualMask |= 1 << room;
        if ((oracleMask & ~actualMask) !== 0)
            falseCullCount += 1;
        if ((actualMask & ~oracleMask) !== 0)
            falseSubmitCount += 1;
        if (result.rooms.join(",") !== reversed.rooms.join(","))
            reorderedMismatchCount += 1;
        maximumStateCount = Math.max(maximumStateCount, result.stateCount);
        outcomeHash = mixHash(mixHash(outcomeHash, actualMask), result.stateCount);
    }
    return Object.freeze({ cases, falseCullCount, falseSubmitCount, reorderedMismatchCount, maximumStateCount, outcomeHash });
}
