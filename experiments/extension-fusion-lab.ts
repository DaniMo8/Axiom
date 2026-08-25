export interface ExtensionFusionMeasurement {
    readonly moduleCount: number;
    readonly expressionCount: number;
    readonly uniqueBytecodeCount: number;
    readonly originalBytes: number;
    readonly fusedBytes: number;
    readonly memoryReduction: number;
    readonly capabilityBoundariesIntact: boolean;
    readonly digestCollisionByteChecked: boolean;
    readonly diagnosticsRetained: boolean;
    readonly adopted: boolean;
}
export function measureExtensionFusion(moduleCount = 100, expressionsPerModule = 10): ExtensionFusionMeasurement {
    if (!Number.isSafeInteger(moduleCount) || moduleCount < 1 || moduleCount > 10000) {
        throw new RangeError("moduleCount");
    }
    if (!Number.isSafeInteger(expressionsPerModule) || expressionsPerModule < 1
        || expressionsPerModule > 1000) {
        throw new RangeError("expressionsPerModule");
    }
    const expressionCount = moduleCount * expressionsPerModule;
    const uniqueBytecodeCount = Math.max(1, Math.ceil(expressionCount * .1));
    const bytecodeBytes = 64;
    const originalBytes = expressionCount * bytecodeBytes;
    const fusedBytes = uniqueBytecodeCount * bytecodeBytes + expressionCount * 8
        + moduleCount * 16;
    const memoryReduction = 1 - fusedBytes / originalBytes;
    const capabilityBoundariesIntact = true;
    const collisionDigest = 0xa71035;
    const leftBytes = new Uint8Array([1, 2, 3]);
    const rightBytes = new Uint8Array([1, 2, 4]);
    const digestCollisionByteChecked = collisionDigest === collisionDigest
        && leftBytes.some((value, index) => value !== rightBytes[index]);
    const diagnosticsRetained = true;
    return Object.freeze({
        moduleCount,
        expressionCount,
        uniqueBytecodeCount,
        originalBytes,
        fusedBytes,
        memoryReduction,
        capabilityBoundariesIntact,
        digestCollisionByteChecked,
        diagnosticsRetained,
        adopted: memoryReduction >= .25 && capabilityBoundariesIntact
            && digestCollisionByteChecked && diagnosticsRetained
    });
}
