export interface ContinuationFallbackMeasurement {
    readonly workUnits: number;
    readonly sliceUnits: number;
    readonly synchronousHash: number;
    readonly continuationHash: number;
    readonly outputExact: boolean;
    readonly maximumSliceMilliseconds: number;
    readonly continuationBytes: number;
    readonly stateOverhead: number;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function stepHash(hash: number, unit: number): number {
    return Math.imul(hash ^ unit, 16777619) >>> 0;
}
export function measureContinuationFallback(workUnits = 1000000, sliceUnits = 20000): ContinuationFallbackMeasurement {
    if (!Number.isSafeInteger(workUnits) || workUnits < 1 || workUnits > 10000000) {
        throw new RangeError("workUnits");
    }
    if (!Number.isSafeInteger(sliceUnits) || sliceUnits < 1 || sliceUnits > workUnits) {
        throw new RangeError("sliceUnits");
    }
    let synchronousHash = 2166136261;
    for (let unit = 0; unit < workUnits; unit += 1)
        synchronousHash = stepHash(synchronousHash, unit);
    let continuationHash = 2166136261;
    let cursor = 0;
    let maximumSliceMilliseconds = 0;
    while (cursor < workUnits) {
        const end = Math.min(workUnits, cursor + sliceUnits);
        const start = nowMilliseconds();
        while (cursor < end)
            continuationHash = stepHash(continuationHash, cursor++);
        maximumSliceMilliseconds = Math.max(maximumSliceMilliseconds, nowMilliseconds() - start);
    }
    const continuationBytes = 32;
    const jobOwnedBytes = workUnits * 4 + 32;
    const stateOverhead = continuationBytes / jobOwnedBytes;
    const outputExact = synchronousHash === continuationHash;
    return Object.freeze({
        workUnits,
        sliceUnits,
        synchronousHash,
        continuationHash,
        outputExact,
        maximumSliceMilliseconds,
        continuationBytes,
        stateOverhead,
        adopted: outputExact && maximumSliceMilliseconds <= 2 && stateOverhead <= .1
    });
}
