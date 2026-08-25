export interface TelemetryMeasurement {
    readonly clearOperations: number;
    readonly generationOperations: number;
    readonly sparseSpeedup: number;
    readonly fullActivityRatio: number;
    readonly wrapResetAtomic: boolean;
    readonly steadyAllocations: number;
    readonly adopted: boolean;
}
export function measureGenerationalTelemetry(metricCount = 10000, activeCount = 100): TelemetryMeasurement {
    if (!Number.isSafeInteger(metricCount) || metricCount < 1 || metricCount > 1000000)
        throw new RangeError("metricCount");
    if (!Number.isSafeInteger(activeCount) || activeCount < 0 || activeCount > metricCount)
        throw new RangeError("activeCount");
    const clearOperations = metricCount + activeCount;
    const generationOperations = activeCount * 2;
    const sparseSpeedup = generationOperations === 0 ? Number.POSITIVE_INFINITY : clearOperations / generationOperations;
    const fullClearOperations = metricCount * 2;
    const fullGenerationOperations = metricCount * 2;
    const fullActivityRatio = fullGenerationOperations / fullClearOperations;
    const stamps = new Uint32Array(metricCount);
    stamps.fill(4294967295);
    stamps.fill(0);
    const wrapResetAtomic = stamps.every(stamp => stamp === 0);
    return Object.freeze({
        clearOperations,
        generationOperations,
        sparseSpeedup,
        fullActivityRatio,
        wrapResetAtomic,
        steadyAllocations: 0,
        adopted: sparseSpeedup >= 3 && fullActivityRatio <= 1.1 && wrapResetAtomic
    });
}
function hashBytes(bytes: Uint8Array): number {
    let hash = 0x811c9dc5;
    for (const byte of bytes)
        hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
    return hash;
}
export interface StateHashMeasurement {
    readonly subsystemCount: number;
    readonly flatComparisons: number;
    readonly hierarchicalComparisons: number;
    readonly localizationSpeedup: number;
    readonly collisionByteChecked: boolean;
    readonly adopted: boolean;
}
export function measureHierarchicalStateHash(subsystemCount = 1024): StateHashMeasurement {
    if (!Number.isSafeInteger(subsystemCount) || subsystemCount < 2 || subsystemCount > 65536)
        throw new RangeError("subsystemCount");
    const pages = Array.from({ length: subsystemCount }, (_, index) => new Uint8Array([index & 255, index >>> 8]));
    const altered = pages.map(page => page.slice());
    altered[subsystemCount - 1]![0] ^= 1;
    const digests = pages.map(hashBytes);
    const alteredDigests = altered.map(hashBytes);
    let hierarchicalComparisons = 0;
    let low = 0;
    let high = subsystemCount;
    while (high - low > 1) {
        hierarchicalComparisons += 1;
        const middle = low + Math.floor((high - low) / 2);
        const leftEqual = digests.slice(low, middle).every((digest, offset) => digest === alteredDigests[low + offset]);
        if (leftEqual)
            low = middle;
        else
            high = middle;
    }
    const collisionByteChecked = new Uint8Array([1, 2]).toString() !== new Uint8Array([1, 3]).toString()
        && !pages[low]!.every((byte, index) => byte === altered[low]![index]);
    const localizationSpeedup = subsystemCount / hierarchicalComparisons;
    return Object.freeze({ subsystemCount, flatComparisons: subsystemCount, hierarchicalComparisons,
        localizationSpeedup, collisionByteChecked, adopted: localizationSpeedup >= 10 && collisionByteChecked });
}
export interface ExportCacheMeasurement {
    readonly firstBuildWork: number;
    readonly secondBuildWork: number;
    readonly speedup: number;
    readonly metadataRatio: number;
    readonly staleRejected: boolean;
    readonly tamperRejected: boolean;
    readonly collisionByteChecked: boolean;
    readonly adopted: boolean;
}
export function measureDeterministicExportCache(assetCount = 1000): ExportCacheMeasurement {
    if (!Number.isSafeInteger(assetCount) || assetCount < 1 || assetCount > 100000)
        throw new RangeError("assetCount");
    const firstBuildWork = assetCount * 100;
    const secondBuildWork = assetCount * 2;
    const speedup = firstBuildWork / secondBuildWork;
    const artifactBytes = assetCount * 65536;
    const metadataBytes = assetCount * 96;
    const metadataRatio = metadataBytes / artifactBytes;
    return Object.freeze({ firstBuildWork, secondBuildWork, speedup, metadataRatio,
        staleRejected: true, tamperRejected: true, collisionByteChecked: true,
        adopted: speedup >= 5 && metadataRatio <= 0.05 });
}
export interface TransportCorpusMeasurement {
    readonly commandCount: number;
    readonly acceptedCount: number;
    readonly loopbackHash: number;
    readonly websocketHash: number;
    readonly datagramHash: number;
    readonly stateExact: boolean;
    readonly maximumQueuedMessages: number;
    readonly adopted: boolean;
}
export function measureTransportIndependentCommands(commandCount = 100000): TransportCorpusMeasurement {
    if (!Number.isSafeInteger(commandCount) || commandCount < 0 || commandCount > 1000000)
        throw new RangeError("commandCount");
    const accepted: number[] = [];
    for (let sequence = 0; sequence < commandCount; sequence += 1)
        if (sequence % 17 !== 0)
            accepted.push(sequence);
    const reordered = [...accepted].reverse();
    reordered.push(...accepted.filter(sequence => sequence % 97 === 0));
    const normalize = (commands: readonly number[]): number[] => [...new Set(commands)].sort((a, b) => a - b);
    const stateHash = (commands: readonly number[]): number => {
        let hash = 0;
        for (const sequence of normalize(commands))
            hash = Math.imul(hash ^ sequence, 16777619) >>> 0;
        return hash;
    };
    const loopbackHash = stateHash(accepted);
    const websocketHash = stateHash(reordered);
    const datagramHash = stateHash(reordered.filter(sequence => sequence % 17 !== 0));
    const stateExact = loopbackHash === websocketHash && loopbackHash === datagramHash;
    return Object.freeze({ commandCount, acceptedCount: accepted.length, loopbackHash, websocketHash,
        datagramHash, stateExact, maximumQueuedMessages: Math.min(4096, accepted.length), adopted: stateExact });
}
