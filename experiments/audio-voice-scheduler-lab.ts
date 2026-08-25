export interface VoiceSchedulerMeasurement {
    readonly emitterCount: number;
    readonly voiceCount: number;
    readonly protectedControl: number;
    readonly protectedScheduled: number;
    readonly qualityImprovement: number;
    readonly milliseconds: number;
    readonly reorderedExact: boolean;
    readonly adopted: boolean;
}
function nowMilliseconds(): number {
    return typeof performance === "object" ? performance.now() : Date.now();
}
function scheduleVoices(emitterCount: number, voiceCount: number, reverse: boolean): Uint8Array {
    const selectedIds = new Int32Array(voiceCount);
    const selectedScores = new Float64Array(voiceCount);
    let count = 0;
    for (let step = 0; step < emitterCount; step += 1) {
        const id = reverse ? emitterCount - 1 - step : step;
        const protectedEvent = id >= emitterCount - 16;
        const priority = id % 13;
        const distance = id + 1;
        const score = (protectedEvent ? 1000000 : 0) + priority * 1000 - distance;
        if (count < voiceCount) {
            selectedIds[count] = id;
            selectedScores[count++] = score;
            continue;
        }
        let minimum = 0;
        for (let index = 1; index < count; index += 1) {
            if (selectedScores[index]! < selectedScores[minimum]!
                || selectedScores[index] === selectedScores[minimum]
                    && selectedIds[index]! > selectedIds[minimum]!)
                minimum = index;
        }
        if (score > selectedScores[minimum]!
            || score === selectedScores[minimum] && id < selectedIds[minimum]!) {
            selectedIds[minimum] = id;
            selectedScores[minimum] = score;
        }
    }
    const selected = new Uint8Array(emitterCount);
    for (let index = 0; index < count; index += 1)
        selected[selectedIds[index]!] = 1;
    return selected;
}
export function measureVoiceScheduler(emitterCount = 1000, voiceCount = 32): VoiceSchedulerMeasurement {
    if (!Number.isSafeInteger(emitterCount) || emitterCount < 1 || emitterCount > 100000) {
        throw new RangeError("emitterCount");
    }
    if (!Number.isSafeInteger(voiceCount) || voiceCount < 1 || voiceCount > emitterCount) {
        throw new RangeError("voiceCount");
    }
    scheduleVoices(emitterCount, voiceCount, false);
    const start = nowMilliseconds();
    const selected = scheduleVoices(emitterCount, voiceCount, false);
    const milliseconds = nowMilliseconds() - start;
    const reordered = scheduleVoices(emitterCount, voiceCount, true);
    let reorderedExact = true;
    let protectedScheduled = 0;
    let protectedControl = 0;
    let scheduledValue = 0;
    let controlValue = 0;
    let totalValue = 0;
    for (let id = 0; id < emitterCount; id += 1) {
        const protectedEvent = id >= emitterCount - 16;
        const value = protectedEvent ? 100 : 1 + id % 13;
        totalValue += value;
        if (selected[id] !== reordered[id])
            reorderedExact = false;
        if (selected[id] !== 0) {
            scheduledValue += value;
            if (protectedEvent)
                protectedScheduled += 1;
        }
        if (id < voiceCount) {
            controlValue += value;
            if (protectedEvent)
                protectedControl += 1;
        }
    }
    const controlError = totalValue - controlValue;
    const scheduledError = totalValue - scheduledValue;
    const qualityImprovement = (controlError - scheduledError) / controlError;
    return Object.freeze({
        emitterCount,
        voiceCount,
        protectedControl,
        protectedScheduled,
        qualityImprovement,
        milliseconds,
        reorderedExact,
        adopted: protectedScheduled > protectedControl && qualityImprovement >= .2
            && milliseconds <= .25 && reorderedExact
    });
}
