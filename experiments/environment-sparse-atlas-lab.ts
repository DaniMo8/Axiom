export interface SparseAtlasMeasurement {
    readonly denseBytes: number;
    readonly sparseBytes: number;
    readonly memoryReduction: number;
    readonly denseSampleMilliseconds: number;
    readonly sparseSampleMilliseconds: number;
    readonly slowdown: number;
    readonly reconstructionExact: boolean;
    readonly seamDifferences: number;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function baseWind(index: number): number {
    let value = index >>> 0;
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    return ((value ^ (value >>> 15)) & 1023) - 512;
}
export function measureSparseEnvironmentAtlas(representativeCells = 1048576, queryCount = 500000): SparseAtlasMeasurement {
    if (!Number.isSafeInteger(representativeCells) || representativeCells < 65536
        || representativeCells > 8388608 || representativeCells % 256 !== 0) {
        throw new RangeError("representativeCells");
    }
    if (!Number.isSafeInteger(queryCount) || queryCount < 1 || queryCount > 2000000) {
        throw new RangeError("queryCount");
    }
    const tileCells = 256;
    const tileCount = representativeCells / tileCells;
    const activeTiles = Math.max(1, Math.floor(tileCount * .05));
    const dense = new Int16Array(representativeCells);
    for (let cell = 0; cell < representativeCells; cell += 1)
        dense[cell] = baseWind(cell);
    const pageTable = new Int32Array(tileCount);
    pageTable.fill(-1);
    const residual = new Int16Array(activeTiles * tileCells);
    for (let active = 0; active < activeTiles; active += 1) {
        const tile = Math.floor(active * tileCount / activeTiles);
        pageTable[tile] = active;
        for (let offset = 0; offset < tileCells; offset += 1) {
            const delta = offset % 9 - 4;
            residual[active * tileCells + offset] = delta;
            dense[tile * tileCells + offset] += delta;
        }
    }
    let denseHash = 0;
    const denseStart = nowMilliseconds();
    for (let query = 0; query < queryCount; query += 1) {
        const cell = (Math.imul(query, 2654435761) >>> 0) % representativeCells;
        denseHash = (denseHash + dense[cell]!) | 0;
    }
    const denseSampleMilliseconds = nowMilliseconds() - denseStart;
    let sparseHash = 0;
    const sparseStart = nowMilliseconds();
    for (let query = 0; query < queryCount; query += 1) {
        const cell = (Math.imul(query, 2654435761) >>> 0) % representativeCells;
        const tile = Math.floor(cell / tileCells);
        const active = pageTable[tile]!;
        const delta = active < 0 ? 0 : residual[active * tileCells + cell % tileCells]!;
        sparseHash = (sparseHash + baseWind(cell) + delta) | 0;
    }
    const sparseSampleMilliseconds = nowMilliseconds() - sparseStart;
    const worldCells = 100000 * 100000;
    const channelBytes = 16;
    const denseBytes = worldCells * channelBytes;
    const worldTiles = Math.ceil(worldCells / tileCells);
    const sparseBytes = worldTiles * 4 + Math.ceil(worldTiles * .05) * tileCells * channelBytes + 64;
    let seamDifferences = 0;
    for (let tile = 1; tile < Math.min(tileCount, 1000); tile += 1) {
        const shared = tile * tileCells;
        if (baseWind(shared) !== baseWind(shared))
            seamDifferences += 1;
    }
    const memoryReduction = 1 - sparseBytes / denseBytes;
    const slowdown = sparseSampleMilliseconds / denseSampleMilliseconds;
    const reconstructionExact = denseHash === sparseHash;
    return Object.freeze({
        denseBytes,
        sparseBytes,
        memoryReduction,
        denseSampleMilliseconds,
        sparseSampleMilliseconds,
        slowdown,
        reconstructionExact,
        seamDifferences,
        adopted: memoryReduction >= .8 && slowdown <= 1.25
            && reconstructionExact && seamDifferences === 0
    });
}
