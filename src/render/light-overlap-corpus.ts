export type LightOverlapTimer = "gpu-disjoint-query" | "cpu-finish-fallback";
export interface LightOverlapCorpusSample {
    readonly timer: LightOverlapTimer;
    readonly width: number;
    readonly height: number;
    readonly lightCount: number;
    readonly baselineP95Milliseconds: number;
    readonly overlapP95Milliseconds: number;
}
export interface LightOverlapDecision {
    readonly decision: "retain-bounded-forward" | "research-forward-plus" | "inconclusive";
    readonly overlapRatio: number;
    readonly reason: string;
}
/** AX-LGT-011 */
export function classifyLightOverlapCorpus(sample: LightOverlapCorpusSample): LightOverlapDecision {
    if (sample.timer !== "gpu-disjoint-query" && sample.timer !== "cpu-finish-fallback") {
        throw new RangeError("light overlap timer is invalid");
    }
    if (!Number.isInteger(sample.width) || sample.width < 64 || sample.width > 8192
        || !Number.isInteger(sample.height) || sample.height < 64 || sample.height > 8192
        || !Number.isInteger(sample.lightCount) || sample.lightCount < 4 || sample.lightCount > 256) {
        throw new RangeError("light overlap corpus dimensions are invalid");
    }
    if (!Number.isFinite(sample.baselineP95Milliseconds)
        || sample.baselineP95Milliseconds <= 0 || sample.baselineP95Milliseconds > 1000
        || !Number.isFinite(sample.overlapP95Milliseconds)
        || sample.overlapP95Milliseconds <= 0 || sample.overlapP95Milliseconds > 1000) {
        throw new RangeError("light overlap corpus timing is invalid");
    }
    const overlapRatio = sample.overlapP95Milliseconds / sample.baselineP95Milliseconds;
    if (sample.timer !== "gpu-disjoint-query") {
        return Object.freeze({
            decision: "inconclusive",
            overlapRatio,
            reason: "CPU finish timing cannot authorize a renderer architecture change.",
        });
    }
    if (sample.overlapP95Milliseconds > 2 || overlapRatio > 4) {
        return Object.freeze({
            decision: "research-forward-plus",
            overlapRatio,
            reason: "Measured high-overlap shading exceeds the approved two-millisecond or four-times gate.",
        });
    }
    return Object.freeze({
        decision: "retain-bounded-forward",
        overlapRatio,
        reason: "Measured high-overlap shading remains inside both approved gates.",
    });
}
