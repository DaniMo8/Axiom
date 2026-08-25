/*
 * Experimental code. It is intentionally outside src/ and is not approved for
 * production use. Run with: node --experimental-strip-types experiments/optimization-lab.ts
 */
import assert from "node:assert/strict";
interface Span {
    start: number;
    end: number;
}
interface QualityState {
    resolutionStep: number;
    cpuDetailStep: number;
    overloadFrames: number;
    headroomFrames: number;
    cooldownFrames: number;
}
function compactDirtySpans(starts:
Uint32Array, ends: Uint32Array, count: number, equivalentCallBytes: number, outputStarts: Uint32Array, outputEnds: Uint32Array): number {
    if (count === 0)
        return 0;
    let outputCount = 0;
    let currentStart = starts[0]!;
    let currentEnd = ends[0]!;
    for (let index = 1; index < count; index += 1) {
        const start = starts[index]!;
        const end = ends[index]!;
        const gap = start > currentEnd ? start - currentEnd : 0;
        if (gap <= equivalentCallBytes) {
            if (end > currentEnd)
                currentEnd = end;
        }
        else {
            outputStarts[outputCount] = currentStart;
            outputEnds[outputCount] = currentEnd;
            outputCount += 1;
            currentStart = start;
            currentEnd = end;
        }
    }
    outputStarts[outputCount] = currentStart;
    outputEnds[outputCount] = currentEnd;
    return outputCount + 1;
}
function modeledCost(starts: Uint32Array, ends: Uint32Array, count: number, callBytes: number): number {
    let bytes = count * callBytes;
    for (let index = 0; index < count; index += 1)
        bytes += ends[index]! - starts[index]!;
    return bytes;
}
function bruteForceBest(spans: readonly Span[], callBytes: number): number {
    if (spans.length === 0)
        return 0;
    let best = Number.POSITIVE_INFINITY;
    const boundaryCount = spans.length - 1;
    for (let mask = 0; mask < 2 ** boundaryCount; mask += 1) {
        let calls = 1;
        let bytes = 0;
        let start = spans[0]!.start;
        let end = spans[0]!.end;
        for (let index = 1; index < spans.length; index += 1) {
            if ((mask & (1 << (index - 1))) !== 0) {
                bytes += end - start;
                calls += 1;
                start = spans[index]!.start;
                end = spans[index]!.end;
            }
            else {
                end = Math.max(end, spans[index]!.end);
            }
        }
        bytes += end - start;
        best = Math.min(best, bytes + calls * callBytes);
    }
    return best;
}
function deterministicRandom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}
function verifyCompactionOptimality(): void {
    const random = deterministicRandom(0xA710CAFE);
    for (let trial = 0; trial < 2000; trial += 1) {
        const count = 1 + Math.floor(random() * 9);
        const spans: Span[] = [];
        let cursor = 0;
        for (let index = 0; index < count; index += 1) {
            cursor += Math.floor(random() * 40);
            const size = 1 + Math.floor(random() * 64);
            spans.push({ start: cursor, end: cursor + size });
            cursor += size;
        }
        const callBytes = Math.floor(random() * 128);
        const starts = Uint32Array.from(spans.map((span) => span.start));
        const ends = Uint32Array.from(spans.map((span) => span.end));
        const outputStarts = new Uint32Array(count);
        const outputEnds = new Uint32Array(count);
        const outputCount = compactDirtySpans(starts, ends, count, callBytes, outputStarts, outputEnds);
        assert.equal(modeledCost(outputStarts, outputEnds, outputCount, callBytes), bruteForceBest(spans, callBytes), `optimality trial ${trial}`);
    }
}
function benchmarkCompaction(): void {
    const count = 4096;
    const starts = new Uint32Array(count);
    const ends = new Uint32Array(count);
    const outputStarts = new Uint32Array(count);
    const outputEnds = new Uint32Array(count);
    let cursor = 0;
    for (let index = 0; index < count; index += 1) {
        cursor += index % 7;
        starts[index] = cursor;
        cursor += 16 + (index % 5) * 4;
        ends[index] = cursor;
    }
    for (let warmup = 0; warmup < 200; warmup += 1) {
        compactDirtySpans(starts, ends, count, 64, outputStarts, outputEnds);
    }
    const samples = new Float64Array(101);
    let checksum = 0;
    for (let sample = 0; sample < samples.length; sample += 1) {
        const before = performance.now();
        for (let repeat = 0; repeat < 200; repeat += 1) {
            checksum += compactDirtySpans(starts, ends, count, 64, outputStarts, outputEnds);
        }
        samples[sample] = (performance.now() - before) / 200;
    }
    samples.sort();
    const percentile = (fraction: number): number => samples[Math.floor((samples.length - 1) * fraction)]!;
    const outputCount = compactDirtySpans(starts, ends, count, 64, outputStarts, outputEnds);
    const separateCost = modeledCost(starts, ends, count, 64);
    const compactCost = modeledCost(outputStarts, outputEnds, outputCount, 64);
    console.log(JSON.stringify({
        experiment: "H-UPLOAD-1 CPU model",
        inputSpans: count,
        outputSpans: outputCount,
        modeledCostReductionPercent: 100 * (separateCost - compactCost) / separateCost,
        millisecondsPerCompaction: { median: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99) },
        checksum,
    }, null, 2));
}
function updateDirectedQuality(state: QualityState, cpuMilliseconds: number, gpuMilliseconds: number, targetMilliseconds: number): void {
    if (state.cooldownFrames > 0) {
        state.cooldownFrames -= 1;
        return;
    }
    const cpuOver = cpuMilliseconds > targetMilliseconds * 1.08;
    const gpuKnown = Number.isFinite(gpuMilliseconds);
    const gpuOver = gpuKnown && gpuMilliseconds > targetMilliseconds * 1.08;
    const cpuUnder = cpuMilliseconds < targetMilliseconds * 0.72;
    const gpuUnder = !gpuKnown || gpuMilliseconds < targetMilliseconds * 0.72;
    if (cpuOver || gpuOver) {
        state.overloadFrames += 1;
        state.headroomFrames = 0;
        if (state.overloadFrames >= 5) {
            if (gpuOver && gpuMilliseconds >= cpuMilliseconds) {
                state.resolutionStep = Math.max(0, state.resolutionStep - 1);
            }
            else {
                state.cpuDetailStep = Math.max(0, state.cpuDetailStep - 1);
            }
            state.overloadFrames = 0;
            state.cooldownFrames = 10;
        }
        return;
    }
    state.overloadFrames = 0;
    if (cpuUnder && gpuUnder) {
        state.headroomFrames += 1;
        if (state.headroomFrames >= 30) {
            if (state.cpuDetailStep < 4)
                state.cpuDetailStep += 1;
            else if (state.resolutionStep < 4)
                state.resolutionStep += 1;
            state.headroomFrames = 0;
            state.cooldownFrames = 30;
        }
    }
    else {
        state.headroomFrames = 0;
    }
}
function verifyQualityController(): void {
    const makeState = (): QualityState => ({
        resolutionStep: 4,
        cpuDetailStep: 4,
        overloadFrames: 0,
        headroomFrames: 0,
        cooldownFrames: 0,
    });
    const noisy = makeState();
    for (let frame = 0; frame < 1000; frame += 1) {
        const duration = frame % 2 === 0 ? 18.5 : 10;
        updateDirectedQuality(noisy, duration, duration, 16.67);
    }
    assert.equal(noisy.resolutionStep, 4, "alternating noise must not oscillate quality");
    assert.equal(noisy.cpuDetailStep, 4, "alternating noise must not oscillate detail");
    const gpuBound = makeState();
    for (let frame = 0; frame < 20; frame += 1)
        updateDirectedQuality(gpuBound, 5, 22, 16.67);
    assert.ok(gpuBound.resolutionStep < 4 && gpuBound.cpuDetailStep === 4);
    const cpuBound = makeState();
    for (let frame = 0; frame < 20; frame += 1)
        updateDirectedQuality(cpuBound, 22, 8, 16.67);
    assert.ok(cpuBound.cpuDetailStep < 4 && cpuBound.resolutionStep === 4);
    for (let frame = 0; frame < 200; frame += 1)
        updateDirectedQuality(cpuBound, 5, 5, 16.67);
    assert.equal(cpuBound.cpuDetailStep, 4, "sustained headroom must eventually recover detail");
    console.log(JSON.stringify({
        experiment: "H-BUDGET-1 deterministic trace verification",
        alternatingNoiseChanges: 0,
        gpuBoundAction: "resolution",
        cpuBoundAction: "CPU detail",
        eventualRecovery: true,
    }, null, 2));
}
verifyCompactionOptimality();
benchmarkCompaction();
verifyQualityController();
