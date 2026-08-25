export interface ShallowWaterTile {
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
interface State {
    depth: Float64Array | null;
    delta: Float64Array | null;
    cellSize: number;
    maximumDepth: number;
    sourceDepth: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<ShallowWaterTile, State>();
function requireWater(owner: ShallowWaterTile): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.depth === null
        || !Object.isFrozen(owner))
        throw new TypeError("shallow water tile is closed or foreign");
    return state;
}
/** AX-WAT-001 */
export function createShallowWaterTile(cellSize: number, maximumDepth: number): ShallowWaterTile {
    if (!Number.isFinite(cellSize) || cellSize < .125
        || cellSize > 64 || !Number.isFinite(maximumDepth) || maximumDepth <= 0 || maximumDepth > 1000)
        throw new RangeError("shallow water definition is invalid");
    const depth = new Float64Array(256), delta = new Float64Array(256);
    let state: State;
    const facade = Object.freeze(Object.defineProperties({}, {
        generation: { enumerable: true, get: () => state.generation }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed }
    })), owner = facade as ShallowWaterTile;
    state = { depth, delta, cellSize, maximumDepth, sourceDepth: 0,
        generation: 0, byteLength: depth.byteLength + delta.byteLength, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-WAT-002 */
export function addShallowWater(owner: ShallowWaterTile, x: number, z: number, depth: number): void {
    const state = requireWater(owner);
    if (!Number.isInteger(x) || x < 0 || x > 15 || !Number.isInteger(z) || z < 0 || z > 15 || !Number.isFinite(depth) || depth <= 0 || depth > 100
        || state.depth![z * 16 + x]! + depth > state.maximumDepth)
        throw new RangeError("shallow water source is invalid");
    const cell = z * 16 + x;
    state.depth![cell] = state.depth![cell]! + depth;
    state.sourceDepth += depth;
    state.generation += 1;
}
/** AX-WAT-003 */
export function stepShallowWater(owner: ShallowWaterTile, deltaSeconds: number): void {
    const state = requireWater(owner);
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || deltaSeconds > 1 / 30)
        throw new RangeError("shallow water delta is invalid");
    const coefficient = Math.min(.2, deltaSeconds / state.cellSize);
    state.delta!.fill(0);
    for (let z = 0; z < 16; z += 1)
        for (let x = 0; x < 16; x += 1) {
            const cell = z * 16 + x;
            if (x < 15) {
                const next = cell + 1, flux = (state.depth![cell]! - state.depth![next]!) * coefficient;
                state.delta![cell] = state.delta![cell]! - flux;
                state.delta![next] = state.delta![next]! + flux;
            }
            if (z < 15) {
                const next = cell + 16, flux = (state.depth![cell]! - state.depth![next]!) * coefficient;
                state.delta![cell] = state.delta![cell]! - flux;
                state.delta![next] = state.delta![next]! + flux;
            }
        }
    for (let cell = 0; cell < 256; cell += 1) {
        const value = state.depth![cell]! + state.delta![cell]!;
        state.depth![cell] = value < 0 ? 0 : value;
    }
    state.generation += 1;
}
/** AX-WAT-004 */
export function writeShallowWaterDepths(owner: ShallowWaterTile, output: Float64Array): number {
    const state = requireWater(owner);
    if (!(output instanceof Float64Array) || output.length !== 256)
        throw new RangeError("shallow water output is invalid");
    output.set(state.depth!);
    return 256;
}
/** AX-WAT-005 */
export function readShallowWaterSnapshot(owner: ShallowWaterTile) {
    const state = requireWater(owner);
    let totalDepth = 0, maximumCellDepth = 0;
    for (const value of state.depth!) {
        totalDepth += value;
        maximumCellDepth = Math.max(maximumCellDepth, value);
    }
    return Object.freeze({ generation: state.generation,
        totalDepth, sourceDepth: state.sourceDepth, maximumCellDepth, byteLength: state.byteLength });
}
/** AX-WAT-006 */
export function destroyShallowWaterTile(owner: ShallowWaterTile): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("shallow water tile is foreign");
    if (state.closed)
        return;
    state.depth = null;
    state.delta = null;
    state.byteLength = 0;
    state.closed = true;
}
/** AX-WAT-007 */
export function setShallowWaterActivity(owner: ShallowWaterTile, activity: number): void {
    const state = requireWater(owner);
    if (!Number.isFinite(activity) || activity < 0 || activity > 1)
        throw new RangeError("shallow water activity is invalid");
    let total = 0;
    for (const value of state.depth!)
        total += value;
    const target = state.maximumDepth * activity;
    if (total === 0) {
        state.depth![136] = target;
    }
    else {
        const scale = target / total;
        for (let index = 0; index < 256; index += 1)
            state.depth![index] = state.depth![index]! * scale;
    }
    state.sourceDepth = target;
    state.generation += 1;
}
