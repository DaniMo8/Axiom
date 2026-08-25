export interface ShadowSchedulerMeasurement {
    readonly frameCount: number;
    readonly controlUpdates: number;
    readonly scheduledUpdates: number;
    readonly gpuReduction: number;
    readonly maximumDynamicLatency: number;
    readonly maximumEdgeErrorPixels: number;
    readonly nearCascadeMisses: number;
    readonly adopted: boolean;
}
export function measureShadowValueScheduler(frameCount = 2000): ShadowSchedulerMeasurement {
    if (!Number.isSafeInteger(frameCount) || frameCount < 1 || frameCount > 100000) {
        throw new RangeError("frameCount");
    }
    const lastUpdate = new Int32Array(3);
    const pendingChange = new Float64Array(3);
    lastUpdate.fill(-1);
    const maximumAges = [1, 4, 12] as const;
    let scheduledUpdates = 0;
    let maximumDynamicLatency = 0;
    let maximumEdgeErrorPixels = 0;
    let nearCascadeMisses = 0;
    for (let frame = 0; frame < frameCount; frame += 1) {
        for (let cascade = 0; cascade < 3; cascade += 1) {
            pendingChange[cascade] += Math.abs(Math.sin((frame + cascade * 17) * .031))
                * (.03 / (cascade + 1));
            const age = frame - lastUpdate[cascade]!;
            const update = frame === 0 || cascade === 0 || age >= maximumAges[cascade]!
                || pendingChange[cascade]! >= .5;
            if (update) {
                scheduledUpdates += 1;
                maximumDynamicLatency = Math.max(maximumDynamicLatency, Math.max(0, age - 1));
                maximumEdgeErrorPixels = Math.max(maximumEdgeErrorPixels, pendingChange[cascade]!);
                pendingChange[cascade] = 0;
                lastUpdate[cascade] = frame;
            }
            else if (cascade === 0)
                nearCascadeMisses += 1;
        }
    }
    const controlUpdates = frameCount * 3;
    const gpuReduction = 1 - scheduledUpdates / controlUpdates;
    return Object.freeze({
        frameCount,
        controlUpdates,
        scheduledUpdates,
        gpuReduction,
        maximumDynamicLatency,
        maximumEdgeErrorPixels,
        nearCascadeMisses,
        adopted: gpuReduction >= .4 && maximumDynamicLatency <= 11
            && maximumEdgeErrorPixels <= .55 && nearCascadeMisses === 0
    });
}
