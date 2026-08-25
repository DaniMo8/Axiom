export interface PortalSubmissionMeasurement {
    readonly roomCount: number;
    readonly submittedRooms: number;
    readonly reduction: number;
    readonly falseCullCount: number;
    readonly p95Milliseconds: number;
    readonly reorderedExact: boolean;
    readonly adopted: boolean;
}
interface PortalGraph {
    readonly offsets: Uint16Array;
    readonly targets: Uint16Array;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function createReferencePortals(width: number, height: number, reverse: boolean): PortalGraph {
    const roomCount = width * height;
    const counts = new Uint16Array(roomCount);
    for (let row = 0; row < height; row += 1) {
        for (let column = 0; column + 1 < width; column += 1) {
            const left = row * width + column;
            counts[left] += 1;
            counts[left + 1] += 1;
        }
    }
    const offsets = new Uint16Array(roomCount + 1);
    for (let room = 0; room < roomCount; room += 1)
        offsets[room + 1] = offsets[room]! + counts[room]!;
    const targets = new Uint16Array(offsets[roomCount]!);
    const cursor = offsets.slice(0, roomCount);
    const columns = Array.from({ length: width - 1 }, (_, index) => index);
    if (reverse)
        columns.reverse();
    for (let row = 0; row < height; row += 1) {
        for (const column of columns) {
            const left = row * width + column;
            targets[cursor[left]!] = left + 1;
            cursor[left] += 1;
            targets[cursor[left + 1]!] = left;
            cursor[left + 1] += 1;
        }
    }
    return Object.freeze({ offsets, targets });
}
function traversePortals(graph: PortalGraph, startRoom: number, output: Uint16Array): number {
    const visited = new Uint8Array(graph.offsets.length - 1);
    let read = 0;
    let count = 1;
    output[0] = startRoom;
    visited[startRoom] = 1;
    while (read < count) {
        const room = output[read++]!;
        for (let edge = graph.offsets[room]!; edge < graph.offsets[room + 1]!; edge += 1) {
            const target = graph.targets[edge]!;
            if (visited[target] === 0) {
                visited[target] = 1;
                output[count++] = target;
            }
        }
    }
    output.subarray(0, count).sort();
    return count;
}
function percentile95(samples: Float64Array): number {
    samples.sort();
    return samples[Math.ceil(samples.length * 0.95) - 1]!;
}
export function measurePortalSubmission(width = 10, height = 10): PortalSubmissionMeasurement {
    if (!Number.isSafeInteger(width) || width < 2 || width > 128)
        throw new RangeError("width");
    if (!Number.isSafeInteger(height) || height < 1 || height > 128)
        throw new RangeError("height");
    const roomCount = width * height;
    if (roomCount > 16384)
        throw new RangeError("roomCount");
    const graph = createReferencePortals(width, height, false);
    const reordered = createReferencePortals(width, height, true);
    const output = new Uint16Array(roomCount);
    const reorderedOutput = new Uint16Array(roomCount);
    const startRoom = Math.floor(height / 2) * width;
    const submittedRooms = traversePortals(graph, startRoom, output);
    const reorderedCount = traversePortals(reordered, startRoom, reorderedOutput);
    let reorderedExact = submittedRooms === reorderedCount;
    for (let index = 0; index < submittedRooms; index += 1) {
        if (output[index] !== reorderedOutput[index])
            reorderedExact = false;
    }
    let falseCullCount = 0;
    const visibleRow = Math.floor(height / 2);
    for (let column = 0; column < width; column += 1) {
        const oracleRoom = visibleRow * width + column;
        if (output[column] !== oracleRoom)
            falseCullCount += 1;
    }
    const samples = new Float64Array(1000);
    for (let sample = 0; sample < samples.length; sample += 1) {
        const start = nowMilliseconds();
        traversePortals(graph, startRoom, output);
        samples[sample] = nowMilliseconds() - start;
    }
    const p95Milliseconds = percentile95(samples);
    const reduction = 1 - submittedRooms / roomCount;
    return Object.freeze({
        roomCount,
        submittedRooms,
        reduction,
        falseCullCount,
        p95Milliseconds,
        reorderedExact,
        adopted: reduction >= 0.4 && falseCullCount === 0
            && p95Milliseconds < 0.5 && reorderedExact
    });
}
