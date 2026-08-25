export interface PriorityReservoirMeasurement {
    readonly requestCount: number;
    readonly capacity: number;
    readonly reorderedExact: boolean;
    readonly perceptualImprovement: number;
    readonly milliseconds: number;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function randomUnit(id: number): number {
    let value = id >>> 0;
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
    return (((value ^ (value >>> 16)) >>> 0) + 1) / 4294967297;
}
function isWorse(scoreA: number, idA: number, scoreB: number, idB: number): boolean {
    return scoreA > scoreB || scoreA === scoreB && idA > idB;
}
function selectReservoir(requestCount: number, capacity: number, reverse: boolean): Uint8Array {
    const heapScores = new Float64Array(capacity);
    const heapIds = new Int32Array(capacity);
    let size = 0;
    for (let step = 0; step < requestCount; step += 1) {
        const id = reverse ? requestCount - 1 - step : step;
        const weight = id < requestCount / 2 ? 1 : 100;
        const score = -Math.log(randomUnit(id + 1)) / weight;
        if (size < capacity) {
            let child = size++;
            heapScores[child] = score;
            heapIds[child] = id;
            while (child > 0) {
                const parent = (child - 1) >>> 1;
                if (!isWorse(heapScores[child]!, heapIds[child]!, heapScores[parent]!, heapIds[parent]!))
                    break;
                const parentScore = heapScores[parent]!;
                const parentId = heapIds[parent]!;
                heapScores[parent] = heapScores[child]!;
                heapIds[parent] = heapIds[child]!;
                heapScores[child] = parentScore;
                heapIds[child] = parentId;
                child = parent;
            }
        }
        else if (isWorse(heapScores[0]!, heapIds[0]!, score, id)) {
            heapScores[0] = score;
            heapIds[0] = id;
            let parent = 0;
            while (true) {
                const left = parent * 2 + 1;
                if (left >= size)
                    break;
                const right = left + 1;
                let worse = left;
                if (right < size && isWorse(heapScores[right]!, heapIds[right]!, heapScores[left]!, heapIds[left]!))
                    worse = right;
                if (!isWorse(heapScores[worse]!, heapIds[worse]!, heapScores[parent]!, heapIds[parent]!))
                    break;
                const parentScore = heapScores[parent]!;
                const parentId = heapIds[parent]!;
                heapScores[parent] = heapScores[worse]!;
                heapIds[parent] = heapIds[worse]!;
                heapScores[worse] = parentScore;
                heapIds[worse] = parentId;
                parent = worse;
            }
        }
    }
    const selected = new Uint8Array(requestCount);
    for (let index = 0; index < size; index += 1)
        selected[heapIds[index]!] = 1;
    return selected;
}
export function measurePriorityReservoir(requestCount = 10000, capacity = 1000): PriorityReservoirMeasurement {
    if (!Number.isSafeInteger(requestCount) || requestCount < 1 || requestCount > 1000000) {
        throw new RangeError("requestCount");
    }
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > requestCount) {
        throw new RangeError("capacity");
    }
    selectReservoir(Math.min(requestCount, 2000), Math.min(capacity, 200), false);
    const start = nowMilliseconds();
    const selected = selectReservoir(requestCount, capacity, false);
    const milliseconds = nowMilliseconds() - start;
    const reordered = selectReservoir(requestCount, capacity, true);
    let reorderedExact = true;
    let retainedValue = 0;
    let totalValue = 0;
    let oldestValue = 0;
    for (let id = 0; id < requestCount; id += 1) {
        const value = id < requestCount / 2 ? 1 : 100;
        totalValue += value;
        if (selected[id] !== reordered[id])
            reorderedExact = false;
        if (selected[id] !== 0)
            retainedValue += value;
        if (id < capacity)
            oldestValue += value;
    }
    const reservoirError = totalValue - retainedValue;
    const oldestError = totalValue - oldestValue;
    const perceptualImprovement = (oldestError - reservoirError) / oldestError;
    return Object.freeze({
        requestCount,
        capacity,
        reorderedExact,
        perceptualImprovement,
        milliseconds,
        adopted: reorderedExact && perceptualImprovement >= .2 && milliseconds <= .2
    });
}
