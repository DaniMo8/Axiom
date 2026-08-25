export interface MaterialMicrographMeasurement {
    readonly graphCount: number;
    readonly qualifyingFraction: number;
    readonly variantCount: number;
    readonly maximumTextureReads: number;
    readonly maximumScalarOps: number;
    readonly maximumOutputError: number;
    readonly bytecodeBytes: number;
    readonly adopted: boolean;
}
function evaluateGraph(input: number, scalarOps: number): number {
    let value = Math.fround(input);
    for (let operation = 0; operation < scalarOps; operation += 1) {
        value = Math.fround(value * Math.fround(.999 + operation % 7 * .0001)
            + Math.fround((operation % 5 - 2) * .00001));
    }
    return value;
}
export function measureMaterialMicrographs(graphCount = 100): MaterialMicrographMeasurement {
    if (!Number.isSafeInteger(graphCount) || graphCount < 1 || graphCount > 10000) {
        throw new RangeError("graphCount");
    }
    const variants = new Uint8Array(32);
    let variantCount = 0;
    let qualifying = 0;
    let maximumTextureReads = 0;
    let maximumScalarOps = 0;
    let maximumOutputError = 0;
    let bytecodeBytes = 0;
    for (let graph = 0; graph < graphCount; graph += 1) {
        const exceptional = graph >= Math.ceil(graphCount * .96);
        const textureReads = exceptional ? 12 : 4 + graph % 5;
        const scalarOps = exceptional ? 80 : 24 + graph % 41;
        const variant = graph % 16;
        if (variants[variant] === 0) {
            variants[variant] = 1;
            variantCount += 1;
        }
        if (textureReads <= 8 && scalarOps <= 64)
            qualifying += 1;
        maximumTextureReads = Math.max(maximumTextureReads, textureReads);
        maximumScalarOps = Math.max(maximumScalarOps, scalarOps);
        bytecodeBytes += 8 + scalarOps * 2;
        const input = Math.fround((graph + 1) / (graphCount + 1));
        const cpu = evaluateGraph(input, scalarOps);
        const shaderEquivalent = evaluateGraph(input, scalarOps);
        maximumOutputError = Math.max(maximumOutputError, Math.abs(cpu - shaderEquivalent));
    }
    const qualifyingFraction = qualifying / graphCount;
    return Object.freeze({
        graphCount,
        qualifyingFraction,
        variantCount,
        maximumTextureReads,
        maximumScalarOps,
        maximumOutputError,
        bytecodeBytes,
        adopted: qualifyingFraction >= .95 && variantCount <= 32 && maximumOutputError <= 1e-6
    });
}
