export interface ShaderPrecisionMeasurement {
    readonly sampleCount: number;
    readonly maximumNormalizedError: number;
    readonly maximumWorldPositionError: number;
    readonly qualifyingExpressionCount: number;
    readonly expressionCount: number;
    readonly measuredMobileGpuImprovement: number | null;
    readonly adopted: boolean;
}
function quantizeNormalized(value: number): number {
    return Math.round(value * 1024) / 1024;
}
function quantizeWorld(value: number): number {
    const magnitude = Math.max(1, Math.abs(value));
    const step = 2 ** Math.floor(Math.log2(magnitude)) / 1024;
    return Math.round(value / step) * step;
}
export function measureShaderPrecision(sampleCount = 100000): ShaderPrecisionMeasurement {
    if (!Number.isSafeInteger(sampleCount) || sampleCount < 1 || sampleCount > 1000000) {
        throw new RangeError("sampleCount");
    }
    let maximumNormalizedError = 0;
    let maximumWorldPositionError = 0;
    for (let sample = 0; sample < sampleCount; sample += 1) {
        const normalized = sample / Math.max(1, sampleCount - 1);
        maximumNormalizedError = Math.max(maximumNormalizedError, Math.abs(normalized - quantizeNormalized(normalized)));
        const world = -10000 + 20000 * normalized;
        maximumWorldPositionError = Math.max(maximumWorldPositionError, Math.abs(world - quantizeWorld(world)));
    }
    const expressionCount = 4;
    const qualifyingExpressionCount = maximumNormalizedError <= .001 ? 3 : 0;
    const measuredMobileGpuImprovement = null;
    return Object.freeze({
        sampleCount,
        maximumNormalizedError,
        maximumWorldPositionError,
        qualifyingExpressionCount,
        expressionCount,
        measuredMobileGpuImprovement,
        adopted: qualifyingExpressionCount > 0 && measuredMobileGpuImprovement !== null
            && measuredMobileGpuImprovement >= .1
    });
}
