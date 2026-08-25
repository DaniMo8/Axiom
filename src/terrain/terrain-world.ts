import { acquireHandle, createHandlePool, isHandleAlive, releaseHandle, type HandlePool } from "../core/handle-pool.ts";
const COORD_MIN = -1048576, COORD_MAX = 1048575, HEIGHT_LIMIT = 10000000, HANDLE_FACTOR = 1048576, BYTE_LIMIT = 268435456;
export interface TerrainWorldDefinition {
    readonly seed: number;
    readonly resolution: number;
    readonly spacing: number;
    readonly chunkCapacity: number;
    readonly editCapacity: number;
}
export interface TerrainEdit {
    readonly globalX: number;
    readonly globalZ: number;
    readonly deltaMillimetres: number;
}
export interface TerrainEditReceipt {
    readonly editCount: number;
    readonly affectedChunkCount: number;
    readonly generation: number;
}
export interface TerrainWorld {
    readonly resolution: number;
    readonly spacing: number;
    readonly chunkCapacity: number;
    readonly editCapacity: number;
    readonly chunkCount: number;
    readonly editCount: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface TerrainWorldSnapshot {
    readonly seed: number;
    readonly resolution: number;
    readonly spacing: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly chunks: readonly Readonly<{
        handle: number;
        chunkX: number;
        chunkZ: number;
    }>[];
    readonly edits: readonly Readonly<TerrainEdit>[];
}
interface State {
    pool: HandlePool | null;
    chunkX: Int32Array | null;
    chunkZ: Int32Array | null;
    heights: Int32Array | null;
    editX: Int32Array | null;
    editZ: Int32Array | null;
    residuals: Int32Array | null;
    tableX: Int32Array | null;
    tableZ: Int32Array | null;
    tableValues: Uint32Array | null;
    stageX: Int32Array | null;
    stageZ: Int32Array | null;
    stageResidual: Int32Array | null;
    stageSlots: Int32Array | null;
    affected: Uint8Array | null;
    seed: number;
    resolution: number;
    spacing: number;
    capacity: number;
    editCapacity: number;
    editCount: number;
    tableMask: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<TerrainWorld, State>();
function requireTerrainWorld(owner: TerrainWorld): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.pool === null
        || state.heights === null || !Object.isFrozen(owner))
        throw new TypeError("terrain world is closed or foreign");
    return state;
}
function terrainHash(x: number, z: number, seed: number): number {
    let value = (Math.imul(x, 0x9e3779b1) ^ Math.imul(z, 0x85ebca77) ^ seed) >>> 0;
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
    value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
    return (value ^ (value >>> 16)) >>> 0;
}
function terrainValueNoise(x: number, z: number, period: number, seed: number): number {
    const cellX = Math.floor(x / period),
    cellZ = Math.floor(z / period), fx = (x - cellX * period) / period, fz = (z - cellZ * period) / period, sx = fx * fx * (3 - 2 * fx),
    sz = fz * fz * (3 - 2 * fz), value = (ix: number, iz: number) => ((terrainHash(ix, iz, seed) & 65535) / 32767.5) - 1, a = value(cellX, cellZ),
    b = value(cellX + 1, cellZ), c = value(cellX, cellZ + 1), d = value(cellX + 1, cellZ + 1), north = a + (b - a) * sx, south = c + (d - c) * sx;
    return north + (south - north) * sz;
}
function baseTerrainHeight(x: number, z: number, seed: number): number {
    return Math.round(terrainValueNoise(x, z, 64, seed ^ 0x68bc21eb) * 20000
        + terrainValueNoise(x, z, 16, seed ^ 0x02e5be93) * 5000 + terrainValueNoise(x, z, 4, seed ^ 0x967a889b) * 1000);
}
function findTerrainEdit(state: State, x: number, z: number): number {
    let cell = terrainHash(x, z, state.seed) & state.tableMask;
    for (let probe = 0; probe <= state.tableMask; probe += 1) {
        const value = state.tableValues![cell]!;
        if (value === 0)
            return -1;
        const slot = value - 1;
        if (state.tableX![cell] === x && state.tableZ![cell] === z)
            return slot;
        cell = (cell + 1) & state.tableMask;
    }
    return -1;
}
function insertTerrainEdit(state: State, x: number, z: number, slot: number): void {
    let cell = terrainHash(x, z, state.seed) & state.tableMask;
    while (state.tableValues![cell] !== 0)
        cell = (cell + 1) & state.tableMask;
    state.tableX![cell] = x;
    state.tableZ![cell] = z;
    state.tableValues![cell] = slot + 1;
}
function terrainHeightMillimetres(state: State, x: number, z: number): number {
    const slot = findTerrainEdit(state, x, z);
    return baseTerrainHeight(x, z, state.seed) + (slot < 0 ? 0 : state.residuals![slot]!);
}
function terrainSlot(handle: number): number { return handle % HANDLE_FACTOR - 1; }
/** AX-TER-001 */
export function createTerrainWorld(definition: Readonly<TerrainWorldDefinition>): TerrainWorld {
    if (typeof definition !== "object" || definition === null
        || !Object.isFrozen(definition) || !Number.isInteger(definition.seed) || definition.seed < 0 || definition.seed > 0xffffffff
        || !Number.isInteger(definition.resolution) || definition.resolution < 17 || definition.resolution > 257
        || ((definition.resolution - 1) & (definition.resolution - 2)) !== 0 || !Number.isFinite(definition.spacing) || definition.spacing < .125
        || definition.spacing > 1024 || !Number.isInteger(definition.chunkCapacity) || definition.chunkCapacity < 1 || definition.chunkCapacity > 4096
        || !Number.isInteger(definition.editCapacity) || definition.editCapacity < 1 || definition.editCapacity > 1048576)
        throw new RangeError("terrain world definition is invalid");
    let tableCapacity = 1;
    while (tableCapacity < definition.editCapacity * 2)
        tableCapacity *= 2;
    const samples = definition.resolution * definition.resolution, stageCapacity = Math.min(definition.editCapacity, 65536), estimated = definition
        .chunkCapacity * samples * 4 + definition.chunkCapacity * 9 + definition.editCapacity * 12 + tableCapacity * 12 + stageCapacity * 16 + 64;
    if (estimated > BYTE_LIMIT)
        throw new RangeError("terrain world exceeds the 256 MiB ownership limit");
    const pool = createHandlePool(definition.chunkCapacity),
    arrays = [pool.generations, pool.live, pool.nextFree, new Int32Array(definition.chunkCapacity), new Int32Array(definition.chunkCapacity),
        new Int32Array(definition.chunkCapacity * samples), new Int32Array(definition.editCapacity), new Int32Array(definition.editCapacity),
        new Int32Array(definition.editCapacity), new Int32Array(tableCapacity), new Int32Array(tableCapacity), new Uint32Array(tableCapacity),
        new Int32Array(stageCapacity), new Int32Array(stageCapacity), new Int32Array(stageCapacity), new Int32Array(stageCapacity),
        new Uint8Array(definition.chunkCapacity)] as const, state: State = { pool, chunkX: arrays[3], chunkZ: arrays[4], heights: arrays[5], editX: arrays[6],
        editZ: arrays[7], residuals: arrays[8], tableX: arrays[9], tableZ: arrays[10], tableValues: arrays[11], stageX: arrays[12], stageZ: arrays[13],
        stageResidual: arrays[14], stageSlots: arrays[15], affected: arrays[16], seed: definition.seed, resolution: definition.resolution,
        spacing: definition.spacing, capacity: definition.chunkCapacity, editCapacity: definition.editCapacity, editCount: 0,
        tableMask: tableCapacity - 1, generation: 0, byteLength: arrays.reduce((sum, array) => sum + array.byteLength, 0), closed: false };
    const facade = Object.freeze(Object
        .defineProperties({}, { resolution: { enumerable: true, value: state.resolution }, spacing: { enumerable: true, value: state.spacing },
        chunkCapacity:
        { enumerable: true, value: state.capacity }, editCapacity: { enumerable: true, value: state.editCapacity }, chunkCount: { enumerable: true,
            get: () => state.closed ? 0 :
                state.pool!.liveCount }, editCount: { enumerable: true, get: () => state.closed ? 0 : state.editCount }, generation: { enumerable: true,
            get: () => state.generation }, byteLength: { enumerable: true, get:
            () => state.closed ? 0 : state.byteLength }, closed: { enumerable: true, get: () => state.closed } })), owner = facade as TerrainWorld;
    states.set(owner, state);
    return owner;
}
/** AX-TER-002 */
export function allocateTerrainChunk(owner: TerrainWorld, chunkX: number, chunkZ: number): number {
    const state = requireTerrainWorld(owner);
    if (!Number.isInteger(chunkX) || chunkX < COORD_MIN || chunkX > COORD_MAX || !Number.isInteger(chunkZ) || chunkZ < COORD_MIN || chunkZ > COORD_MAX)
        throw new RangeError("terrain chunk coordinate is invalid");
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.pool!.live[slot] === 1
            && state.chunkX![slot] === chunkX && state.chunkZ![slot] === chunkZ)
            throw new RangeError("terrain chunk is duplicate");
    const handle = acquireHandle(state.pool!);
    if (handle === 0)
        throw new RangeError("terrain chunk capacity is exhausted");
    const slot = terrainSlot(handle), edge = state.resolution - 1, offset = slot * state.resolution * state.resolution;
    state.chunkX![slot] = chunkX;
    state.chunkZ![slot] = chunkZ;
    for (let z = 0; z < state.resolution; z += 1)
        for (let x = 0; x < state.resolution; x += 1)
            state.heights![offset + z * state.resolution + x] =
                terrainHeightMillimetres(state, chunkX * edge + x, chunkZ * edge + z);
    state.generation += 1;
    return handle;
}
/** AX-TER-003 */
export function releaseTerrainChunk(owner: TerrainWorld, handle: number): void {
    const state = requireTerrainWorld(owner);
    if (!isHandleAlive(state.pool!, handle))
        throw new RangeError("terrain chunk handle is stale");
    const slot = terrainSlot(handle), offset = slot * state.resolution * state.resolution;
    state.heights!.fill(0, offset, offset + state.resolution * state.resolution);
    state.chunkX![slot] = 0;
    state.chunkZ![slot] = 0;
    releaseHandle(state.pool!, handle);
    state.generation += 1;
}
/** AX-TER-004 */
export function applyTerrainEdits(owner: TerrainWorld, edits: readonly Readonly<TerrainEdit>[]): TerrainEditReceipt {
    const state = requireTerrainWorld(owner);
    if (!Array.isArray(edits) || !Object.isFrozen(edits) || edits.length < 1 || edits.length > state.stageX!.length)
        throw new RangeError("terrain edit batch is invalid");
    let additions = 0;
    for (let index = 0; index < edits.length; index += 1) {
        const edit = edits[index]!;
        if (typeof edit !== "object" || edit === null || !Object.isFrozen(edit) || !Number.isInteger(edit.globalX) || edit.globalX < -268435456
            || edit.globalX > 268435455 || !Number.isInteger(edit.globalZ) || edit.globalZ < -268435456 || edit.globalZ > 268435455
            || !Number.isInteger(edit.deltaMillimetres) || edit.deltaMillimetres < -1000000 || edit.deltaMillimetres > 1000000)
            throw new RangeError("terrain edit is invalid");
        for (let prior = 0; prior < index; prior += 1)
            if (edits[prior]!.globalX === edit.globalX
                && edits[prior]!.globalZ === edit.globalZ)
                throw new RangeError("terrain edit coordinate is duplicate");
        const slot = findTerrainEdit(state, edit.globalX, edit.globalZ), residual = (slot
            < 0 ? 0 : state.residuals![slot]!) + edit.deltaMillimetres, height = baseTerrainHeight(edit.globalX, edit.globalZ, state.seed) + residual;
        if (!Number.isSafeInteger(residual) || height < -HEIGHT_LIMIT || height > HEIGHT_LIMIT)
            throw new RangeError("terrain edit height is out of range");
        state.stageX![index] = edit.globalX;
        state.stageZ![index] = edit.globalZ;
        state.stageResidual![index] = residual;
        state.stageSlots![index] = slot;
        if (slot < 0)
            additions += 1;
    }
    if (state.editCount + additions > state.editCapacity)
        throw new RangeError("terrain edit capacity is exhausted");
    state.affected!.fill(0);
    for (let index = 0; index < edits.length; index += 1) {
        let slot = state.stageSlots![index]!;
        if (slot < 0) {
            slot = state.editCount++;
            state.editX![slot] = state.stageX![index]!;
            state.editZ![slot] = state.stageZ![index]!;
            insertTerrainEdit(state, state.stageX![index]!, state.stageZ![index]!, slot);
        }
        state.residuals![slot] = state.stageResidual![index]!;
        for (let chunk = 0; chunk < state.capacity; chunk += 1)
            if (state.pool!.live[chunk] === 1) {
                const edge = state.resolution
                    - 1, localX = state.stageX![index]! - state.chunkX![chunk]! * edge, localZ = state.stageZ![index]! - state.chunkZ![chunk]! * edge;
                if (localX >= 0 && localX <= edge && localZ >= 0 && localZ <= edge) {
                    state.heights![chunk * state.resolution * state.resolution + localZ * state.resolution + localX] =
                        baseTerrainHeight(state.stageX![index]!, state.stageZ![index]!, state.seed) + state.stageResidual![index]!;
                    state.affected![chunk] = 1;
                }
            }
    }
    let affectedChunkCount = 0;
    for (const value of state.affected!)
        affectedChunkCount += value;
    state.generation += 1;
    return Object.freeze({ editCount: edits.length, affectedChunkCount, generation: state.generation });
}
/** AX-TER-005 */
export function sampleTerrainHeight(owner: TerrainWorld, chunkX: number, chunkZ: number, localX: number, localZ: number): number {
    const state = requireTerrainWorld(owner);
    if (!Number.isInteger(chunkX) || chunkX < COORD_MIN || chunkX > COORD_MAX || !Number.isInteger(chunkZ) || chunkZ < COORD_MIN || chunkZ > COORD_MAX
        || !Number.isInteger(localX) || localX < 0 || localX >= state.resolution || !Number.isInteger(localZ) || localZ < 0 || localZ >= state.resolution)
        throw new RangeError("terrain sample coordinate is invalid");
    const edge = state.resolution - 1;
    return terrainHeightMillimetres(state, chunkX * edge + localX, chunkZ * edge + localZ) / 1000;
}
/** AX-TER-006 */
export function writeTerrainChunkHeights(owner: TerrainWorld, handle: number, output: Int32Array): number {
    const state = requireTerrainWorld(owner), count = state.resolution * state.resolution;
    if (!isHandleAlive(state.pool!, handle))
        throw new RangeError("terrain chunk handle is stale");
    if (!(output instanceof Int32Array) || output.length < count)
        throw new RangeError("terrain chunk output is invalid");
    const offset = terrainSlot(handle) * count;
    for (let index = 0; index < count; index += 1)
        output[index] = state.heights![offset + index]!;
    return count;
}
/** AX-TER-007 */
export function readTerrainWorldSnapshot(owner: TerrainWorld): TerrainWorldSnapshot {
    const state = requireTerrainWorld(owner), chunks = [];
    for (let slot = 0; slot < state.capacity; slot += 1)
        if (state.pool!.live[slot] === 1)
            chunks.push(Object.freeze({ handle: state.pool!.generations[slot]!
                    * HANDLE_FACTOR + slot + 1, chunkX: state.chunkX![slot]!, chunkZ: state.chunkZ![slot]! }));
    chunks.sort((left, right) => left.chunkX - right.chunkX
        || left.chunkZ - right.chunkZ);
    const edits: TerrainEdit[] = [];
    for (let slot = 0; slot < state.editCount; slot += 1)
        edits.push(Object.freeze({ globalX: state.editX![slot]!,
            globalZ: state.editZ![slot]!, deltaMillimetres: state.residuals![slot]! }));
    edits.sort((left, right) => left.globalX - right.globalX
        || left.globalZ - right.globalZ);
    return Object.freeze({ seed: state.seed, resolution: state.resolution, spacing: state.spacing, generation: state.generation,
        byteLength: state.byteLength, chunks: Object.freeze(chunks), edits: Object.freeze(edits) });
}
/** AX-TER-008 */
export function destroyTerrainWorld(owner: TerrainWorld): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("terrain world is foreign");
    if (state.closed)
        return;
    state.pool = null;
    state.chunkX = null;
    state.chunkZ = null;
    state.heights = null;
    state.editX = null;
    state.editZ = null;
    state.residuals = null;
    state.tableX = null;
    state.tableZ = null;
    state.tableValues = null;
    state.stageX = null;
    state.stageZ = null;
    state.stageResidual = null;
    state.stageSlots = null;
    state.affected = null;
    state.editCount = 0;
    state.byteLength = 0;
    state.closed = true;
}
