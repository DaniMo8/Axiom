export type CosmeticParticleKind = "rain" | "snow" | "dust" | "embers" | "fire" | "smoke" | "splash" | "fog" | "grass";
export interface CosmeticParticleFieldDefinition {
    readonly kind: CosmeticParticleKind;
    readonly seed: number;
    readonly columns: number;
    readonly rows: number;
    readonly slotsPerCell: number;
    readonly cellSize: number;
    readonly verticalSpan: number;
    readonly lifetimeTicks: number;
    readonly speed: number;
    readonly windX: number;
    readonly windZ: number;
}
export interface CosmeticParticleField {
    readonly capacity: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface CosmeticParticleFieldSnapshot extends CosmeticParticleFieldDefinition {
    readonly capacity: number;
    readonly generation: number;
    readonly byteLength: number;
}
interface State {
    cells: Uint32Array | null;
    scratch: Float32Array | null;
    kind: CosmeticParticleKind;
    seed: number;
    columns: number;
    rows: number;
    slots: number;
    cellSize: number;
    verticalSpan: number;
    lifetimeTicks: number;
    speed: number;
    windX: number;
    windZ: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<CosmeticParticleField, State>(), kinds = new Set<CosmeticParticleKind>([
    "rain", "snow", "dust", "embers", "fire", "smoke", "splash", "fog", "grass"
]);
function particleMix(value: number): number {
    let mixed = value >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x7feb352d);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x846ca68b);
    return (mixed ^ (mixed >>> 16)) >>> 0;
}
function particleRange(value: number, minimum: number, maximum: number): boolean { return Number.isFinite(value) && value >= minimum && value <= maximum; }
function requireParticleField(owner: CosmeticParticleField): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.cells === null
        || !Object.isFrozen(owner))
        throw new TypeError("cosmetic particle field is closed or foreign");
    return state;
}
function writeParticle(state: State, tick: number, cell: number, slot: number, output: Float32Array, offset: number): void {
    const identity = particleMix(state.seed ^ state.cells![cell]! ^ Math.imul(slot, 0x85ebca77)), phase = identity % state
        .lifetimeTicks, ageTicks = (tick + phase) % state.lifetimeTicks, age = ageTicks / 60, x0 = ((cell % state.columns) + (identity & 65535) / 65536
        - state.columns * .5) * state.cellSize, z0 = (Math.floor(cell / state.columns) + ((identity >>> 16) & 65535) / 65536 - state.rows * .5) * state
        .cellSize, fall = state.speed * age, yPhase = (phase / state.lifetimeTicks) * state.verticalSpan, windScale = state.kind === "grass" ? .05 : 1;
    output[offset] = Math.fround(x0 + state.windX * age * windScale);
    output[offset + 2] = Math.fround(z0 + state.windZ * age * windScale);
    if (state.kind === "embers" || state.kind === "fire" || state.kind === "smoke")
        output[offset + 1] = Math.fround((yPhase + fall) % state.verticalSpan);
    else if (state.kind === "splash")
        output[offset + 1] = Math.fround(Math.max(0, state.speed * age - 4.905 * age * age));
    else if (state.kind === "grass")
        output[offset + 1] = Math.fround(.15 + (identity & 255) / 255 * .35);
    else if (state.kind === "dust" || state.kind === "fog")
        output[offset + 1] = Math.fround(yPhase * (state.kind === "fog" ? .3 : .15) + fall * .05);
    else
        output[offset + 1] = Math.fround(state.verticalSpan - ((yPhase + fall) % state.verticalSpan));
    output[offset + 3] = state.kind === "rain" ? -.08 : state.kind === "snow" ? .12 : state.kind === "embers" ? .08 : state.kind === "fire" ? .14
        : state.kind === "smoke" ? .24 : state.kind === "splash" ? .07 : state.kind === "fog" ? .42 : state.kind === "grass" ? -.045 : .16;
}
/** AX-PAR-001 */
export function createCosmeticParticleField(definition: CosmeticParticleFieldDefinition): CosmeticParticleField {
    if (!Object.isFrozen(definition)
        || !kinds.has(definition.kind) || !Number.isInteger(definition.seed) || definition.seed < 0 || definition.seed > 0xffffffff
        || !Number.isInteger(definition
            .columns) || definition.columns < 1 || definition.columns > 256 || !Number.isInteger(definition.rows) || definition.rows < 1
        || definition.rows > 256 || !Number.isInteger(definition.slotsPerCell) || definition.slotsPerCell < 1 || definition.slotsPerCell > 1024
        || !particleRange(definition.cellSize, 1, 1024) || !particleRange(definition.verticalSpan, 1, 10000)
        || !Number.isInteger(definition.lifetimeTicks) || definition.lifetimeTicks < 1 || definition.lifetimeTicks > 65535
        || !particleRange(definition.speed, 0, 1000) || !particleRange(definition.windX, -1000, 1000) || !particleRange(definition.windZ, -1000, 1000))
        throw new RangeError("cosmetic particle definition is invalid");
    const cellCount = definition.columns * definition.rows, capacity = cellCount * definition.slotsPerCell;
    if (capacity < 1 || capacity > 200000)
        throw new RangeError("cosmetic particle capacity exceeds 200000");
    const cells = new Uint32Array(cellCount), scratch = new Float32Array(4);
    for (let cell = 0; cell < cellCount; cell += 1)
        cells[cell] = particleMix(definition.seed ^ Math.imul(cell, 0x9e3779b1));
    let state: State;
    const facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity }, generation: { enumerable: true,
            get: () => state.generation }, byteLength: { enumerable: true, get: () =>
            state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })), owner = facade as CosmeticParticleField;
    state = { cells, scratch, kind: definition.kind, seed: definition.seed, columns: definition.columns, rows: definition.rows,
        slots: definition.slotsPerCell, cellSize: definition.cellSize, verticalSpan: definition.verticalSpan, lifetimeTicks: definition.lifetimeTicks,
        speed: definition.speed,
        windX: definition.windX, windZ: definition.windZ, generation: 0, byteLength: cells.byteLength + scratch.byteLength + 80, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-PAR-002 */
export function setCosmeticParticleWind(owner: CosmeticParticleField, windX: number, windZ: number): void {
    const state = requireParticleField(owner);
    if (!particleRange(windX, -1000, 1000) || !particleRange(windZ, -1000, 1000))
        throw new RangeError("cosmetic particle wind is invalid");
    if (windX === state.windX && windZ === state.windZ)
        return;
    state.windX = windX;
    state.windZ = windZ;
    state.generation += 1;
}
/** AX-PAR-003 */
export function writeCosmeticParticleInstances(owner: CosmeticParticleField, tick: number, output: Float32Array): number {
    const state = requireParticleField(owner);
    if (!Number.isSafeInteger(tick) || tick < 0 || !(output instanceof Float32Array) || output.length !== owner.capacity * 4)
        throw new RangeError("cosmetic particle publication input is invalid");
    let offset = 0;
    for (let cell = 0; cell < state.cells!.length; cell += 1)
        for (let slot = 0; slot < state.slots; slot += 1) {
            writeParticle(state, tick, cell, slot, output, offset);
            offset += 4;
        }
    return owner.capacity;
}
/** AX-PAR-004 */
export function hashCosmeticParticleInstances(owner: CosmeticParticleField, tick: number): number {
    const state = requireParticleField(owner);
    if (!Number.isSafeInteger(tick) || tick < 0)
        throw new RangeError("cosmetic particle hash tick is invalid");
    let hash = 2166136261;
    const scratch = state.scratch!;
    for (let cell = 0; cell < state.cells!.length; cell += 1)
        for (let slot = 0; slot < state.slots; slot += 1) {
            writeParticle(state, tick, cell, slot, scratch, 0);
            for (let axis = 0; axis < 4; axis += 1)
                hash = Math.imul(hash ^ Math.round(scratch[axis]! * 1000), 16777619) >>> 0;
        }
    return hash;
}
/** AX-PAR-005 */
export function readCosmeticParticleFieldSnapshot(owner: CosmeticParticleField): CosmeticParticleFieldSnapshot {
    const state = requireParticleField(owner);
    return Object.freeze({ kind: state.kind, seed: state.seed, columns: state.columns, rows: state.rows, slotsPerCell: state.slots, cellSize: state.cellSize,
        verticalSpan: state.verticalSpan, lifetimeTicks: state.lifetimeTicks, speed: state.speed, windX: state.windX, windZ: state.windZ,
        capacity: owner.capacity, generation: state.generation, byteLength: state.byteLength });
}
/** AX-PAR-006 */
export function destroyCosmeticParticleField(owner: CosmeticParticleField): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("cosmetic particle field is foreign");
    if (state.closed)
        return;
    state.cells = null;
    state.scratch = null;
    state.byteLength = 0;
    state.closed = true;
}
