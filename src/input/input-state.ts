export interface InputState {
    readonly current: Uint8Array;
    readonly previous: Uint8Array;
    readonly axes: Float32Array;
    lastTick: number;
}
export interface InputSnapshot {
    readonly down: Uint8Array;
    readonly pressed: Uint8Array;
    readonly released: Uint8Array;
    readonly axes: Float32Array;
    tick: number;
}
/** AX-INP-001 */
export function createInputState(actionCount: number, axisCount: number): InputState {
    if (!Number.isInteger(actionCount) || actionCount < 1 || actionCount > 256 || !Number.isInteger(axisCount) || axisCount < 0 || axisCount > 32)
        throw new RangeError("input state dimensions are invalid");
    return { current: new Uint8Array(actionCount), previous: new Uint8Array(actionCount), axes: new Float32Array(axisCount), lastTick: -1 };
}
/** AX-INP-002 */
export function setInputAction(state: InputState, action: number, down: boolean): void {
    if (!Number
        .isInteger(action) || action < 0 || action >= state.current.length || state.previous.length !== state.current.length || typeof down !== "boolean")
        throw new RangeError("input action is invalid");
    state.current[action] = down ? 1 : 0;
}
/** AX-INP-003 */
export function setInputAxis(state: InputState, axis: number, value: number): void {
    if (!Number.isInteger(axis) || axis < 0 || axis >= state.axes.length || !Number.isFinite(value) || value < -1 || value > 1)
        throw new RangeError("input axis is invalid");
    state.axes[axis] = Math.abs(value) < 1e-6 ? 0 : value;
}
/** AX-INP-004 */
export function writeInputSnapshot(state: InputState, output: InputSnapshot, tick: number): void {
    const count = state.current.length;
    if (state.previous.length !== count || output.down.length !== count || output.pressed.length !== count
        || output.released.length !== count || output.axes.length !== state.axes.length || !Number.isSafeInteger(tick) || tick < 0 || tick <= state.lastTick)
        throw new RangeError("input snapshot storage or tick is invalid");
    for (let i = 0; i < count; i += 1) {
        const current = state.current[i]!, previous = state.previous[i]!;
        if (current > 1 || previous > 1)
            throw new RangeError("input action storage is invalid");
    }
    for (const value of state.axes)
        if (!Number.isFinite(value) || value < -1 || value > 1)
            throw new RangeError("input axis storage is invalid");
    for (let i = 0; i < count; i += 1) {
        const current = state.current[i]!, previous = state.previous[i]!;
        output.down[i] = current;
        output.pressed[i] = current !== 0 && previous === 0 ? 1 : 0;
        output.released[i] = current === 0 && previous !== 0 ? 1 : 0;
        state.previous[i] = current;
    }
    output.axes.set(state.axes);
    output.tick = tick;
    state.lastTick = tick;
}
