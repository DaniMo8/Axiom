export interface SparseTerrainMeasurement {
    readonly worldSampleCount: number;
    readonly editedFraction: number;
    readonly fullBytes: number;
    readonly sparseBytes: number;
    readonly savedFraction: number;
    readonly fullReadMilliseconds: number;
    readonly sparseReadMilliseconds: number;
    readonly slowdown: number;
    readonly regenerationExact: boolean;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function baseHeight(index: number, seed: number): number {
    let value = (index ^ seed) >>> 0;
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
    return ((value ^ (value >>> 16)) & 0xffff) - 32768;
}
export function measureSparseTerrain(representativeSamples = 4194304, queryCount = 1000000): SparseTerrainMeasurement {
    if (!Number.isSafeInteger(representativeSamples) || representativeSamples < 65536
        || representativeSamples > 16777216 || representativeSamples % 1024 !== 0) {
        throw new RangeError("representativeSamples");
    }
    if (!Number.isSafeInteger(queryCount) || queryCount < 1 || queryCount > 2000000) {
        throw new RangeError("queryCount");
    }
    const seed = 0xa71029;
    const pageSamples = 1024;
    const pageCount = representativeSamples / pageSamples;
    const editedPageCount = Math.max(1, Math.floor(pageCount * .01));
    const full = new Int32Array(representativeSamples);
    for (let index = 0; index < representativeSamples; index += 1) {
        full[index] = baseHeight(index, seed);
    }
    const pageTable = new Int32Array(pageCount);
    pageTable.fill(-1);
    const residuals = new Int16Array(editedPageCount * pageSamples);
    for (let page = 0; page < editedPageCount; page += 1) {
        const sourcePage = Math.floor(page * pageCount / editedPageCount);
        pageTable[sourcePage] = page;
        for (let offset = 0; offset < pageSamples; offset += 1) {
            const residual = (offset % 17) - 8;
            residuals[page * pageSamples + offset] = residual;
            full[sourcePage * pageSamples + offset] += residual;
        }
    }
    let controlChecksum = 0;
    const controlStart = nowMilliseconds();
    for (let query = 0; query < queryCount; query += 1) {
        const index = Math.imul(query, 2654435761) >>> 0;
        controlChecksum = (controlChecksum + full[index % representativeSamples]!) | 0;
    }
    const fullReadMilliseconds = nowMilliseconds() - controlStart;
    let sparseChecksum = 0;
    const sparseStart = nowMilliseconds();
    for (let query = 0; query < queryCount; query += 1) {
        const index = (Math.imul(query, 2654435761) >>> 0) % representativeSamples;
        const page = Math.floor(index / pageSamples);
        const residualPage = pageTable[page]!;
        const residual = residualPage < 0 ? 0
            : residuals[residualPage * pageSamples + index % pageSamples]!;
        sparseChecksum = (sparseChecksum + baseHeight(index, seed) + residual) | 0;
    }
    const sparseReadMilliseconds = nowMilliseconds() - sparseStart;
    const worldSampleCount = 100000 * 100000;
    const fullBytes = worldSampleCount * 4;
    const worldPageCount = Math.ceil(worldSampleCount / pageSamples);
    const worldEditedPages = Math.ceil(worldPageCount * .01);
    const sparseBytes = worldPageCount * 4 + worldEditedPages * pageSamples * 2 + 64;
    const savedFraction = 1 - sparseBytes / fullBytes;
    const slowdown = sparseReadMilliseconds / fullReadMilliseconds;
    const regenerationExact = controlChecksum === sparseChecksum;
    return Object.freeze({
        worldSampleCount,
        editedFraction: .01,
        fullBytes,
        sparseBytes,
        savedFraction,
        fullReadMilliseconds,
        sparseReadMilliseconds,
        slowdown,
        regenerationExact,
        adopted: savedFraction >= .8 && slowdown <= 1.25 && regenerationExact
    });
}
