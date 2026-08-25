import { clampFinite } from "../core/scalar.ts";
export interface FixedClock {
    readonly stepSeconds: number;
    readonly maxFrameSeconds: number;
    readonly maxSteps: number;
    previousTimestampMs: number;
    accumulatorSeconds: number;
}
/** AX-TIM-002 */
export function createFixedClock(stepSeconds: number, maxFrameSeconds: number, maxSteps: number): FixedClock {
    if (!Number.isFinite(stepSeconds) || stepSeconds <= 0 || stepSeconds > 1 || !Number
        .isFinite(maxFrameSeconds) || maxFrameSeconds < stepSeconds || maxFrameSeconds > 10 || !Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 1000)
        throw new RangeError("invalid fixed clock configuration");
    return { stepSeconds, maxFrameSeconds, maxSteps, previousTimestampMs: Number.NaN, accumulatorSeconds: 0 };
}
/** AX-TIM-001 */
export function advanceFixedClock(clock: FixedClock, timestampMs: number): number {
    if (!Number.isFinite(timestampMs) || timestampMs < 0 ||
        !Number.isFinite(clock.stepSeconds) || clock.stepSeconds <= 0 || clock.stepSeconds > 1 ||
        !Number.isFinite(clock.maxFrameSeconds) || clock.maxFrameSeconds < clock.stepSeconds || clock.maxFrameSeconds > 10 ||
        !Number.isInteger(clock.maxSteps) || clock.maxSteps < 1 || clock.maxSteps > 1000 ||
        !Number.isFinite(clock.accumulatorSeconds) || clock.accumulatorSeconds < 0 ||
        (Number.isFinite(clock.previousTimestampMs) && timestampMs < clock.previousTimestampMs)) {
        throw new RangeError("invalid fixed clock state or timestamp");
    }
    if (!Number.isFinite(clock.previousTimestampMs)) {
        clock.previousTimestampMs = timestampMs;
        return 0;
    }
    const elapsed = clampFinite((timestampMs - clock.previousTimestampMs) * 0.001, 0, clock.maxFrameSeconds);
    let total = clock.accumulatorSeconds + elapsed;
    let steps = Math.floor(total / clock.stepSeconds);
    if (steps > clock.maxSteps) {
        steps = clock.maxSteps;
        total = steps * clock.stepSeconds;
    }
    clock.previousTimestampMs = timestampMs;
    clock.accumulatorSeconds = total - steps * clock.stepSeconds;
    return steps;
}
