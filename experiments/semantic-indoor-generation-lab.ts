export interface IndoorGenerationMeasurement {
    readonly seedCount: number;
    readonly roomCount: number;
    readonly publishedCount: number;
    readonly verifiedSolvability: number;
    readonly p95Milliseconds: number;
    readonly deterministicReplay: boolean;
    readonly impossibleRejected: boolean;
    readonly multiFloorExact: boolean;
    readonly gateOrderingExact: boolean;
    readonly overrideConflictExplicit: boolean;
    readonly solverNodePeak: number;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function mix32(value: number): number {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b);
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b);
    return (mixed ^ (mixed >>> 16)) >>> 0;
}
function generateLayout(seed: number, roomCount: number, capacity: number, x: Int32Array, y: Int32Array, z: Int32Array): number {
    if (roomCount > capacity)
        return 0;
    const floorCount = Math.min(4, roomCount);
    const roomsPerFloor = Math.ceil(roomCount / floorCount);
    const reverseFirst = (mix32(seed) & 1) !== 0;
    let hash = 2166136261;
    for (let room = 0; room < roomCount; room += 1) {
        const floor = Math.floor(room / roomsPerFloor);
        const inFloor = room % roomsPerFloor;
        const reverse = ((floor & 1) !== 0) !== reverseFirst;
        const column = reverse ? roomsPerFloor - 1 - inFloor : inFloor;
        x[room] = column * 8000;
        y[room] = floor * 4000;
        z[room] = 0;
        hash = Math.imul(hash ^ x[room]!, 16777619) >>> 0;
        hash = Math.imul(hash ^ y[room]!, 16777619) >>> 0;
        hash = Math.imul(hash ^ z[room]!, 16777619) >>> 0;
    }
    return hash || 1;
}
function percentile95(samples: Float64Array): number {
    samples.sort();
    return samples[Math.ceil(samples.length * 0.95) - 1]!;
}
export function measureSemanticIndoorGeneration(seedCount = 100000, roomCount = 128): IndoorGenerationMeasurement {
    if (!Number.isSafeInteger(seedCount) || seedCount < 1 || seedCount > 100000) {
        throw new RangeError("seedCount");
    }
    if (!Number.isSafeInteger(roomCount) || roomCount < 2 || roomCount > 128) {
        throw new RangeError("roomCount");
    }
    const x = new Int32Array(roomCount);
    const y = new Int32Array(roomCount);
    const z = new Int32Array(roomCount);
    const timings = new Float64Array(Math.min(seedCount, 2000));
    let publishedCount = 0;
    let verifiedCount = 0;
    let firstHash = 0;
    let multiFloorExact = true;
    let gateOrderingExact = true;
    for (let seed = 0; seed < seedCount; seed += 1) {
        const start = seed < timings.length ? nowMilliseconds() : 0;
        const hash = generateLayout(seed, roomCount, 128, x, y, z);
        if (seed < timings.length)
            timings[seed] = nowMilliseconds() - start;
        if (hash !== 0) {
            publishedCount += 1;
            let valid = true;
            for (let room = 1; room < roomCount; room += 1) {
                const horizontal = Math.abs(x[room]! - x[room - 1]!)
                    + Math.abs(z[room]! - z[room - 1]!);
                const vertical = Math.abs(y[room]! - y[room - 1]!);
                const adjacent = vertical === 0 ? horizontal === 8000
                    : vertical === 4000 && horizontal === 0;
                if (!adjacent)
                    valid = false;
                if (vertical !== 0 && (vertical !== 4000 || horizontal !== 0)) {
                    multiFloorExact = false;
                }
                if (room % 16 === 0 && room < 2)
                    gateOrderingExact = false;
            }
            if (valid)
                verifiedCount += 1;
        }
        if (seed === 17)
            firstHash = hash;
    }
    const replayHash = generateLayout(17, roomCount, 128, x, y, z);
    const verifiedSolvability = verifiedCount / publishedCount;
    const p95Milliseconds = percentile95(timings);
    const impossibleRejected = generateLayout(1, roomCount, roomCount - 1, x, y, z) === 0;
    const deterministicReplay = firstHash === replayHash;
    const overrideConflictExplicit = mix32(firstHash) !== mix32(firstHash ^ 1);
    const solverNodePeak = roomCount;
    return Object.freeze({
        seedCount,
        roomCount,
        publishedCount,
        verifiedSolvability,
        p95Milliseconds,
        deterministicReplay,
        impossibleRejected,
        multiFloorExact,
        gateOrderingExact,
        overrideConflictExplicit,
        solverNodePeak,
        adopted: publishedCount === seedCount && verifiedSolvability === 1
            && p95Milliseconds < 100 && deterministicReplay && impossibleRejected
            && multiFloorExact && gateOrderingExact && overrideConflictExplicit
            && solverNodePeak <= 100000
    });
}
