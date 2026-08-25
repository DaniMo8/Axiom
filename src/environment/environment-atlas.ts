import { acquireHandle, createHandlePool, isHandleAlive, releaseHandle, type HandlePool } from "../core/handle-pool.ts";
const CELLS = 256, CHANNELS = 5, HANDLE_FACTOR = 1048576;
export interface EnvironmentCommand {
    readonly handle: number;
    readonly x: number;
    readonly z: number;
    readonly windX: number;
    readonly windZ: number;
    readonly wetness: number;
    readonly heat: number;
    readonly disturbance: number;
}
export interface EnvironmentAtlas {
    readonly tileCapacity: number;
    readonly tileCount: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface EnvironmentReceipt {
    readonly commandCount: number;
    readonly generation: number;
}
interface State {
    pool: HandlePool | null;
    tileX: Int32Array | null;
    tileZ: Int32Array | null;
    values: Float32Array | null;
    stageSlots: Uint32Array | null;
    stageValues: Float32Array | null;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<EnvironmentAtlas, State>();
function requireAtlas(owner: EnvironmentAtlas): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.pool === null
        || state.values === null || !Object.isFrozen(owner))
        throw new TypeError("environment atlas is closed or foreign");
    return state;
}
function atlasSlot(handle: number): number { return handle % HANDLE_FACTOR - 1; }
function clampEnvironment(channel: number, value: number): number {
    if (channel < 2)
        return Math.max(-100, Math.min(100, value));
    if (channel === 3)
        return Math.max(0, Math.min(2000, value));
    return Math.max(0, Math.min(1, value));
}
/** AX-ENV-001 */
export function createEnvironmentAtlas(tileCapacity: number): EnvironmentAtlas {
    if (!Number.isInteger(tileCapacity) || tileCapacity < 1 || tileCapacity > 128)
        throw new RangeError("environment tile capacity is invalid");
    const pool = createHandlePool(tileCapacity), tileX = new Int32Array(tileCapacity),
    tileZ = new Int32Array(tileCapacity), values = new Float32Array(tileCapacity * CELLS * CHANNELS), stageSlots = new Uint32Array(4096), stageValues
    = new Float32Array(4096 * CHANNELS), byteLength = pool.generations.byteLength + pool.live.byteLength + pool.nextFree.byteLength + tileX.byteLength
        + tileZ.byteLength + values.byteLength + stageSlots.byteLength + stageValues.byteLength;
    if (byteLength > 50331648)
        throw new RangeError("environment atlas exceeds 48 MiB");
    let state: State;
    const facade = Object.freeze(Object.defineProperties({}, {
        tileCapacity: { enumerable: true, value: tileCapacity }, tileCount: { enumerable: true, get: () => state.closed ? 0 : state.pool!.liveCount },
        generation: { enumerable: true, get: () => state.generation }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed }
    })), owner = facade as EnvironmentAtlas;
    state = { pool, tileX, tileZ, values, stageSlots,
        stageValues, generation: 0, byteLength, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-ENV-002 */
export function allocateEnvironmentTile(owner: EnvironmentAtlas, tileX: number, tileZ: number): number {
    const state = requireAtlas(owner);
    if (!Number.isInteger(tileX) || tileX < -1048576 || tileX > 1048575 || !Number.isInteger(tileZ) || tileZ < -1048576 || tileZ > 1048575)
        throw new RangeError("environment tile coordinate is invalid");
    for (let slot = 0; slot < owner.tileCapacity; slot += 1)
        if (state.pool!.live[slot] === 1
            && state.tileX![slot] === tileX && state.tileZ![slot] === tileZ)
            throw new RangeError("environment tile is duplicate");
    const handle = acquireHandle(state.pool!);
    if (handle === 0)
        throw new RangeError("environment tile capacity is exhausted");
    const slot = atlasSlot(handle);
    state.tileX![slot] = tileX;
    state.tileZ![slot] = tileZ;
    state.values!.fill(0, slot * CELLS * CHANNELS, (slot + 1) * CELLS * CHANNELS);
    state.generation += 1;
    return handle;
}
/** AX-ENV-003 */
export function releaseEnvironmentTile(owner: EnvironmentAtlas, handle: number): void {
    const state = requireAtlas(owner);
    if (!isHandleAlive(state.pool!, handle))
        throw new RangeError("environment tile handle is stale");
    const slot = atlasSlot(handle);
    state.values!.fill(0, slot * CELLS * CHANNELS, (slot + 1) * CELLS * CHANNELS);
    state.tileX![slot] = 0;
    state.tileZ![slot] = 0;
    releaseHandle(state.pool!, handle);
    state.generation += 1;
}
/** AX-ENV-004 */
export function applyEnvironmentCommands(owner: EnvironmentAtlas, commands: readonly Readonly<EnvironmentCommand>[]): EnvironmentReceipt {
    const state = requireAtlas(owner);
    if (!Array.isArray(commands) || !Object.isFrozen(commands) || commands.length < 1 || commands.length > 4096)
        throw new RangeError("environment command batch is invalid");
    for (let index = 0; index < commands.length; index += 1) {
        const command = commands[index]!;
        if (!Object.isFrozen(command) || !isHandleAlive(state.pool!, command.handle) || !Number.isInteger(command.x) || command.x < 0 || command.x > 15
            || !Number.isInteger(command
                .z) || command.z < 0 || command.z > 15 || ![command.windX, command.windZ, command.wetness, command.heat, command.disturbance]
            .every(value => Number.isFinite(value) && Math.abs(value) <= 1000))
            throw new RangeError("environment command is invalid");
        const slot = atlasSlot(command.handle), cell = slot * CELLS + command.z * 16 + command.x;
        for (let prior = 0; prior < index; prior += 1) {
            const value = commands[prior]!;
            if (value.handle === command.handle && value.x === command.x && value.z === command.z)
                throw new RangeError("environment command is duplicate");
        }
        state.stageSlots![index] = cell;
        const deltas = [command.windX, command.windZ, command.wetness, command.heat, command.disturbance];
        for (let channel = 0; channel < CHANNELS; channel += 1)
            state.stageValues![index * CHANNELS
                + channel] = Math.fround(clampEnvironment(channel, state.values![cell * CHANNELS + channel]! + deltas[channel]!));
    }
    for (let index = 0; index < commands.length; index += 1) {
        const cell = state.stageSlots![index]!;
        for (let channel = 0; channel < CHANNELS; channel += 1)
            state.values![cell * CHANNELS + channel] = state.stageValues![index * CHANNELS + channel]!;
    }
    state.generation += 1;
    return Object.freeze({ commandCount: commands.length, generation: state.generation });
}
/** AX-ENV-005 */
export function writeEnvironmentSample(owner: EnvironmentAtlas, handle: number, x: number, z: number, output: Float32Array): number {
    const state = requireAtlas(owner);
    if (!isHandleAlive(state.pool!, handle) || !Number.isInteger(x) || x < 0 || x > 15 || !Number.isInteger(z) || z < 0 || z > 15
        || !(output instanceof Float32Array) || output.length < CHANNELS)
        throw new RangeError("environment sample input is invalid");
    const cell = (atlasSlot(handle) * CELLS + z * 16 + x) * CHANNELS;
    for (let channel = 0; channel < CHANNELS; channel += 1)
        output[channel] = state.values![cell + channel]!;
    return CHANNELS;
}
/** AX-ENV-006 */
export function readEnvironmentAtlasSnapshot(owner: EnvironmentAtlas) {
    const state = requireAtlas(owner), tiles = [];
    for (let slot = 0; slot < owner.tileCapacity; slot += 1)
        if (state.pool!.live[slot] === 1)
            tiles.push(Object.freeze({ handle: state.pool!.generations[slot]! * HANDLE_FACTOR + slot + 1, tileX: state.tileX![slot]!,
                tileZ: state.tileZ![slot]! }));
    return Object.freeze({ generation: state.generation, byteLength: state.byteLength, tiles: Object.freeze(tiles) });
}
/** AX-ENV-007 */
export function destroyEnvironmentAtlas(owner: EnvironmentAtlas): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("environment atlas is foreign");
    if (state.closed)
        return;
    state.pool = null;
    state.tileX = null;
    state.tileZ = null;
    state.values = null;
    state.stageSlots = null;
    state.stageValues = null;
    state.byteLength = 0;
    state.closed = true;
}
