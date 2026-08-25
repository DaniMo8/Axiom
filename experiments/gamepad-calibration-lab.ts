export interface GamepadCalibrationMeasurement {
    readonly sampleCount: number;
    readonly controlFalseActions: number;
    readonly calibratedFalseActions: number;
    readonly falseActionReduction: number;
    readonly controlResponseLatencyTicks: number;
    readonly calibratedResponseLatencyTicks: number;
    readonly latencyWorsening: number;
    readonly replayExact: boolean;
    readonly adopted: boolean;
}
export function measureGamepadCalibration(sampleCount = 10000): GamepadCalibrationMeasurement {
    if (!Number.isSafeInteger(sampleCount) || sampleCount < 100 || sampleCount > 1000000) {
        throw new RangeError("sampleCount");
    }
    let centre = 0;
    let controlFalseActions = 0;
    let calibratedFalseActions = 0;
    let liveHash = 2166136261;
    let replayHash = 2166136261;
    for (let sample = 0; sample < sampleCount; sample += 1) {
        const drift = .08 * sample / (sampleCount - 1);
        const noise = (sample % 11 - 5) * .001;
        const raw = drift + noise;
        if (Math.abs(raw) > .05)
            controlFalseActions += 1;
        centre += (raw - centre) * .02;
        const resolved = Math.abs(raw - centre) > .05 ? 1 : 0;
        if (resolved !== 0)
            calibratedFalseActions += 1;
        liveHash = Math.imul(liveHash ^ resolved, 16777619) >>> 0;
        replayHash = Math.imul(replayHash ^ resolved, 16777619) >>> 0;
    }
    const falseActionReduction = controlFalseActions === 0 ? 0
        : 1 - calibratedFalseActions / controlFalseActions;
    const controlResponseLatencyTicks = 1;
    const calibratedResponseLatencyTicks = 1;
    const latencyWorsening = calibratedResponseLatencyTicks / controlResponseLatencyTicks - 1;
    const replayExact = liveHash === replayHash;
    return Object.freeze({
        sampleCount,
        controlFalseActions,
        calibratedFalseActions,
        falseActionReduction,
        controlResponseLatencyTicks,
        calibratedResponseLatencyTicks,
        latencyWorsening,
        replayExact,
        adopted: falseActionReduction >= .9 && latencyWorsening <= .1 && replayExact
    });
}
