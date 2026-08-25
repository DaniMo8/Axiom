export type PortalVertex3 = readonly [
    number,
    number,
    number
];
export interface PortalVisibilitySource {
    readonly from: number;
    readonly to: number;
    readonly open: boolean;
    readonly vertices: readonly PortalVertex3[];
}
export interface PortalVisibilityGraph {
    readonly roomCount: number;
    readonly portalCount: number;
    readonly offsets: Uint32Array;
    readonly targets: Uint16Array;
    readonly open: Uint8Array;
    readonly vertexOffsets: Uint32Array;
    readonly vertices: Float64Array;
    readonly portalPlanes: Float64Array;
}
export interface PortalVisibilityWorkspace {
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
    readonly counters: Uint32Array;
}
export interface PortalEntityRoomAssignment {
    readonly entityId: string;
    readonly room: number;
}
const AREA_EPSILON = 1e-10;
const PLANAR_EPSILON = 1e-8;
const WORLD_LIMIT = 1e9;
const graphOwners = new WeakSet<PortalVisibilityGraph>();
const workspaceOwners = new WeakSet<PortalVisibilityWorkspace>();
const ENTITY_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function calculatePortalPlane(vertices: readonly PortalVertex3[]): readonly [
    number,
    number,
    number,
    number
] {
    const origin = vertices[0]!;
    let x = 0, y = 0, z = 0, length = 0;
    for (let index = 1; index + 1 < vertices.length && length <= AREA_EPSILON; index += 1) {
        const first = vertices[index]!;
        const second = vertices[index + 1]!;
        const ax = first[0] - origin[0], ay = first[1] - origin[1], az = first[2] - origin[2];
        const bx = second[0] - origin[0], by = second[1] - origin[1], bz = second[2] - origin[2];
        x = ay * bz - az * by;
        y = az * bx - ax * bz;
        z = ax * by - ay * bx;
        length = Math.hypot(x, y, z);
    }
    if (length <= AREA_EPSILON)
        throw new RangeError("portal area is invalid");
    x /= length;
    y /= length;
    z /= length;
    let d = -(x * origin[0] + y * origin[1] + z * origin[2]);
    for (const vertex of vertices) {
        const distance = x * vertex[0] + y * vertex[1] + z * vertex[2] + d;
        if (Math.abs(distance) > PLANAR_EPSILON)
            throw new RangeError("portal planarity is invalid");
    }
    let winding = 0;
    for (let index = 0; index < vertices.length; index += 1) {
        const first = vertices[index]!;
        const second = vertices[(index + 1) % vertices.length]!;
        const third = vertices[(index + 2) % vertices.length]!;
        const ax = second[0] - first[0], ay = second[1] - first[1], az = second[2] - first[2];
        const bx = third[0] - second[0], by = third[1] - second[1], bz = third[2] - second[2];
        const turn = (ay * bz - az * by) * x
            + (az * bx - ax * bz) * y + (ax * by - ay * bx) * z;
        if (Math.abs(turn) <= AREA_EPSILON)
            continue;
        const sign = Math.sign(turn);
        if (winding !== 0 && sign !== winding)
            throw new RangeError("portal convexity is invalid");
        winding = sign;
    }
    if (winding === 0)
        throw new RangeError("portal area is invalid");
    if (winding < 0) {
        x = -x;
        y = -y;
        z = -z;
        d = -d;
    }
    return Object.freeze([x, y, z, d]);
}
/** AX-CUL-006 */
export function createPortalVisibilityGraph(roomCount: number, portals: readonly PortalVisibilitySource[]): PortalVisibilityGraph {
    if (!Number.isSafeInteger(roomCount) || roomCount < 1 || roomCount > 1024) {
        throw new RangeError("portal room count is invalid");
    }
    if (!Array.isArray(portals) || portals.length > 65535) {
        throw new RangeError("portal source count is invalid");
    }
    const ordered = portals.map((portal, order) => ({ portal, order }));
    let vertexCount = 0;
    for (const { portal } of ordered) {
        if (typeof portal !== "object" || portal === null
            || !Number.isSafeInteger(portal.from) || portal.from < 0 || portal.from >= roomCount) {
            throw new RangeError("portal source room is invalid");
        }
        if (!Number.isSafeInteger(portal.to) || portal.to < 0 || portal.to >= roomCount) {
            throw new RangeError("portal target room is invalid");
        }
        if (typeof portal.open !== "boolean" || !Array.isArray(portal.vertices)
            || portal.vertices.length < 3 || portal.vertices.length > 16) {
            throw new RangeError("portal polygon is invalid");
        }
        for (const vertex of portal.vertices) {
            if (!Array.isArray(vertex) || vertex.length !== 3)
                throw new RangeError("portal vertex is invalid");
            for (const coordinate of vertex) {
                if (!Number.isFinite(coordinate) || Math.abs(coordinate) > WORLD_LIMIT) {
                    throw new RangeError("portal coordinate is invalid");
                }
            }
        }
        calculatePortalPlane(portal.vertices);
        vertexCount += portal.vertices.length;
    }
    ordered.sort((left, right) => left.portal.from - right.portal.from || left.order - right.order);
    const offsets = new Uint32Array(roomCount + 1);
    for (const { portal } of ordered)
        offsets[portal.from + 1] = offsets[portal.from + 1]! + 1;
    for (let room = 0; room < roomCount; room += 1) {
        offsets[room + 1] = offsets[room + 1]! + offsets[room]!;
    }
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
        portalPlanes.set(calculatePortalPlane(portal.vertices), portalIndex * 4);
        for (const vertex of portal.vertices) {
            const offset = vertexWrite * 3;
            vertices[offset] = vertex[0];
            vertices[offset + 1] = vertex[1];
            vertices[offset + 2] = vertex[2];
            vertexWrite += 1;
        }
    }
    vertexOffsets[ordered.length] = vertexWrite;
    const graph = Object.freeze({
        roomCount,
        portalCount: ordered.length,
        offsets,
        targets,
        open,
        vertexOffsets,
        vertices,
        portalPlanes,
    });
    graphOwners.add(graph);
    return graph;
}
/** AX-CUL-007 */
export function createPortalVisibilityWorkspace(roomCapacity:
number, stateCapacity: number, planeCapacityPerState: number, vertexCapacity = 32): PortalVisibilityWorkspace {
    if (!Number.isSafeInteger(roomCapacity) || roomCapacity < 1 || roomCapacity > 1024) {
        throw new RangeError("portal room capacity is invalid");
    }
    if (!Number.isSafeInteger(stateCapacity) || stateCapacity < 1 || stateCapacity > 65536) {
        throw new RangeError("portal state capacity is invalid");
    }
    if (!Number.isSafeInteger(planeCapacityPerState)
        || planeCapacityPerState < 1 || planeCapacityPerState > 256) {
        throw new RangeError("portal plane capacity is invalid");
    }
    if (!Number.isSafeInteger(vertexCapacity) || vertexCapacity < 3 || vertexCapacity > 256) {
        throw new RangeError("portal vertex capacity is invalid");
    }
    const pathWordsPerState = Math.ceil(roomCapacity / 32);
    const workspace = Object.freeze({
        roomCapacity,
        stateCapacity,
        planeCapacityPerState,
        vertexCapacity,
        pathWordsPerState,
        stateRooms: new Uint16Array(stateCapacity),
        statePaths: new Uint32Array(stateCapacity * pathWordsPerState),
        planeCounts: new Uint16Array(stateCapacity),
        planes: new Float64Array(stateCapacity * planeCapacityPerState * 4),
        visible: new Uint8Array(roomCapacity),
        scratchA: new Float64Array(vertexCapacity * 3),
        scratchB: new Float64Array(vertexCapacity * 3),
        counters: new Uint32Array(2),
    });
    workspaceOwners.add(workspace);
    return workspace;
}
function requirePortalGraph(value: PortalVisibilityGraph): void {
    if (!graphOwners.has(value) || !Object.isFrozen(value)
        || !(value.offsets instanceof Uint32Array) || value.offsets.length !== value.roomCount + 1
        || !(value.targets instanceof Uint16Array) || value.targets.length !== value.portalCount
        || !(value.open instanceof Uint8Array) || value.open.length !== value.portalCount
        || !(value.vertexOffsets instanceof Uint32Array) || value.vertexOffsets.length !== value.portalCount + 1
        || !(value.vertices instanceof Float64Array) || !(value.portalPlanes instanceof Float64Array)
        || value.portalPlanes.length !== value.portalCount * 4) {
        throw new RangeError("portal graph owner is invalid");
    }
}
function requirePortalWorkspace(value: PortalVisibilityWorkspace): void {
    if (!workspaceOwners.has(value) || !Object.isFrozen(value)
        || !(value.stateRooms instanceof Uint16Array) || value.stateRooms.length !== value.stateCapacity
        || !(value.statePaths instanceof Uint32Array)
        || value.statePaths.length !== value.stateCapacity * value.pathWordsPerState
        || !(value.planeCounts instanceof Uint16Array) || value.planeCounts.length !== value.stateCapacity
        || !(value.planes instanceof Float64Array)
        || value.planes.length !== value.stateCapacity * value.planeCapacityPerState * 4
        || !(value.visible instanceof Uint8Array) || value.visible.length !== value.roomCapacity
        || !(value.scratchA instanceof Float64Array) || value.scratchA.length !== value.vertexCapacity * 3
        || !(value.scratchB instanceof Float64Array) || value.scratchB.length !== value.vertexCapacity * 3
        || !(value.counters instanceof Uint32Array) || value.counters.length !== 2) {
        throw new RangeError("portal workspace owner is invalid");
    }
}
function aliasesPortalStorage(graph: PortalVisibilityGraph, workspace: PortalVisibilityWorkspace, camera: Float64Array, output: Uint16Array): boolean {
    const buffer = output.buffer;
    if (buffer === camera.buffer || buffer === graph.offsets.buffer || buffer === graph.targets.buffer
        || buffer === graph.open.buffer || buffer === graph.vertexOffsets.buffer
        || buffer === graph.vertices.buffer || buffer === graph.portalPlanes.buffer
        || buffer === workspace.stateRooms.buffer || buffer === workspace.statePaths.buffer
        || buffer === workspace.planeCounts.buffer || buffer === workspace.planes.buffer
        || buffer === workspace.visible.buffer || buffer === workspace.scratchA.buffer
        || buffer === workspace.scratchB.buffer || buffer === workspace.counters.buffer)
        return true;
    const cameraBuffer = camera.buffer;
    return cameraBuffer === graph.offsets.buffer || cameraBuffer === graph.targets.buffer
        || cameraBuffer === graph.open.buffer || cameraBuffer === graph.vertexOffsets.buffer
        || cameraBuffer === graph.vertices.buffer || cameraBuffer === graph.portalPlanes.buffer
        || cameraBuffer === workspace.stateRooms.buffer || cameraBuffer === workspace.statePaths.buffer
        || cameraBuffer === workspace.planeCounts.buffer || cameraBuffer === workspace.planes.buffer
        || cameraBuffer === workspace.visible.buffer || cameraBuffer === workspace.scratchA.buffer
        || cameraBuffer === workspace.scratchB.buffer || cameraBuffer === workspace.counters.buffer;
}
function cameraInsideCoplanarPortal(graph: PortalVisibilityGraph, portal: number, cameraX: number, cameraY: number, cameraZ: number): boolean | undefined {
    const planeOffset = portal * 4;
    const normalX = graph.portalPlanes[planeOffset]!;
    const normalY = graph.portalPlanes[planeOffset + 1]!;
    const normalZ = graph.portalPlanes[planeOffset + 2]!;
    const planeDistance = normalX * cameraX + normalY * cameraY
        + normalZ * cameraZ + graph.portalPlanes[planeOffset + 3]!;
    if (Math.abs(planeDistance) > PLANAR_EPSILON)
        return undefined;
    const begin = graph.vertexOffsets[portal]!;
    const end = graph.vertexOffsets[portal + 1]!;
    for (let vertex = begin; vertex < end; vertex += 1) {
        const next = vertex + 1 < end ? vertex + 1 : begin;
        const first = vertex * 3;
        const second = next * 3;
        const edgeX = graph.vertices[second]! - graph.vertices[first]!;
        const edgeY = graph.vertices[second + 1]! - graph.vertices[first + 1]!;
        const edgeZ = graph.vertices[second + 2]! - graph.vertices[first + 2]!;
        const pointX = cameraX - graph.vertices[first]!;
        const pointY = cameraY - graph.vertices[first + 1]!;
        const pointZ = cameraZ - graph.vertices[first + 2]!;
        const side = (edgeY * pointZ - edgeZ * pointY) * normalX
            + (edgeZ * pointX - edgeX * pointZ) * normalY
            + (edgeX * pointY - edgeY * pointX) * normalZ;
        if (side < -AREA_EPSILON)
            return false;
    }
    return true;
}
/** AX-CUL-008 */
export function buildPortalRoomVisibility(graph:
PortalVisibilityGraph, startRoom: number, camera: Float64Array, workspace: PortalVisibilityWorkspace, output: Uint16Array): number {
    requirePortalGraph(graph);
    requirePortalWorkspace(workspace);
    if (!Number.isSafeInteger(startRoom) || startRoom < 0 || startRoom >= graph.roomCount) {
        throw new RangeError("portal start room is invalid");
    }
    if (!(camera instanceof Float64Array) || camera.length < 3
        || !Number.isFinite(camera[0]) || Math.abs(camera[0]!) > WORLD_LIMIT
        || !Number.isFinite(camera[1]) || Math.abs(camera[1]!) > WORLD_LIMIT
        || !Number.isFinite(camera[2]) || Math.abs(camera[2]!) > WORLD_LIMIT) {
        throw new RangeError("portal camera is invalid");
    }
    if (!(output instanceof Uint16Array) || output.length < graph.roomCount
        || graph.roomCount > workspace.roomCapacity || aliasesPortalStorage(graph, workspace, camera, output)) {
        throw new RangeError("portal traversal storage is invalid");
    }
    workspace.counters[0] = 0;
    workspace.counters[1] = 0;
    workspace.visible.fill(0, 0, graph.roomCount);
    workspace.visible[startRoom] = 1;
    workspace.statePaths.fill(0, 0, workspace.pathWordsPerState);
    workspace.stateRooms[0] = startRoom;
    workspace.statePaths[startRoom >>> 5] = 1 << (startRoom & 31);
    workspace.planeCounts[0] = 0;
    let stateCount = 1;
    const cameraX = camera[0]!;
    const cameraY = camera[1]!;
    const cameraZ = camera[2]!;
    for (let state = 0; state < stateCount; state += 1) {
        const room = workspace.stateRooms[state]!;
        const sourcePathBase = state * workspace.pathWordsPerState;
        const sourcePlaneCount = workspace.planeCounts[state]!;
        const sourcePlaneBase = state * workspace.planeCapacityPerState * 4;
        for (let portal = graph.offsets[room]!; portal < graph.offsets[room + 1]!; portal += 1) {
            if (graph.open[portal] === 0)
                continue;
            const target = graph.targets[portal]!;
            const targetWord = target >>> 5;
            const targetBit = 1 << (target & 31);
            if ((workspace.statePaths[sourcePathBase + targetWord]! & targetBit) !== 0)
                continue;
            const coplanar = cameraInsideCoplanarPortal(graph, portal, cameraX, cameraY, cameraZ);
            if (coplanar === false)
                continue;
            const vertexBegin = graph.vertexOffsets[portal]!;
            const vertexEnd = graph.vertexOffsets[portal + 1]!;
            let input = workspace.scratchA;
            let scratch = workspace.scratchB;
            let vertexCount = vertexEnd - vertexBegin;
            if (vertexCount > workspace.vertexCapacity)
                throw new RangeError("portal vertex capacity exceeded");
            for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                const source = (vertexBegin + vertex) * 3;
                const destination = vertex * 3;
                input[destination] = graph.vertices[source]!;
                input[destination + 1] = graph.vertices[source + 1]!;
                input[destination + 2] = graph.vertices[source + 2]!;
            }
            for (let plane = 0; plane < sourcePlaneCount && vertexCount >= 3; plane += 1) {
                const planeOffset = sourcePlaneBase + plane * 4;
                const normalX = workspace.planes[planeOffset]!;
                const normalY = workspace.planes[planeOffset + 1]!;
                const normalZ = workspace.planes[planeOffset + 2]!;
                const planeD = workspace.planes[planeOffset + 3]!;
                let clippedCount = 0;
                let previous = (vertexCount - 1) * 3;
                let previousDistance = normalX * input[previous]! + normalY * input[previous + 1]!
                    + normalZ * input[previous + 2]! + planeD;
                for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                    const current = vertex * 3;
                    const currentDistance = normalX * input[current]! + normalY * input[current + 1]!
                        + normalZ * input[current + 2]! + planeD;
                    const previousInside = previousDistance >= -AREA_EPSILON;
                    const currentInside = currentDistance >= -AREA_EPSILON;
                    if (previousInside !== currentInside) {
                        if (clippedCount >= workspace.vertexCapacity) {
                            throw new RangeError("portal vertex capacity exceeded");
                        }
                        const amount = previousDistance / (previousDistance - currentDistance);
                        const write = clippedCount++ * 3;
                        scratch[write] = input[previous]! + (input[current]! - input[previous]!) * amount;
                        scratch[write + 1] = input[previous + 1]!
                            + (input[current + 1]! - input[previous + 1]!) * amount;
                        scratch[write + 2] = input[previous + 2]!
                            + (input[current + 2]! - input[previous + 2]!) * amount;
                    }
                    if (currentInside) {
                        if (clippedCount >= workspace.vertexCapacity) {
                            throw new RangeError("portal vertex capacity exceeded");
                        }
                        const write = clippedCount++ * 3;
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
                vertexCount = clippedCount;
            }
            if (vertexCount < 3)
                continue;
            if (stateCount >= workspace.stateCapacity)
                throw new RangeError("portal state capacity exceeded");
            const targetPlaneCount = sourcePlaneCount + (coplanar === true ? 0 : vertexCount);
            if (targetPlaneCount > workspace.planeCapacityPerState) {
                throw new RangeError("portal plane capacity exceeded");
            }
            const targetPlaneBase = stateCount * workspace.planeCapacityPerState * 4;
            for (let value = 0; value < sourcePlaneCount * 4; value += 1) {
                workspace.planes[targetPlaneBase + value] = workspace.planes[sourcePlaneBase + value]!;
            }
            if (coplanar !== true) {
                let centerX = 0, centerY = 0, centerZ = 0;
                for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                    const offset = vertex * 3;
                    centerX += input[offset]!;
                    centerY += input[offset + 1]!;
                    centerZ += input[offset + 2]!;
                }
                centerX /= vertexCount;
                centerY /= vertexCount;
                centerZ /= vertexCount;
                for (let vertex = 0; vertex < vertexCount; vertex += 1) {
                    const first = vertex * 3;
                    const second = ((vertex + 1) % vertexCount) * 3;
                    const ax = input[first]! - cameraX;
                    const ay = input[first + 1]! - cameraY;
                    const az = input[first + 2]! - cameraZ;
                    const bx = input[second]! - cameraX;
                    const by = input[second + 1]! - cameraY;
                    const bz = input[second + 2]! - cameraZ;
                    let normalX = ay * bz - az * by;
                    let normalY = az * bx - ax * bz;
                    let normalZ = ax * by - ay * bx;
                    const length = Math.hypot(normalX, normalY, normalZ);
                    if (length <= AREA_EPSILON) {
                        normalX = 0;
                        normalY = 0;
                        normalZ = 0;
                    }
                    else {
                        normalX /= length;
                        normalY /= length;
                        normalZ /= length;
                    }
                    let planeD = -(normalX * cameraX + normalY * cameraY + normalZ * cameraZ);
                    if (normalX * centerX + normalY * centerY + normalZ * centerZ + planeD < 0) {
                        normalX = -normalX;
                        normalY = -normalY;
                        normalZ = -normalZ;
                        planeD = -planeD;
                    }
                    const planeOffset = targetPlaneBase + (sourcePlaneCount + vertex) * 4;
                    workspace.planes[planeOffset] = normalX;
                    workspace.planes[planeOffset + 1] = normalY;
                    workspace.planes[planeOffset + 2] = normalZ;
                    workspace.planes[planeOffset + 3] = planeD;
                }
            }
            const targetPathBase = stateCount * workspace.pathWordsPerState;
            for (let word = 0; word < workspace.pathWordsPerState; word += 1) {
                workspace.statePaths[targetPathBase + word] = workspace.statePaths[sourcePathBase + word]!;
            }
            workspace.statePaths[targetPathBase + targetWord]
                = workspace.statePaths[targetPathBase + targetWord]! | targetBit;
            workspace.stateRooms[stateCount] = target;
            workspace.planeCounts[stateCount] = targetPlaneCount;
            workspace.visible[target] = 1;
            stateCount += 1;
        }
    }
    let outputCount = 0;
    for (let room = 0; room < graph.roomCount; room += 1) {
        if (workspace.visible[room] !== 0)
            workspace.stateRooms[outputCount++] = room;
    }
    for (let index = 0; index < outputCount; index += 1)
        output[index] = workspace.stateRooms[index]!;
    workspace.counters[0] = stateCount;
    workspace.counters[1] = outputCount;
    return outputCount;
}
/** AX-CUL-009 */
export function filterPortalVisibilityCandidates(candidates:
Float64Array, candidateCount: number, instanceRooms: Uint16Array, roomVisibility: Uint8Array): number {
    if (!(candidates instanceof Float64Array) || candidates.length < 1 || candidates.length > 1048575
        || !Number.isSafeInteger(candidateCount) || candidateCount < 0 || candidateCount > candidates.length
        || !(instanceRooms instanceof Uint16Array) || instanceRooms.length < 1 || instanceRooms.length > 1048575
        || !(roomVisibility instanceof Uint8Array) || roomVisibility.length < 1 || roomVisibility.length > 1024
        || candidates.buffer === instanceRooms.buffer || candidates.buffer === roomVisibility.buffer
        || instanceRooms.buffer === roomVisibility.buffer) {
        throw new RangeError("portal candidate storage is invalid");
    }
    for (let room = 0; room < roomVisibility.length; room += 1) {
        if (roomVisibility[room] !== 0 && roomVisibility[room] !== 1) {
            throw new RangeError("portal room visibility is invalid");
        }
    }
    for (let instance = 0; instance < instanceRooms.length; instance += 1) {
        if (instanceRooms[instance]! >= roomVisibility.length) {
            throw new RangeError("portal instance room is invalid");
        }
    }
    for (let candidate = 0; candidate < candidateCount; candidate += 1) {
        const entity = candidates[candidate]!;
        if (!Number.isSafeInteger(entity) || entity < 1 || entity > instanceRooms.length) {
            throw new RangeError("portal candidate is invalid");
        }
    }
    let retained = 0;
    for (let candidate = 0; candidate < candidateCount; candidate += 1) {
        const entity = candidates[candidate]!;
        if (roomVisibility[instanceRooms[entity - 1]!] !== 0)
            candidates[retained++] = entity;
    }
    return retained;
}
/** AX-CUL-010 */
export function createPortalInstanceRooms(instanceEntityIds:
readonly string[], assignments: readonly PortalEntityRoomAssignment[], roomCount: number): Uint16Array {
    if (!Array.isArray(instanceEntityIds) || !Object.isFrozen(instanceEntityIds)
        || instanceEntityIds.length < 1 || instanceEntityIds.length > 1048575
        || !Array.isArray(assignments) || !Object.isFrozen(assignments)
        || assignments.length < 1 || assignments.length > 1048575
        || !Number.isSafeInteger(roomCount) || roomCount < 1 || roomCount > 1024) {
        throw new RangeError("portal room binding inputs are invalid");
    }
    const required = new Set<string>();
    for (const entityId of instanceEntityIds) {
        if (typeof entityId !== "string" || !ENTITY_UUID.test(entityId)) {
            throw new RangeError("portal instance identity is invalid");
        }
        required.add(entityId);
    }
    if (assignments.length !== required.size)
        throw new RangeError("portal room assignments are incomplete");
    const rooms = new Map<string, number>();
    for (const assignment of assignments) {
        if (typeof assignment !== "object" || assignment === null || !Object.isFrozen(assignment)
            || JSON.stringify(Object.keys(assignment)) !== '["entityId","room"]'
            || typeof assignment.entityId !== "string" || !ENTITY_UUID.test(assignment.entityId)
            || !required.has(assignment.entityId) || rooms.has(assignment.entityId)
            || !Number.isSafeInteger(assignment.room) || assignment.room < 0 || assignment.room >= roomCount) {
            throw new RangeError("portal entity room assignment is invalid");
        }
        rooms.set(assignment.entityId, assignment.room);
    }
    const output = new Uint16Array(instanceEntityIds.length);
    for (let instance = 0; instance < instanceEntityIds.length; instance += 1) {
        output[instance] = rooms.get(instanceEntityIds[instance]!)!;
    }
    return output;
}
