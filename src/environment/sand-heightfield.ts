export interface SandHeightfield {
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    height: Float64Array | null;
    delta: Float64Array | null;
    maximum: number;
    slope: number;
    source: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<SandHeightfield, State>();
function requireSand(owner: SandHeightfield): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.height === null
        || !Object.isFrozen(owner))
        throw new TypeError("sand heightfield is closed or foreign");
    return state;
}
/** AX-SND-001 */
export function createSandHeightfield(cellSize: number, reposeDegrees: number, maximumHeight: number): SandHeightfield {
    if (!Number.isFinite(cellSize)
        || cellSize < .125 || cellSize > 64 || !Number.isFinite(reposeDegrees) || reposeDegrees < 1 || reposeDegrees > 60 || !Number.isFinite(maximumHeight)
        || maximumHeight <= 0 || maximumHeight > 1000)
        throw new RangeError("sand heightfield definition is invalid");
    const height = new Float64Array(256), delta = new Float64Array(256);
    let state: State;
    const facade = Object.freeze(Object.defineProperties({}, { generation: { enumerable: true,
            get: () => state.generation }, byteLength: { enumerable: true, get:
            () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })), owner = facade as SandHeightfield;
    state = { height, delta, maximum: maximumHeight, slope: Math.tan(reposeDegrees * Math.PI / 180) * cellSize, source: 0,
        generation: 0, byteLength: height.byteLength + delta.byteLength, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-SND-002 */
export function addSandHeight(owner: SandHeightfield, x: number, z: number, height: number): void {
    const state = requireSand(owner), cell = z * 16 + x;
    if (!Number.isInteger(x) || x < 0 || x > 15 || !Number.isInteger(z) || z < 0 || z > 15 || !Number.isFinite(height) || height <= 0 || height > 100
        || state.height![cell]! + height > state.maximum)
        throw new RangeError("sand source is invalid");
    state.height![cell] = state.height![cell]! + height;
    state.source += height;
    state.generation += 1;
}
/** AX-SND-003 */
export function relaxSandHeightfield(owner: SandHeightfield, iterations: number): void {
    const state = requireSand(owner);
    if (!Number.isInteger(iterations)
        || iterations < 1 || iterations > 256)
        throw new RangeError("sand iteration count is invalid");
    for (let iteration = 0; iteration < iterations; iteration += 1) {
        state.delta!.fill(0);
        for (let z = 0; z < 16; z += 1)
            for (let x = 0; x < 16; x += 1) {
                const cell = z * 16 + x;
                if (x < 15)
                    stageSandPair(state, cell, cell + 1);
                if (z < 15)
                    stageSandPair(state, cell, cell + 16);
            }
        for (let cell = 0; cell < 256; cell += 1)
            state.height![cell] = Math.max(0, state.height![cell]! + state.delta![cell]!);
    }
    state.generation += 1;
}
function stageSandPair(state: State, left: number, right: number): void {
    const difference = state.height![left]! - state.height![right]!;
    if (Math.abs(difference) <= state.slope)
        return;
    const transfer = (Math.abs(difference) - state.slope) * .25, from = difference > 0 ? left : right, to = difference > 0 ? right : left;
    state.delta![from] = state.delta![from]! - transfer;
    state.delta![to] = state.delta![to]! + transfer;
}
/** AX-SND-004 */
export function writeSandHeights(owner: SandHeightfield, output: Float64Array): number {
    const state = requireSand(owner);
    if (!(output instanceof Float64Array)
        || output.length !== 256)
        throw new RangeError("sand output is invalid");
    output.set(state.height!);
    return 256;
}
/** AX-SND-005 */
export function readSandHeightfieldSnapshot(owner: SandHeightfield) {
    const state = requireSand(owner);
    let totalHeight = 0, maximumHeight = 0;
    for (const value of state.height!) {
        totalHeight += value;
        maximumHeight = Math.max(maximumHeight, value);
    }
    return Object.freeze({ generation: state.generation,
        totalHeight, sourceHeight: state.source, maximumHeight, maximumSlope: state.slope, byteLength: state.byteLength });
}
/** AX-SND-006 */
export function destroySandHeightfield(owner: SandHeightfield): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("sand heightfield is foreign");
    if (state.closed)
        return;
    state.height = null;
    state.delta = null;
    state.byteLength = 0;
    state.closed = true;
}
/** AX-SND-007 */
export function setSandActivity(owner: SandHeightfield, activity: number): void {
    const state = requireSand(owner);
    if (!Number.isFinite(activity) || activity < 0 || activity > 1)
        throw new RangeError("sand activity is invalid");
    let total = 0;
    for (const value of state.height!)
        total += value;
    const target = state.maximum * activity;
    if (total === 0) {
        state.height![136] = target;
    }
    else {
        const scale = target / total;
        for (let index = 0; index < 256; index += 1)
            state.height![index] = state.height![index]! * scale;
    }
    state.source = target;
    state.generation += 1;
}
