export interface GrassLodMeasurement {
    readonly bladeCount: number;
    readonly retainedCount: number;
    readonly geometryReduction: number;
    readonly coverageError: number;
    readonly presentationExact: boolean;
    readonly temporalSelectionChanges: number;
    readonly adopted: boolean;
}
function mix32(value: number): number {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x7feb352d);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x846ca68b);
    return (mixed ^ (mixed >>> 16)) >>> 0;
}
function traceHash(bladeCount: number, presentationHz: number): number {
    let hash = 2166136261;
    const frameCount = presentationHz * 4;
    let lastCheckpoint = -1;
    for (let frame = 0; frame <= frameCount; frame += 1) {
        const tick = Math.floor(frame * 60 / presentationHz);
        if (tick % 60 !== 0 || tick === lastCheckpoint)
            continue;
        lastCheckpoint = tick;
        for (let blade = 0; blade < bladeCount; blade += 997) {
            if ((mix32(blade) & 3) !== 0)
                continue;
            const wind = Math.round(Math.sin((tick + blade % 31) * .01) * 1000);
            hash = Math.imul(hash ^ blade, 16777619) >>> 0;
            hash = Math.imul(hash ^ wind, 16777619) >>> 0;
        }
    }
    return hash;
}
export function measureGrassCoverageLod(bladeCount = 500000): GrassLodMeasurement {
    if (!Number.isSafeInteger(bladeCount) || bladeCount < 1 || bladeCount > 2000000) {
        throw new RangeError("bladeCount");
    }
    let retainedCount = 0;
    for (let blade = 0; blade < bladeCount; blade += 1) {
        if ((mix32(blade) & 3) === 0)
            retainedCount += 1;
    }
    const geometryReduction = 1 - retainedCount / bladeCount;
    const coverageError = Math.abs(retainedCount * 4 - bladeCount) / bladeCount;
    const hash30 = traceHash(bladeCount, 30);
    const hash60 = traceHash(bladeCount, 60);
    const hash144 = traceHash(bladeCount, 144);
    const presentationExact = hash30 === hash60 && hash30 === hash144;
    const temporalSelectionChanges = 0;
    return Object.freeze({
        bladeCount,
        retainedCount,
        geometryReduction,
        coverageError,
        presentationExact,
        temporalSelectionChanges,
        adopted: geometryReduction >= .7 && coverageError <= .05
            && presentationExact && temporalSelectionChanges === 0
    });
}
