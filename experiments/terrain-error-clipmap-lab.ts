export interface TerrainClipmapMeasurement {
    readonly blockCount: number;
    readonly controlTriangles: number;
    readonly errorDrivenTriangles: number;
    readonly triangleReduction: number;
    readonly maximumInactivePixels: number;
    readonly p95Milliseconds: number;
    readonly hysteresisToggles: number;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function percentile95(samples: Float64Array): number {
    samples.sort();
    return samples[Math.ceil(samples.length * .95) - 1]!;
}
function traverseErrorBlocks(distance: Float32Array, error: Float32Array): readonly [
    number,
    number
] {
    let active = 0;
    let maximumInactivePixels = 0;
    for (let block = 0; block < distance.length; block += 1) {
        const projected = error[block]! * 800 / distance[block]!;
        if (projected > 1)
            active += 1;
        else
            maximumInactivePixels = Math.max(maximumInactivePixels, projected);
    }
    return [active, maximumInactivePixels];
}
export function measureTerrainClipmap(blockCount = 4096): TerrainClipmapMeasurement {
    if (!Number.isSafeInteger(blockCount) || blockCount < 1 || blockCount > 65536) {
        throw new RangeError("blockCount");
    }
    const distance = new Float32Array(blockCount);
    const error = new Float32Array(blockCount);
    let controlActive = 0;
    for (let block = 0; block < blockCount; block += 1) {
        distance[block] = 50 + (Math.imul(block, 7919) >>> 0) % 1951;
        error[block] = block % 5 === 0 ? 2 : .1;
        if (distance[block]! < 1600)
            controlActive += 1;
    }
    traverseErrorBlocks(distance, error);
    const timings = new Float64Array(1000);
    let errorActive = 0;
    let maximumInactivePixels = 0;
    for (let sample = 0; sample < timings.length; sample += 1) {
        const start = nowMilliseconds();
        const result = traverseErrorBlocks(distance, error);
        timings[sample] = nowMilliseconds() - start;
        errorActive = result[0];
        maximumInactivePixels = result[1];
    }
    let hysteresisActive = false;
    let hysteresisToggles = 0;
    for (let frame = 0; frame < 10000; frame += 1) {
        const projected = frame % 2 === 0 ? .95 : 1.05;
        const next: boolean = hysteresisActive ? projected >= .9 : projected > 1.1;
        if (next !== hysteresisActive)
            hysteresisToggles += 1;
        hysteresisActive = next;
    }
    const trianglesPerBlock = 128;
    const controlTriangles = controlActive * trianglesPerBlock;
    const errorDrivenTriangles = errorActive * trianglesPerBlock;
    const triangleReduction = 1 - errorDrivenTriangles / controlTriangles;
    const p95Milliseconds = percentile95(timings);
    return Object.freeze({
        blockCount,
        controlTriangles,
        errorDrivenTriangles,
        triangleReduction,
        maximumInactivePixels,
        p95Milliseconds,
        hysteresisToggles,
        adopted: triangleReduction >= .3 && maximumInactivePixels <= 1
            && p95Milliseconds <= .5 && hysteresisToggles === 0
    });
}
