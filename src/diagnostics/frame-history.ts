export interface FrameHistory {
    readonly samples: Float32Array;
    readonly scratch: Float32Array;
    cursor: number;
    count: number;
}
/** AX-DIA-000 */
export function createFrameHistory(capacity: number): FrameHistory {
    if (!Number.isInteger(capacity) || capacity < 8 || capacity > 4096)
        throw new RangeError("invalid frame history capacity");
    return { samples: new Float32Array(capacity), scratch: new Float32Array(capacity), cursor: 0, count: 0 };
}
/** AX-DIA-001 */
export function recordFrameSample(history: FrameHistory, milliseconds: number): number {
    if (!Number.isFinite(milliseconds) || milliseconds < 0 || milliseconds > 60000)
        throw new RangeError("invalid frame sample");
    history.samples[history.cursor] = milliseconds;
    history.cursor = (history.cursor + 1) % history.samples.length;
    if (history.count < history.samples.length)
        history.count += 1;
    return history.count;
}
/** AX-DIA-002 */
export function calculateFrameStatistics(history: FrameHistory, output: Float32Array): Float32Array {
    if (output.length < 4 || history.samples.length !== history.scratch.length || history.count < 0 || history.count > history.samples.length) {
        throw new RangeError("invalid frame statistics storage");
    }
    if (history.count === 0) {
        output.fill(0, 0, 4);
        return output;
    }
    for (let index = 0; index < history.count; index += 1)
        history.scratch[index] = history.samples[index]!;
    for (let index = 1; index < history.count; index += 1) {
        const value = history.scratch[index]!;
        let insertion = index - 1;
        while (insertion >= 0 && history.scratch[insertion]! > value) {
            history.scratch[insertion + 1] = history.scratch[insertion]!;
            insertion -= 1;
        }
        history.scratch[insertion + 1] = value;
    }
    const last = history.count - 1;
    output[0] = history.scratch[Math.floor(last * 0.5)]!;
    output[1] = history.scratch[Math.floor(last * 0.95)]!;
    output[2] = history.scratch[Math.floor(last * 0.99)]!;
    output[3] = history.scratch[last]!;
    return output;
}
