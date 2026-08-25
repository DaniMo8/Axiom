export interface TerrainLodDefinition {
    readonly capacity: number;
    readonly viewportScale: number;
    readonly thresholdPixels: number;
    readonly hysteresisRatio: number;
}
export interface TerrainLodBlockUpdate {
    readonly block: number;
    readonly geometricError: number;
    readonly distance: number;
}
export interface TerrainLodSelector {
    readonly capacity: number;
    readonly activeCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface TerrainLodSnapshot {
    readonly capacity: number;
    readonly viewportScale: number;
    readonly thresholdPixels: number;
    readonly hysteresisRatio: number;
    readonly activeBlocks: readonly number[];
    readonly byteLength: number;
}
interface State {
    errors: Float64Array | null;
    distances: Float64Array | null;
    active: Uint8Array | null;
    stagedBlocks: Uint32Array | null;
    stagedErrors: Float64Array | null;
    stagedDistances: Float64Array | null;
    seen: Uint32Array | null;
    stamp: number;
    activeCount: number;
    byteLength: number;
    closed: boolean;
    readonly viewportScale: number;
    readonly thresholdPixels: number;
    readonly hysteresisRatio: number;
}
const states = new WeakMap<TerrainLodSelector, State>();
function requireSelector(owner: TerrainLodSelector): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("terrain LOD selector is closed or foreign");
    return state;
}
function finiteRange(value: number, minimum: number, maximum: number): boolean {
    return Number.isFinite(value) && value >= minimum && value <= maximum;
}
/** AX-TER-012 */
export function createTerrainLodSelector(definition: TerrainLodDefinition): TerrainLodSelector {
    if (!Object.isFrozen(definition) || !Number.isInteger(definition.capacity) || definition.capacity < 1
        || definition.capacity > 65536 || !finiteRange(definition.viewportScale, 1, 16384)
        || !finiteRange(definition.thresholdPixels, .125, 16)
        || !finiteRange(definition.hysteresisRatio, 0, .5))
        throw new RangeError("terrain LOD definition is invalid");
    const capacity
    = definition.capacity, errors = new Float64Array(capacity), distances = new Float64Array(capacity), active = new Uint8Array(capacity),
    stagedBlocks = new Uint32Array(capacity), stagedErrors = new Float64Array(capacity), stagedDistances = new Float64Array(capacity),
    seen = new Uint32Array(capacity), byteLength = errors.byteLength + distances.byteLength + active.byteLength + stagedBlocks.byteLength
        + stagedErrors.byteLength + stagedDistances.byteLength + seen.byteLength;
    if (byteLength > 2097152)
        throw new RangeError("terrain LOD selector exceeds 2 MiB");
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, {
        capacity: { enumerable: true, value: capacity },
        activeCount: { enumerable: true, get: () => state.closed ? 0 : state.activeCount },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed }
    })) as TerrainLodSelector;
    state = { errors, distances, active, stagedBlocks, stagedErrors, stagedDistances, seen, stamp: 0, activeCount: 0,
        byteLength, closed: false, viewportScale: definition.viewportScale, thresholdPixels: definition.thresholdPixels,
        hysteresisRatio: definition.hysteresisRatio };
    states.set(owner, state);
    return owner;
}
/** AX-TER-013 */
export function updateTerrainLodBlocks(owner: TerrainLodSelector, updates: readonly TerrainLodBlockUpdate[]): void {
    const state = requireSelector(owner);
    if (!Object.isFrozen(updates) || updates.length < 1 || updates.length > owner.capacity)
        throw new RangeError("terrain LOD updates are invalid");
    state.stamp = state.stamp === 0xffffffff ? 1 : state.stamp + 1;
    for (let index = 0; index < updates.length; index += 1) {
        const update = updates[index]!;
        if (!Object.isFrozen(update) || !Number.isInteger(update.block) || update.block < 0 || update.block >= owner.capacity
            || !finiteRange(update.geometricError, 0, 1000000) || !finiteRange(update.distance, Number.MIN_VALUE, 1000000000)
            || state.seen![update.block] === state.stamp)
            throw new RangeError("terrain LOD block update is invalid or duplicate");
        state.seen![update.block] = state.stamp;
        state.stagedBlocks![index] = update.block;
        state.stagedErrors![index] = update.geometricError;
        state.stagedDistances![index] = update.distance;
    }
    for (let index = 0; index < updates.length; index += 1) {
        const block = state.stagedBlocks![index]!;
        state.errors![block] = state.stagedErrors![index]!;
        state.distances![block] = state.stagedDistances![index]!;
    }
}
/** AX-TER-014 */
export function writeActiveTerrainLodBlocks(owner: TerrainLodSelector, output: Uint32Array): number {
    const state = requireSelector(owner);
    if (!(output instanceof Uint32Array) || output.length < owner.capacity)
        throw new RangeError("terrain LOD output is too small");
    const upper = state.thresholdPixels * (1 + state.hysteresisRatio), lower = state.thresholdPixels * (1 - state.hysteresisRatio);
    let count = 0;
    for (let block = 0; block < owner.capacity; block += 1) {
        const distance = state.distances![block]!, projected = distance
            === 0 ? 0 : state.errors![block]! * state.viewportScale / distance, next = state.active![block] === 0 ? projected > upper : projected >= lower;
        state.active![block] = next ? 1 : 0;
        if (next)
            output[count++] = block;
    }
    state.activeCount = count;
    return count;
}
/** AX-TER-015 */
export function readTerrainLodSnapshot(owner: TerrainLodSelector): TerrainLodSnapshot {
    const state = requireSelector(owner), activeBlocks: number[] = [];
    for (let block = 0; block < owner.capacity; block += 1)
        if (state.active![block] !== 0)
            activeBlocks.push(block);
    return Object.freeze({ capacity: owner.capacity, viewportScale: state.viewportScale, thresholdPixels: state.thresholdPixels,
        hysteresisRatio: state.hysteresisRatio, activeBlocks: Object.freeze(activeBlocks), byteLength: state.byteLength });
}
/** AX-TER-016 */
export function destroyTerrainLodSelector(owner: TerrainLodSelector): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("terrain LOD selector is foreign");
    if (state.closed)
        return;
    state.errors = null;
    state.distances = null;
    state.active = null;
    state.stagedBlocks = null;
    state.stagedErrors = null;
    state.stagedDistances = null;
    state.seen = null;
    state.activeCount = 0;
    state.byteLength = 0;
    state.closed = true;
}
