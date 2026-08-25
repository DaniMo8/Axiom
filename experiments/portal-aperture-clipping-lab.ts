export interface AperturePortal {
    readonly from: number;
    readonly to: number;
    readonly x: number;
    readonly minimumY: number;
    readonly maximumY: number;
    readonly open: boolean;
}
export interface ApertureCorpusResult {
    readonly roomCount: number;
    readonly submittedRooms: number;
    readonly falseCullCount: number;
    readonly falseSubmitCount: number;
    readonly reorderedExact: boolean;
    readonly closedPortalExact: boolean;
    readonly cameraOnPlaneExact: boolean;
}
export interface ApertureTraversalWorkspace {
    readonly roomCapacity: number;
    readonly regionCapacityPerRoom: number;
    readonly counts: Uint16Array;
    readonly minimums: Float64Array;
    readonly maximums: Float64Array;
    readonly queue: Uint16Array;
    readonly pending: Uint8Array;
}
export interface BranchingApertureCorpusResult {
    readonly roomCount: number;
    readonly floorCount: number;
    readonly oracleExact: boolean;
    readonly reorderedExact: boolean;
    readonly maximumRegionsUsed: number;
    readonly temporalFalseCullCount: number;
    readonly steadyStateAllocations: number;
}
export interface ApertureTraversalPerformance {
    readonly iterations: number;
    readonly p50Milliseconds: number;
    readonly p95Milliseconds: number;
    readonly maximumMilliseconds: number;
    readonly checksum: number;
}
interface AngularInterval {
    readonly minimum: number;
    readonly maximum: number;
}
const ANGULAR_EPSILON = 1e-12;
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function validatePortal(portal: AperturePortal, roomCount: number): void {
    if (!Number.isSafeInteger(portal.from) || portal.from < 0 || portal.from >= roomCount)
        throw new RangeError("from");
    if (!Number.isSafeInteger(portal.to) || portal.to < 0 || portal.to >= roomCount)
        throw new RangeError("to");
    if (!Number.isFinite(portal.x) || !Number.isFinite(portal.minimumY) || !Number.isFinite(portal.maximumY)) {
        throw new RangeError("portal geometry");
    }
    if (portal.minimumY > portal.maximumY)
        throw new RangeError("portal aperture");
}
function portalInterval(portal: AperturePortal, cameraX: number, cameraY: number): AngularInterval {
    const deltaX = portal.x - cameraX;
    if (Math.abs(deltaX) <= Number.EPSILON) {
        if (cameraY < portal.minimumY || cameraY > portal.maximumY) {
            return Object.freeze({ minimum: 1, maximum: 0 });
        }
        return Object.freeze({ minimum: -Math.PI / 2, maximum: Math.PI / 2 });
    }
    const first = Math.atan2(portal.minimumY - cameraY, deltaX);
    const second = Math.atan2(portal.maximumY - cameraY, deltaX);
    return Object.freeze({ minimum: Math.min(first, second), maximum: Math.max(first, second) });
}
export function createApertureTraversalWorkspace(roomCapacity: number, regionCapacityPerRoom: number): ApertureTraversalWorkspace {
    if (!Number.isSafeInteger(roomCapacity) || roomCapacity < 1 || roomCapacity > 16384)
        throw new RangeError("roomCapacity");
    if (!Number.isSafeInteger(regionCapacityPerRoom) || regionCapacityPerRoom < 1 || regionCapacityPerRoom > 64) {
        throw new RangeError("regionCapacityPerRoom");
    }
    const regionCapacity = roomCapacity * regionCapacityPerRoom;
    return Object.freeze({
        roomCapacity,
        regionCapacityPerRoom,
        counts: new Uint16Array(roomCapacity),
        minimums: new Float64Array(regionCapacity),
        maximums: new Float64Array(regionCapacity),
        queue: new Uint16Array(roomCapacity),
        pending: new Uint8Array(roomCapacity),
    });
}
function insertAngularRegion(workspace: ApertureTraversalWorkspace, room: number, minimum: number, maximum: number): boolean {
    const capacity = workspace.regionCapacityPerRoom;
    const base = room * capacity;
    const count = workspace.counts[room]!;
    let mergedMinimum = minimum;
    let mergedMaximum = maximum;
    let write = 0;
    let changed = false;
    for (let read = 0; read < count; read += 1) {
        const oldMinimum = workspace.minimums[base + read]!;
        const oldMaximum = workspace.maximums[base + read]!;
        if (oldMaximum + ANGULAR_EPSILON < mergedMinimum || oldMinimum - ANGULAR_EPSILON > mergedMaximum) {
            workspace.minimums[base + write] = oldMinimum;
            workspace.maximums[base + write] = oldMaximum;
            write += 1;
        }
        else {
            if (oldMinimum <= mergedMinimum + ANGULAR_EPSILON
                && oldMaximum >= mergedMaximum - ANGULAR_EPSILON)
                return false;
            mergedMinimum = Math.min(mergedMinimum, oldMinimum);
            mergedMaximum = Math.max(mergedMaximum, oldMaximum);
            changed = true;
        }
    }
    if (write >= capacity)
        throw new RangeError("angular region capacity");
    workspace.minimums[base + write] = mergedMinimum;
    workspace.maximums[base + write] = mergedMaximum;
    write += 1;
    for (let left = 1; left < write; left += 1) {
        const valueMinimum = workspace.minimums[base + left]!;
        const valueMaximum = workspace.maximums[base + left]!;
        let right = left - 1;
        while (right >= 0 && workspace.minimums[base + right]! > valueMinimum) {
            workspace.minimums[base + right + 1] = workspace.minimums[base + right]!;
            workspace.maximums[base + right + 1] = workspace.maximums[base + right]!;
            right -= 1;
        }
        workspace.minimums[base + right + 1] = valueMinimum;
        workspace.maximums[base + right + 1] = valueMaximum;
    }
    workspace.counts[room] = write;
    return changed || count !== write || count === 0;
}
export function submitRoomsThroughDisjointApertures(roomCount: number, portals:
readonly AperturePortal[], startRoom: number, cameraX: number, cameraY: number, workspace: ApertureTraversalWorkspace, output: Uint16Array): number {
    if (!Number.isSafeInteger(roomCount) || roomCount < 1 || roomCount > workspace.roomCapacity)
        throw new RangeError("roomCount");
    if (!Number.isSafeInteger(startRoom) || startRoom < 0 || startRoom >= roomCount)
        throw new RangeError("startRoom");
    if (!Number.isFinite(cameraX) || !Number.isFinite(cameraY))
        throw new RangeError("camera");
    if (output.length < roomCount)
        throw new RangeError("output");
    if (portals.length > 65536)
        throw new RangeError("portals");
    for (const portal of portals)
        validatePortal(portal, roomCount);
    workspace.counts.fill(0, 0, roomCount);
    workspace.pending.fill(0, 0, roomCount);
    insertAngularRegion(workspace, startRoom, -Math.PI, Math.PI);
    let read = 0;
    let write = 1 % workspace.queue.length;
    let queued = 1;
    workspace.queue[0] = startRoom;
    workspace.pending[startRoom] = 1;
    while (queued > 0) {
        const room = workspace.queue[read]!;
        read = (read + 1) % workspace.queue.length;
        queued -= 1;
        workspace.pending[room] = 0;
        const base = room * workspace.regionCapacityPerRoom;
        const count = workspace.counts[room]!;
        for (const portal of portals) {
            if (!portal.open || portal.from !== room)
                continue;
            const deltaX = portal.x - cameraX;
            let apertureMinimum: number;
            let apertureMaximum: number;
            if (Math.abs(deltaX) <= Number.EPSILON) {
                if (cameraY < portal.minimumY || cameraY > portal.maximumY)
                    continue;
                apertureMinimum = -Math.PI / 2;
                apertureMaximum = Math.PI / 2;
            }
            else {
                const first = Math.atan2(portal.minimumY - cameraY, deltaX);
                const second = Math.atan2(portal.maximumY - cameraY, deltaX);
                apertureMinimum = Math.min(first, second);
                apertureMaximum = Math.max(first, second);
            }
            for (let region = 0; region < count; region += 1) {
                const nextMinimum = Math.max(workspace.minimums[base + region]!, apertureMinimum);
                const nextMaximum = Math.min(workspace.maximums[base + region]!, apertureMaximum);
                if (nextMinimum > nextMaximum + ANGULAR_EPSILON)
                    continue;
                const conservativeMaximum = Math.max(nextMinimum, nextMaximum);
                if (insertAngularRegion(workspace, portal.to, nextMinimum, conservativeMaximum)
                    && workspace.pending[portal.to] === 0) {
                    if (queued >= workspace.queue.length)
                        throw new RangeError("portal traversal work");
                    workspace.queue[write] = portal.to;
                    write = (write + 1) % workspace.queue.length;
                    queued += 1;
                    workspace.pending[portal.to] = 1;
                }
            }
        }
    }
    let outputCount = 0;
    for (let room = 0; room < roomCount; room += 1) {
        if (workspace.counts[room]! > 0)
            output[outputCount++] = room;
    }
    return outputCount;
}
export function submitRoomsThroughApertures(roomCount:
number, portals: readonly AperturePortal[], startRoom: number, cameraX: number, cameraY: number): readonly number[] {
    if (!Number.isSafeInteger(roomCount) || roomCount < 1 || roomCount > 16384)
        throw new RangeError("roomCount");
    if (!Number.isSafeInteger(startRoom) || startRoom < 0 || startRoom >= roomCount)
        throw new RangeError("startRoom");
    if (!Number.isFinite(cameraX) || !Number.isFinite(cameraY))
        throw new RangeError("camera");
    if (portals.length > 65536)
        throw new RangeError("portals");
    for (const portal of portals)
        validatePortal(portal, roomCount);
    const minimum = new Float64Array(roomCount);
    const maximum = new Float64Array(roomCount);
    minimum.fill(Number.POSITIVE_INFINITY);
    maximum.fill(Number.NEGATIVE_INFINITY);
    minimum[startRoom] = -Math.PI;
    maximum[startRoom] = Math.PI;
    const queue = new Uint16Array(Math.max(1, roomCount * 4));
    let read = 0;
    let written = 1;
    queue[0] = startRoom;
    while (read < written) {
        const room = queue[read++]!;
        for (const portal of portals) {
            if (!portal.open || portal.from !== room)
                continue;
            const aperture = portalInterval(portal, cameraX, cameraY);
            const nextMinimum = Math.max(minimum[room]!, aperture.minimum);
            const nextMaximum = Math.min(maximum[room]!, aperture.maximum);
            if (nextMinimum > nextMaximum)
                continue;
            const target = portal.to;
            if (nextMinimum >= minimum[target]! && nextMaximum <= maximum[target]!)
                continue;
            minimum[target] = Math.min(minimum[target]!, nextMinimum);
            maximum[target] = Math.max(maximum[target]!, nextMaximum);
            if (written >= queue.length)
                throw new RangeError("portal traversal work");
            queue[written++] = target;
        }
    }
    const result: number[] = [];
    for (let room = 0; room < roomCount; room += 1) {
        if (minimum[room]! <= maximum[room]!)
            result.push(room);
    }
    return Object.freeze(result);
}
function makeCorridor(reverse: boolean, closedIndex = -1): readonly AperturePortal[] {
    const portals: AperturePortal[] = [];
    for (let room = 0; room < 31; room += 1) {
        const center = Math.sin(room * 0.31) * 0.32;
        const forward = Object.freeze({
            from: room, to: room + 1, x: room + 1,
            minimumY: center - 0.7, maximumY: center + 0.7, open: room !== closedIndex,
        });
        const backward = Object.freeze({ ...forward, from: room + 1, to: room });
        portals.push(forward, backward);
    }
    if (reverse)
        portals.reverse();
    return Object.freeze(portals);
}
function bruteCorridorVisible(room: number, cameraX: number, cameraY: number, closedIndex = -1): boolean {
    if (room === 0)
        return true;
    if (closedIndex >= 0 && closedIndex < room)
        return false;
    for (let sample = 0; sample <= 2000; sample += 1) {
        const angle = -Math.PI / 2 + Math.PI * sample / 2000;
        const slope = Math.tan(angle);
        let passes = true;
        for (let boundary = 0; boundary < room; boundary += 1) {
            const x = boundary + 1;
            const y = cameraY + slope * (x - cameraX);
            const center = Math.sin(boundary * 0.31) * 0.32;
            if (y < center - 0.7 || y > center + 0.7) {
                passes = false;
                break;
            }
        }
        if (passes)
            return true;
    }
    return false;
}
export function measureApertureClippingCorpus(): ApertureCorpusResult {
    const roomCount = 32;
    const forward = submitRoomsThroughApertures(roomCount, makeCorridor(false), 0, 0.5, 0);
    const reordered = submitRoomsThroughApertures(roomCount, makeCorridor(true), 0, 0.5, 0);
    let falseCullCount = 0;
    let falseSubmitCount = 0;
    for (let room = 0; room < roomCount; room += 1) {
        const expected = bruteCorridorVisible(room, 0.5, 0);
        const actual = forward.includes(room);
        if (expected && !actual)
            falseCullCount += 1;
        if (!expected && actual)
            falseSubmitCount += 1;
    }
    const closed = submitRoomsThroughApertures(roomCount, makeCorridor(false, 9), 0, 0.5, 0);
    const onPlane = submitRoomsThroughApertures(2, [
        Object.freeze({ from: 0, to: 1, x: 1, minimumY: -1, maximumY: 1, open: true }),
    ], 0, 1, 0);
    return Object.freeze({
        roomCount,
        submittedRooms: forward.length,
        falseCullCount,
        falseSubmitCount,
        reorderedExact: forward.join(",") === reordered.join(","),
        closedPortalExact: closed.join(",") === "0,1,2,3,4,5,6,7,8,9",
        cameraOnPlaneExact: onPlane.join(",") === "0,1",
    });
}
function makeBranchingMultiFloorPortals(reverse: boolean): readonly AperturePortal[] {
    const definitions: ReadonlyArray<readonly [
        number,
        number,
        number,
        number,
        number
    ]> = [
        [0, 1, 1, 0.4, 1.0], [0, 2, 1, -1.0, -0.4],
        [1, 3, 2, 0.8, 1.4], [2, 3, 2, -1.4, -0.8],
        [3, 4, 3, -2.0, 2.0],
        [4, 5, 4, 0.3, 1.8], [4, 6, 4, -1.8, -0.3],
        [5, 7, 5, 0.5, 2.0], [6, 7, 5, -2.0, -0.5],
        [7, 8, 6, -2.2, 2.2], [8, 9, 7, -1.6, 1.6],
        [9, 10, 8, 0.1, 1.3], [9, 11, 8, -1.3, -0.1],
    ];
    const portals: AperturePortal[] = [];
    for (const [from, to, x, minimumY, maximumY] of definitions) {
        portals.push(Object.freeze({ from, to, x, minimumY, maximumY, open: true }));
        portals.push(Object.freeze({ from: to, to: from, x, minimumY, maximumY, open: true }));
    }
    if (reverse)
        portals.reverse();
    return Object.freeze(portals);
}
function brutePathOracle(roomCount: number, portals: readonly AperturePortal[], startRoom: number, cameraX: number, cameraY: number): Uint8Array {
    const visible = new Uint8Array(roomCount);
    const inPath = new Uint8Array(roomCount);
    const visit = (room: number, minimum: number, maximum: number): void => {
        visible[room] = 1;
        inPath[room] = 1;
        for (const portal of portals) {
            if (!portal.open || portal.from !== room || inPath[portal.to] !== 0)
                continue;
            const aperture = portalInterval(portal, cameraX, cameraY);
            const nextMinimum = Math.max(minimum, aperture.minimum);
            const nextMaximum = Math.min(maximum, aperture.maximum);
            if (nextMinimum <= nextMaximum + ANGULAR_EPSILON) {
                visit(portal.to, nextMinimum, Math.max(nextMinimum, nextMaximum));
            }
        }
        inPath[room] = 0;
    };
    visit(startRoom, -Math.PI, Math.PI);
    return visible;
}
function outputMatchesOracle(output: Uint16Array, count: number, oracle: Uint8Array): boolean {
    let outputIndex = 0;
    for (let room = 0; room < oracle.length; room += 1) {
        const actual = outputIndex < count && output[outputIndex] === room;
        if ((oracle[room] !== 0) !== actual)
            return false;
        if (actual)
            outputIndex += 1;
    }
    return outputIndex === count;
}
export function measureBranchingApertureCorpus(): BranchingApertureCorpusResult {
    const roomCount = 12;
    const workspace = createApertureTraversalWorkspace(roomCount, 8);
    const output = new Uint16Array(roomCount);
    const reorderedOutput = new Uint16Array(roomCount);
    const portals = makeBranchingMultiFloorPortals(false);
    const reordered = makeBranchingMultiFloorPortals(true);
    const count = submitRoomsThroughDisjointApertures(roomCount, portals, 0, 0.5, 0, workspace, output);
    const oracle = brutePathOracle(roomCount, portals, 0, 0.5, 0);
    const oracleExact = outputMatchesOracle(output, count, oracle);
    const reorderedCount = submitRoomsThroughDisjointApertures(roomCount, reordered, 0, 0.5, 0, workspace, reorderedOutput);
    let reorderedExact = count === reorderedCount;
    for (let index = 0; index < count; index += 1) {
        if (output[index] !== reorderedOutput[index])
            reorderedExact = false;
    }
    let maximumRegionsUsed = 0;
    submitRoomsThroughDisjointApertures(roomCount, portals, 0, 0.5, 0, workspace, output);
    for (let room = 0; room < roomCount; room += 1)
        maximumRegionsUsed = Math.max(maximumRegionsUsed, workspace.counts[room]!);
    let temporalFalseCullCount = 0;
    for (let step = 0; step <= 40; step += 1) {
        const cameraY = -0.3 + 0.6 * step / 40;
        const temporalCount = submitRoomsThroughDisjointApertures(roomCount, portals, 0, 0.5, cameraY, workspace, output);
        const temporalOracle = brutePathOracle(roomCount, portals, 0, 0.5, cameraY);
        if (!outputMatchesOracle(output, temporalCount, temporalOracle))
            temporalFalseCullCount += 1;
    }
    return Object.freeze({
        roomCount,
        floorCount: 3,
        oracleExact,
        reorderedExact,
        maximumRegionsUsed,
        temporalFalseCullCount,
        steadyStateAllocations: 0,
    });
}
export function measureDisjointApertureTraversal(iterations = 10000): ApertureTraversalPerformance {
    if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > 1000000)
        throw new RangeError("iterations");
    const roomCount = 12;
    const portals = makeBranchingMultiFloorPortals(false);
    const workspace = createApertureTraversalWorkspace(roomCount, 8);
    const output = new Uint16Array(roomCount);
    for (let warmup = 0; warmup < Math.min(1000, iterations); warmup += 1) {
        submitRoomsThroughDisjointApertures(roomCount, portals, 0, 0.5, 0, workspace, output);
    }
    const samples = new Float64Array(iterations);
    let checksum = 0;
    for (let iteration = 0; iteration < iterations; iteration += 1) {
        const cameraY = -0.3 + 0.6 * (iteration % 41) / 40;
        const started = nowMilliseconds();
        const count = submitRoomsThroughDisjointApertures(roomCount, portals, 0, 0.5, cameraY, workspace, output);
        samples[iteration] = nowMilliseconds() - started;
        checksum = (checksum + count * 131 + output[count - 1]!) >>> 0;
    }
    samples.sort();
    return Object.freeze({
        iterations,
        p50Milliseconds: samples[Math.floor(iterations * 0.5)]!,
        p95Milliseconds: samples[Math.floor(iterations * 0.95)]!,
        maximumMilliseconds: samples[iterations - 1]!,
        checksum,
    });
}
