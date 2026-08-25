export interface GrassPopulationDefinition {
    readonly seed: number;
    readonly bladeCount: number;
    readonly width: number;
    readonly depth: number;
    readonly bladeHeight: number;
    readonly retentionDenominator: 1 | 2 | 4 | 8;
}
export interface GrassPopulation {
    readonly bladeCount: number;
    readonly retainedCount: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface GrassPopulationSnapshot extends GrassPopulationDefinition {
    readonly retainedCount: number;
    readonly generation: number;
    readonly windX: number;
    readonly windZ: number;
    readonly disturbance: number;
    readonly byteLength: number;
}
interface State extends GrassPopulationDefinition {
    scratch: Float32Array | null;
    retainedCount: number;
    generation: number;
    windX: number;
    windZ: number;
    disturbance: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<GrassPopulation, State>();
function grassMix(value: number): number {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x7feb352d);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x846ca68b);
    return (mixed ^ (mixed >>> 16)) >>> 0;
}
function finiteRange(value: number, minimum: number, maximum: number): boolean {
    return Number.isFinite(value) && value >= minimum && value <= maximum;
}
function requirePopulation(owner: GrassPopulation): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.scratch === null || !Object.isFrozen(owner))
        throw new TypeError("grass population is closed or foreign");
    return state;
}
function retained(state: State, blade: number): boolean {
    return (grassMix(state.seed ^ Math.imul(blade, 0x9e3779b1)) & (state.retentionDenominator - 1)) === 0;
}
function writeBlade(state: State, blade: number, output: Float32Array, offset: number): void {
    const identity = grassMix(state.seed ^ Math.imul(blade, 0x9e3779b1));
    const x = ((identity & 65535) / 65535 - .5) * state.width;
    const z = (((identity >>> 16) & 65535) / 65535 - .5) * state.depth;
    const height = state.bladeHeight * (.65 + ((grassMix(identity) & 65535) / 65535) * .35);
    const response = height * height * (1 - state.disturbance * .6) * .02;
    output[offset] = Math.fround(x + state.windX * response);
    output[offset + 1] = Math.fround(height * .5 * (1 - state.disturbance * .35));
    output[offset + 2] = Math.fround(z + state.windZ * response);
    output[offset + 3] = Math.fround(-height * state.retentionDenominator);
}
/** AX-GRS-001 */
export function createGrassPopulation(definition: GrassPopulationDefinition): GrassPopulation {
    if (!Object.isFrozen(definition) || !Number.isInteger(definition.seed) || definition.seed < 0
        || definition.seed > 0xffffffff || !Number.isInteger(definition.bladeCount)
        || definition.bladeCount < 1 || definition.bladeCount > 500000
        || !finiteRange(definition.width, Number.MIN_VALUE, 10000)
        || !finiteRange(definition.depth, Number.MIN_VALUE, 10000)
        || !finiteRange(definition.bladeHeight, .01, 10)
        || !([1, 2, 4, 8] as const).includes(definition.retentionDenominator))
        throw new RangeError("grass population definition is invalid");
    let retainedCount = 0;
    const state = { ...definition, scratch: new Float32Array(4), retainedCount: 0,
        generation: 0, windX: 0, windZ: 0, disturbance: 0, byteLength: 80,
        closed: false } satisfies State;
    for (let blade = 0; blade < definition.bladeCount; blade += 1)
        if (retained(state, blade))
            retainedCount += 1;
    state.retainedCount = retainedCount;
    let ownerState: State;
    const owner = Object.freeze(Object.defineProperties({}, {
        bladeCount: { enumerable: true, value: definition.bladeCount },
        retainedCount: { enumerable: true, value: retainedCount },
        generation: { enumerable: true, get: () => ownerState.generation },
        byteLength: { enumerable: true, get: () => ownerState.closed ? 0 : ownerState.byteLength },
        closed: { enumerable: true, get: () => ownerState.closed }
    })) as GrassPopulation;
    ownerState = state;
    states.set(owner, state);
    return owner;
}
/** AX-GRS-002 */
export function setGrassResponse(owner: GrassPopulation, windX: number, windZ: number, disturbance: number): void {
    const state = requirePopulation(owner);
    if (!finiteRange(windX, -1000, 1000) || !finiteRange(windZ, -1000, 1000)
        || !finiteRange(disturbance, 0, 1))
        throw new RangeError("grass response is invalid");
    if (windX === state.windX && windZ === state.windZ && disturbance === state.disturbance)
        return;
    state.windX = windX;
    state.windZ = windZ;
    state.disturbance = disturbance;
    state.generation += 1;
}
/** AX-GRS-003 */
export function writeGrassInstances(owner: GrassPopulation, output: Float32Array): number {
    const state = requirePopulation(owner);
    if (!(output instanceof Float32Array) || output.length !== state.retainedCount * 4)
        throw new RangeError("grass output length is invalid");
    let offset = 0;
    for (let blade = 0; blade < state.bladeCount; blade += 1) {
        if (!retained(state, blade))
            continue;
        writeBlade(state, blade, output, offset);
        offset += 4;
    }
    return state.retainedCount;
}
/** AX-GRS-004 */
export function hashGrassInstances(owner: GrassPopulation): number {
    const state = requirePopulation(owner), scratch = state.scratch!;
    let hash = 2166136261;
    for (let blade = 0; blade < state.bladeCount; blade += 1) {
        if (!retained(state, blade))
            continue;
        writeBlade(state, blade, scratch, 0);
        for (let axis = 0; axis < 4; axis += 1)
            hash = Math.imul(hash ^ Math.round(scratch[axis]! * 1000), 16777619) >>> 0;
    }
    return hash;
}
/** AX-GRS-005 */
export function readGrassPopulationSnapshot(owner: GrassPopulation): GrassPopulationSnapshot {
    const state = requirePopulation(owner);
    return Object.freeze({ seed: state.seed, bladeCount: state.bladeCount, width: state.width,
        depth: state.depth, bladeHeight: state.bladeHeight,
        retentionDenominator: state.retentionDenominator, retainedCount: state.retainedCount,
        generation: state.generation, windX: state.windX, windZ: state.windZ,
        disturbance: state.disturbance, byteLength: state.byteLength });
}
/** AX-GRS-006 */
export function destroyGrassPopulation(owner: GrassPopulation): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("grass population is foreign");
    if (state.closed)
        return;
    state.scratch = null;
    state.byteLength = 0;
    state.closed = true;
}
