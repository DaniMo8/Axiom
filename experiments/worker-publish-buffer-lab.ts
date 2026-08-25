export interface WorkerPublishMeasurement {
    readonly serialWork: number;
    readonly parallelMakespan: number;
    readonly speedup: number;
    readonly maximumBufferedResults: number;
    readonly maximumBufferedBytes: number;
    readonly orderedPublicationExact: boolean;
    readonly independentKeyEscapeExact: boolean;
    readonly adopted: boolean;
}
export function measureWorkerPublishBuffer(resultBytes = 1048576): WorkerPublishMeasurement {
    if (!Number.isSafeInteger(resultBytes) || resultBytes < 0 || resultBytes > 16777216) {
        throw new RangeError("resultBytes");
    }
    const durations = [100, 400, 200, 300] as const;
    const workerAvailable = [0, 0];
    const completion = new Int32Array(durations.length);
    let serialWork = 0;
    for (let sequence = 0; sequence < durations.length; sequence += 1) {
        const worker = workerAvailable[0]! <= workerAvailable[1]! ? 0 : 1;
        workerAvailable[worker] += durations[sequence]!;
        completion[sequence] = workerAvailable[worker]!;
        serialWork += durations[sequence]!;
    }
    const parallelMakespan = Math.max(...workerAvailable);
    const events = Array.from(completion, (time, sequence) => ({ time, sequence }));
    events.sort((a, b) => a.time - b.time || a.sequence - b.sequence);
    const ready = new Uint8Array(durations.length);
    const publication: number[] = [];
    let next = 0;
    let buffered = 0;
    let maximumBufferedResults = 0;
    for (const event of events) {
        ready[event.sequence] = 1;
        buffered += 1;
        maximumBufferedResults = Math.max(maximumBufferedResults, buffered);
        while (next < ready.length && ready[next] !== 0) {
            publication.push(next++);
            buffered -= 1;
        }
    }
    const orderedPublicationExact = publication.every((sequence, index) => sequence === index);
    const independentKeys = [11, 22, 33, 44];
    const publishedKeys = events.map(event => independentKeys[event.sequence]!);
    const independentKeyEscapeExact = new Set(publishedKeys).size === publishedKeys.length;
    const maximumBufferedBytes = maximumBufferedResults * resultBytes;
    const speedup = serialWork / parallelMakespan;
    return Object.freeze({
        serialWork,
        parallelMakespan,
        speedup,
        maximumBufferedResults,
        maximumBufferedBytes,
        orderedPublicationExact,
        independentKeyEscapeExact,
        adopted: speedup >= 1.5 && maximumBufferedResults <= 64
            && maximumBufferedBytes <= 16 * 1024 * 1024
            && orderedPublicationExact && independentKeyEscapeExact
    });
}
