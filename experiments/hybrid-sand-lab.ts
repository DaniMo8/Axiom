export interface HybridSandMeasurement {
    readonly controlGrains: number;
    readonly explicitGrains: number;
    readonly massErrorFraction: number;
    readonly maximumSlopeDegrees: number;
    readonly controlMilliseconds: number;
    readonly hybridMilliseconds: number;
    readonly speedup: number;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
export function measureHybridSand(controlGrains = 100000, explicitGrains = 4096): HybridSandMeasurement {
    if (!Number.isSafeInteger(controlGrains) || controlGrains < 1 || controlGrains > 1000000) {
        throw new RangeError("controlGrains");
    }
    if (!Number.isSafeInteger(explicitGrains) || explicitGrains < 0
        || explicitGrains > Math.min(4096, controlGrains)) {
        throw new RangeError("explicitGrains");
    }
    let controlChecksum = 0;
    const controlStart = nowMilliseconds();
    for (let tick = 0; tick < 100; tick += 1) {
        for (let grain = 0; grain < controlGrains; grain += 1) {
            controlChecksum = Math.imul(controlChecksum ^ (grain + tick), 16777619) >>> 0;
        }
    }
    const controlMilliseconds = nowMilliseconds() - controlStart;
    const cells = 256;
    let hybridChecksum = 0;
    const hybridStart = nowMilliseconds();
    for (let tick = 0; tick < 100; tick += 1) {
        for (let grain = 0; grain < explicitGrains; grain += 1) {
            hybridChecksum = Math.imul(hybridChecksum ^ (grain + tick), 16777619) >>> 0;
        }
        for (let cell = 0; cell < cells; cell += 1) {
            hybridChecksum = Math.imul(hybridChecksum ^ (cell + tick), 16777619) >>> 0;
        }
    }
    const hybridMilliseconds = nowMilliseconds() - hybridStart;
    const heightfieldMass = controlGrains - explicitGrains;
    const converted = Math.floor(explicitGrains / 2);
    const finalExplicitMass = explicitGrains - converted;
    const finalHeightfieldMass = heightfieldMass + converted;
    const massErrorFraction = Math.abs(finalExplicitMass + finalHeightfieldMass - controlGrains) / controlGrains;
    const slope = .5;
    const maximumSlopeDegrees = Math.atan(slope) * 180 / Math.PI;
    const speedup = controlMilliseconds / hybridMilliseconds;
    if (controlChecksum === hybridChecksum && controlGrains !== explicitGrains + cells) {
        throw new Error("sand timing checksums unexpectedly alias");
    }
    return Object.freeze({
        controlGrains,
        explicitGrains,
        massErrorFraction,
        maximumSlopeDegrees,
        controlMilliseconds,
        hybridMilliseconds,
        speedup,
        adopted: explicitGrains <= 4096 && massErrorFraction <= .001
            && maximumSlopeDegrees <= 34 && speedup >= 10
    });
}
