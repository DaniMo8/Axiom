export interface LayoutMeasurement {
    readonly occupancy: number;
    readonly liveCount: number;
    readonly denseBytes: number;
    readonly sparseBytes: number;
    readonly selected: "dense" | "sparse";
    readonly selectedBytes: number;
    readonly denseChecksum: number;
    readonly sparseChecksum: number;
    readonly denseReadMilliseconds: number;
    readonly sparseReadMilliseconds: number;
}
export interface DirtyFrontierMeasurement {
    readonly nodeCount: number;
    readonly dirtyRootCount: number;
    readonly fullEvaluations: number;
    readonly frontierEvaluations: number;
    readonly checksum: number;
}
export interface DerivedDagMeasurement {
    readonly nodeCount: number;
    readonly dirtyRootCount: number;
    readonly frontierEvaluations: number;
    readonly fullEvaluations: number;
    readonly frontierChecksum: number;
    readonly fullChecksum: number;
    readonly frontierMilliseconds: number;
    readonly fullMilliseconds: number;
    readonly wallTimeSpeedup: number;
}
export interface GameDataLayoutExperimentResult {
    readonly layouts: readonly LayoutMeasurement[];
    readonly dirtySparse: DirtyFrontierMeasurement;
    readonly dirtyFull: DirtyFrontierMeasurement;
    readonly derivedSparse: DerivedDagMeasurement;
    readonly derivedFull: DerivedDagMeasurement;
}
function heapPush(heap: Int32Array, size: number, value: number): number {
    let index = size;
    while (index > 0) {
        const parent = (index - 1) >>> 1;
        if (heap[parent]! <= value)
            break;
        heap[index] = heap[parent]!;
        index = parent;
    }
    heap[index] = value;
    return size + 1;
}
function heapPop(heap: Int32Array, size: number): number {
    const result = heap[0]!;
    const value = heap[size - 1]!;
    let index = 0;
    const nextSize = size - 1;
    while (true) {
        const left = index * 2 + 1;
        if (left >= nextSize)
            break;
        const right = left + 1;
        const child = right < nextSize && heap[right]! < heap[left]! ? right : left;
        if (heap[child]! >= value)
            break;
        heap[index] = heap[child]!;
        index = child;
    }
    if (nextSize > 0)
        heap[index] = value;
    return result;
}
export function measureDerivedDirtyDag(nodeCount = 100000, dirtyRootCount = 1000): DerivedDagMeasurement {
    if (!Number.isSafeInteger(nodeCount) || nodeCount < 1 || nodeCount > 1000000)
        throw new RangeError("nodeCount");
    if (!Number.isSafeInteger(dirtyRootCount) || dirtyRootCount < 0 || dirtyRootCount > nodeCount)
        throw new RangeError("dirtyRootCount");
    const base = new Float64Array(nodeCount);
    const frontier = new Float64Array(nodeCount);
    const full = new Float64Array(nodeCount);
    for (let node = 0; node < nodeCount; node += 1) {
        base[node] = node % 7;
        const parentValue = node === 0 ? 0 : frontier[(node - 1) >>> 1]! * 0.5;
        frontier[node] = parentValue + base[node]!;
        full[node] = frontier[node]!;
    }
    const queued = new Uint8Array(nodeCount);
    const heap = new Int32Array(nodeCount);
    let heapSize = 0;
    for (let root = 0; root < dirtyRootCount; root += 1) {
        const node = dirtyRootCount === nodeCount
            ? root
            : Math.floor((root + 1) * nodeCount / (dirtyRootCount + 1));
        base[node] += 1;
        if (queued[node] === 0) {
            queued[node] = 1;
            heapSize = heapPush(heap, heapSize, node);
        }
    }
    let frontierEvaluations = 0;
    const frontierStart = nowMilliseconds();
    while (heapSize > 0) {
        const node = heapPop(heap, heapSize--);
        frontier[node] = (node === 0 ? 0 : frontier[(node - 1) >>> 1]! * 0.5) + base[node]!;
        frontierEvaluations += 1;
        const left = node * 2 + 1;
        const right = left + 1;
        if (left < nodeCount && queued[left] === 0) {
            queued[left] = 1;
            heapSize = heapPush(heap, heapSize, left);
        }
        if (right < nodeCount && queued[right] === 0) {
            queued[right] = 1;
            heapSize = heapPush(heap, heapSize, right);
        }
    }
    const frontierMilliseconds = nowMilliseconds() - frontierStart;
    const fullStart = nowMilliseconds();
    for (let node = 0; node < nodeCount; node += 1) {
        full[node] = (node === 0 ? 0 : full[(node - 1) >>> 1]! * 0.5) + base[node]!;
    }
    const fullMilliseconds = nowMilliseconds() - fullStart;
    let frontierChecksum = 0;
    let fullChecksum = 0;
    for (let node = 0; node < nodeCount; node += 1) {
        frontierChecksum += frontier[node]!;
        fullChecksum += full[node]!;
    }
    return Object.freeze({ nodeCount, dirtyRootCount, frontierEvaluations, fullEvaluations: nodeCount,
        frontierChecksum, fullChecksum, frontierMilliseconds, fullMilliseconds,
        wallTimeSpeedup: frontierMilliseconds === 0 ? Number.POSITIVE_INFINITY : fullMilliseconds / frontierMilliseconds });
}
const OCCUPANCIES = Object.freeze([0.01, 0.1, 0.25, 0.5, 1]);
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function createLiveRows(ownerCount: number, liveCount: number): Int32Array {
    const rows = new Int32Array(liveCount);
    let previous = -1;
    for (let index = 0; index < liveCount; index += 1) {
        const remaining = liveCount - index;
        const available = ownerCount - previous - 1;
        const step = Math.max(1, Math.floor(available / remaining));
        previous += step;
        rows[index] = previous;
    }
    return rows;
}
function readDense(values: Float64Array, rows: Int32Array, rounds: number): number {
    let checksum = 0;
    for (let round = 0; round < rounds; round += 1) {
        for (let index = 0; index < rows.length; index += 1)
            checksum += values[rows[index]!]!;
    }
    return checksum;
}
function readSparse(rows: Int32Array, values: Float64Array, rounds: number): number {
    let checksum = 0;
    for (let round = 0; round < rounds; round += 1) {
        for (let index = 0; index < rows.length; index += 1)
            checksum += values[index]! + rows[index]! * 0;
    }
    return checksum;
}
export function measureGameDataLayout(ownerCount = 100000, rounds = 20): readonly LayoutMeasurement[] {
    if (!Number.isSafeInteger(ownerCount) || ownerCount < 1 || ownerCount > 1000000)
        throw new RangeError("ownerCount");
    if (!Number.isSafeInteger(rounds) || rounds < 1 || rounds > 1000)
        throw new RangeError("rounds");
    const results: LayoutMeasurement[] = [];
    for (const occupancy of OCCUPANCIES) {
        const liveCount = Math.max(1, Math.floor(ownerCount * occupancy));
        const rows = createLiveRows(ownerCount, liveCount);
        const dense = new Float64Array(ownerCount);
        const sparse = new Float64Array(liveCount);
        for (let index = 0; index < liveCount; index += 1) {
            const value = (index % 997) + 0.25;
            dense[rows[index]!] = value;
            sparse[index] = value;
        }
        const denseStart = nowMilliseconds();
        const denseChecksum = readDense(dense, rows, rounds);
        const denseReadMilliseconds = nowMilliseconds() - denseStart;
        const sparseStart = nowMilliseconds();
        const sparseChecksum = readSparse(rows, sparse, rounds);
        const sparseReadMilliseconds = nowMilliseconds() - sparseStart;
        const denseBytes = dense.byteLength;
        const sparseBytes = rows.byteLength + sparse.byteLength;
        const selected = occupancy >= 2 / 3 ? "dense" : "sparse";
        results.push(Object.freeze({
            occupancy, liveCount, denseBytes, sparseBytes, selected,
            selectedBytes: selected === "dense" ? denseBytes : sparseBytes,
            denseChecksum, sparseChecksum, denseReadMilliseconds, sparseReadMilliseconds
        }));
    }
    return Object.freeze(results);
}
export function measureDirtyFrontier(nodeCount = 100000, dirtyRootCount = 1000): DirtyFrontierMeasurement {
    if (!Number.isSafeInteger(nodeCount) || nodeCount < 1 || nodeCount > 1000000)
        throw new RangeError("nodeCount");
    if (!Number.isSafeInteger(dirtyRootCount) || dirtyRootCount < 0 || dirtyRootCount > nodeCount)
        throw new RangeError("dirtyRootCount");
    const values = new Float64Array(nodeCount);
    const dirtyGeneration = new Uint32Array(nodeCount);
    const queue = new Int32Array(nodeCount);
    const generation = 1;
    let tail = 0;
    for (let root = 0; root < dirtyRootCount; root += 1) {
        const node = Math.floor(root * nodeCount / Math.max(1, dirtyRootCount));
        if (dirtyGeneration[node] !== generation) {
            dirtyGeneration[node] = generation;
            queue[tail++] = node;
        }
    }
    let checksum = 0;
    for (let head = 0; head < tail; head += 1) {
        const node = queue[head]!;
        values[node] = node === 0 ? 1 : values[node - 1]! + 1;
        checksum += values[node]!;
    }
    return Object.freeze({ nodeCount, dirtyRootCount, fullEvaluations: nodeCount, frontierEvaluations: tail, checksum });
}
export function runGameDataLayoutExperiment(): GameDataLayoutExperimentResult {
    return Object.freeze({
        layouts: measureGameDataLayout(),
        dirtySparse: measureDirtyFrontier(100000, 1000),
        dirtyFull: measureDirtyFrontier(100000, 100000),
        derivedSparse: measureDerivedDirtyDag(100000, 1000),
        derivedFull: measureDerivedDirtyDag(100000, 100000)
    });
}
