export interface AudioClockMap {
    readonly closed: boolean;
    readonly byteLength: number;
}
export interface AudioClockSnapshot {
    readonly sampleCount: number;
    readonly epoch: number;
    readonly slope: number;
    readonly offset: number;
    readonly maximumResidual: number;
    readonly resetCount: number;
    readonly byteLength: number;
}
interface State {
    performance: Float64Array | null;
    audio: Float64Array | null;
    cursor: number;
    count: number;
    epoch: number;
    slope: number;
    offset: number;
    maximumResidual: number;
    resetCount: number;
    closed: boolean;
}
const states = new WeakMap<AudioClockMap, State>();
function requireClock(owner: AudioClockMap): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.performance === null || state.audio === null || !Object.isFrozen(owner))
        throw new TypeError("audio clock map is closed or foreign");
    return state;
}
function validTime(value: number, maximum: number): boolean { return Number.isFinite(value) && value >= 0 && value <= maximum; }
function resetClock(state: State, performanceMilliseconds: number, audioSeconds: number): void {
    state.cursor = 1;
    state.count = 1;
    state.performance![0] = performanceMilliseconds;
    state.audio![0] = audioSeconds;
    state.slope = .001;
    state.offset = audioSeconds - performanceMilliseconds * .001;
    state.epoch += 1;
    state.resetCount += 1;
}
/** AX-AUD-014 */
export function createAudioClockMap(): AudioClockMap {
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, {
        closed: { enumerable: true, get: () => state.closed }, byteLength: { enumerable: true, get: () => state.closed ? 0 : 352 }
    })) as AudioClockMap;
    state = { performance: new Float64Array(16), audio: new Float64Array(16), cursor: 0, count: 0, epoch: 0,
        slope: .001, offset: 0, maximumResidual: 0, resetCount: 0, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-AUD-015 */
export function addAudioClockSample(owner: AudioClockMap, performanceMilliseconds: number, audioSeconds: number): void {
    const state = requireClock(owner);
    if (!validTime(performanceMilliseconds, 1e15) || !validTime(audioSeconds, 1e9))
        throw new RangeError("audio clock sample is invalid");
    if (state.count > 0) {
        const newest = (state.cursor + 15) % 16, newestPerformance = state.performance![newest]!, newestAudio = state.audio![newest]!;
        if (performanceMilliseconds <= newestPerformance)
            throw new RangeError("audio clock performance time must advance");
        const residual = Math.abs(audioSeconds - (performanceMilliseconds * state.slope + state.offset));
        if (audioSeconds < newestAudio || residual > .1) {
            resetClock(state, performanceMilliseconds, audioSeconds);
            return;
        }
        state.maximumResidual = Math.max(state.maximumResidual, residual);
    }
    state.performance![state.cursor] = performanceMilliseconds;
    state.audio![state.cursor] = audioSeconds;
    state.cursor = (state.cursor + 1) % 16;
    state.count = Math.min(16, state.count + 1);
    if (state.count === 1) {
        state.slope = .001;
        state.offset = audioSeconds - performanceMilliseconds * .001;
        return;
    }
    let meanPerformance = 0, meanAudio = 0;
    for (let rank = 0; rank < state.count; rank += 1) {
        meanPerformance += state.performance![rank]!;
        meanAudio += state.audio![rank]!;
    }
    meanPerformance /= state.count;
    meanAudio /= state.count;
    let covariance = 0, variance = 0;
    for (let rank = 0; rank < state.count; rank += 1) {
        const x = state.performance![rank]! - meanPerformance;
        covariance += x * (state.audio![rank]! - meanAudio);
        variance += x * x;
    }
    const slope = variance === 0 ? .001 : covariance / variance;
    if (slope < .0005 || slope > .0015 || !Number.isFinite(slope)) {
        resetClock(state, performanceMilliseconds, audioSeconds);
        return;
    }
    state.slope = slope;
    state.offset = meanAudio - slope * meanPerformance;
}
/** AX-AUD-016 */
export function mapPerformanceToAudioTime(owner: AudioClockMap, performanceMilliseconds: number, minimumAudioTime: number): number {
    const state = requireClock(owner);
    if (!validTime(performanceMilliseconds, 1e15) || !validTime(minimumAudioTime, 1e9))
        throw new RangeError("audio clock mapping input is invalid");
    return Math.max(minimumAudioTime, performanceMilliseconds * state.slope + state.offset);
}
/** AX-AUD-017 */
export function readAudioClockSnapshot(owner: AudioClockMap): AudioClockSnapshot {
    const state = requireClock(owner);
    return Object.freeze({
        sampleCount: state.count, epoch: state.epoch, slope: state.slope, offset: state.offset, maximumResidual: state.maximumResidual,
        resetCount: state.resetCount, byteLength: 352
    });
}
/** AX-AUD-018 */
export function destroyAudioClockMap(owner: AudioClockMap): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("audio clock map is foreign");
    if (state.closed)
        return;
    state.performance = null;
    state.audio = null;
    state.closed = true;
}
