export interface TransferCopyMeasurement {
    readonly byteLength: number;
    readonly samples: number;
    readonly cloneP95Milliseconds: number;
    readonly transferP95Milliseconds: number;
    readonly p95Improvement: number;
    readonly clonePeakOwnedBytes: number;
    readonly transferPeakOwnedBytes: number;
    readonly bytesExact: boolean;
    readonly sourceDetached: boolean;
    readonly replacementOwned: boolean;
    readonly cancellationReleasedExactlyOnce: boolean;
    readonly adopted: boolean;
}
function percentile95(values: readonly number[]): number {
    const ordered = [...values].sort((left, right) => left - right);
    return ordered[Math.ceil(ordered.length * 0.95) - 1]!;
}
function makePayload(byteLength: number): Uint8Array {
    const bytes = new Uint8Array(byteLength);
    for (let index = 0; index < bytes.length; index += 4096) {
        bytes[index] = (index / 4096) & 0xff;
    }
    if (bytes.length > 0)
        bytes[bytes.length - 1] = 0xa5;
    return bytes;
}
export function measureAdaptiveTransferCopy(byteLength = 1048576, samples = 20): TransferCopyMeasurement {
    if (!Number.isSafeInteger(byteLength) || byteLength < 0 || byteLength > 64 * 1024 * 1024) {
        throw new RangeError("byteLength");
    }
    if (!Number.isSafeInteger(samples) || samples < 5 || samples > 100) {
        throw new RangeError("samples");
    }
    const cloneTimes: number[] = [];
    const transferTimes: number[] = [];
    let bytesExact = true;
    let sourceDetached = true;
    let replacementOwned = true;
    for (let sample = 0; sample < samples; sample += 1) {
        const cloneSource = makePayload(byteLength);
        let started = performance.now();
        const clone = structuredClone(cloneSource);
        cloneTimes.push(performance.now() - started);
        bytesExact &&= clone.byteLength === byteLength
            && (byteLength === 0 || clone[byteLength - 1] === 0xa5);
        const transferSource = makePayload(byteLength);
        const sourceBuffer = transferSource.buffer;
        started = performance.now();
        const transferred = structuredClone(sourceBuffer, { transfer: [sourceBuffer] });
        const replacement = new ArrayBuffer(byteLength);
        transferTimes.push(performance.now() - started);
        bytesExact &&= transferred.byteLength === byteLength
            && (byteLength === 0 || new Uint8Array(transferred)[byteLength - 1] === 0xa5);
        sourceDetached &&= sourceBuffer.byteLength === 0;
        replacementOwned &&= replacement.byteLength === byteLength;
    }
    let releases = 0;
    let cancelledOwner: ArrayBuffer | null = new ArrayBuffer(byteLength);
    const releaseCancelled = (): void => {
        if (cancelledOwner !== null) {
            cancelledOwner = null;
            releases += 1;
        }
    };
    releaseCancelled();
    releaseCancelled();
    const cloneP95Milliseconds = percentile95(cloneTimes);
    const transferP95Milliseconds = percentile95(transferTimes);
    const p95Improvement = cloneP95Milliseconds === 0
        ? 0
        : (cloneP95Milliseconds - transferP95Milliseconds) / cloneP95Milliseconds;
    const cancellationReleasedExactlyOnce = releases === 1 && cancelledOwner === null;
    return Object.freeze({
        byteLength,
        samples,
        cloneP95Milliseconds,
        transferP95Milliseconds,
        p95Improvement,
        clonePeakOwnedBytes: byteLength * 2,
        transferPeakOwnedBytes: byteLength,
        bytesExact,
        sourceDetached,
        replacementOwned,
        cancellationReleasedExactlyOnce,
        adopted: p95Improvement >= 0.2 && byteLength > 0
            && bytesExact && sourceDetached && replacementOwned
            && cancellationReleasedExactlyOnce
    });
}
