import { applyPhysicsBodyImpulse,
resolvePhysicsBodyHandle, setPhysicsKinematicVelocity, stepPhysicsWorld, teleportPhysicsBody, type PhysicsWorld } from "./physics-world.ts";
const DURABLE = /^[0-9a-f]{32}$/u, ZERO = "00000000000000000000000000000000", LIMIT = 10000, RECORD_BYTES = 56, HEADER_BYTES = 16;
export type PhysicsReplayCommandKind = "impulse" | "kinematicVelocity" | "teleport" | "step";
export interface PhysicsReplayTrace {
    readonly capacity: number;
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface PhysicsReplayCommandSnapshot {
    readonly tick: number;
    readonly kind: PhysicsReplayCommandKind;
    readonly bodyId: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly expectedHash: number;
}
export interface PhysicsReplaySnapshot {
    readonly count: number;
    readonly generation: number;
    readonly byteLength: number;
    readonly commands: readonly PhysicsReplayCommandSnapshot[];
}
interface State {
    ticks: Uint32Array | null;
    kinds: Uint8Array | null;
    bodyWords: Uint32Array | null;
    vectors: Float64Array | null;
    hashes: Uint32Array | null;
    capacity: number;
    count: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<PhysicsReplayTrace, State>();
function requireReplayTrace(owner: PhysicsReplayTrace): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.ticks === null
        || !Object.isFrozen(owner))
        throw new TypeError("physics replay trace is closed or foreign");
    return state;
}
function parseReplayId(id: string, target: Uint32Array, offset: number): void {
    if (!DURABLE.test(id))
        throw new RangeError("physics replay body ID is invalid");
    for (let word = 0; word < 4; word += 1)
        target[offset + word] = Number.parseInt(id.slice(word * 8, word * 8 + 8), 16) >>> 0;
}
function formatReplayId(words: Uint32Array, offset: number): string {
    let id = "";
    for (let word = 0; word < 4; word += 1)
        id += words[offset + word]!.toString(16).padStart(8, "0");
    return id;
}
function replayChecksum(bytes: Uint8Array, length: number): number {
    let hash = 0x811c9dc5;
    for (let index = 0; index < length; index += 1)
        hash = Math.imul(hash ^ bytes[index]!, 0x01000193) >>> 0;
    return hash;
}
function validateReplaySequence(ticks:
Uint32Array, kinds: Uint8Array, bodyWords: Uint32Array, vectors: Float64Array, hashes: Uint32Array, count: number): void {
    let lastTick = 0, lastKind = 4;
    for (let index = 0; index < count; index += 1) {
        const tick = ticks[index]!, kind = kinds[index]!, body = index * 4, vector = index * 3;
        if (tick < 1 || kind < 1 || kind
            > 4 || tick < lastTick || tick > lastTick + 1 || (tick === lastTick && lastKind === 4) || (tick > lastTick && lastTick !== 0 && lastKind !== 4))
            throw new RangeError("physics replay sequence is invalid");
        if (kind === 4) {
            if (bodyWords[body] !== 0 || bodyWords[body + 1] !== 0 || bodyWords[body + 2] !== 0 || bodyWords[body + 3] !== 0
                || vectors[vector] !== 0 || vectors[vector + 1] !== 0 || vectors[vector + 2] !== 0)
                throw new RangeError("physics replay step is invalid");
        }
        else {
            if (bodyWords[body] === 0 && bodyWords[body + 1] === 0 && bodyWords[body + 2] === 0 && bodyWords[body + 3] === 0 || hashes[index] !== 0
                || !Number.isFinite(vectors[vector]) || !Number.isFinite(vectors[vector + 1]) || !Number.isFinite(vectors[vector + 2])
                || Math.abs(vectors[vector]!) > LIMIT || Math.abs(vectors[vector + 1]!) > LIMIT || Math.abs(vectors[vector + 2]!) > LIMIT)
                throw new RangeError("physics replay command is invalid");
        }
        lastTick = tick;
        lastKind = kind;
    }
    if (count > 0 && lastKind !== 4)
        throw new RangeError("physics replay final tick is incomplete");
}
/** AX-PHY-053 */
export function createPhysicsReplayTrace(capacity: number): PhysicsReplayTrace {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 262144)
        throw new RangeError("physics replay capacity is invalid");
    const ticks = new Uint32Array(capacity), kinds
    = new Uint8Array(capacity), bodyWords = new Uint32Array(capacity * 4), vectors = new Float64Array(capacity * 3), hashes = new Uint32Array(capacity),
    arrays = [ticks, kinds, bodyWords, vectors, hashes], state: State = { ticks, kinds, bodyWords, vectors, hashes, capacity, count: 0, generation: 0,
        byteLength: arrays.reduce((sum, array) => sum + array.byteLength, 0), closed: false };
    const owner
    = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity }, count: { enumerable: true, get: () => state.count },
        generation: { enumerable: true, get: () => state.generation }, byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength },
        closed: { enumerable: true, get: () => state.closed } })) as PhysicsReplayTrace;
    states.set(owner, state);
    return owner;
}
/** AX-PHY-054 */
export function appendPhysicsReplayCommand(owner:
PhysicsReplayTrace, tick: number, kind: PhysicsReplayCommandKind, bodyId: string, x: number, y: number, z: number, expectedHash: number): void {
    const state = requireReplayTrace(owner);
    if (state.count >= state.capacity || !Number.isInteger(tick) || tick < 1 || tick > 0xffffffff
        || !Number.isInteger(expectedHash)
        || expectedHash < 0 || expectedHash > 0xffffffff || !(["impulse", "kinematicVelocity", "teleport", "step"] as const).includes(kind))
        throw new RangeError("physics replay command header is invalid");
    const previous = state.count - 1, lastTick = previous >= 0 ? state.ticks![previous]! : 0, lastKind = previous >= 0 ? state.kinds![previous]! : 4;
    if (tick < lastTick || tick > lastTick + 1 || (tick === lastTick && lastKind === 4) || (tick > lastTick && lastTick !== 0 && lastKind !== 4))
        throw new RangeError("physics replay command order is invalid");
    const kindCode = kind === "impulse" ? 1 : kind === "kinematicVelocity" ? 2 : kind === "teleport" ? 3 : 4, bodyOffset = state.count * 4;
    if (kindCode === 4) {
        if (bodyId !== ZERO || x !== 0 || y !== 0 || z !== 0)
            throw new RangeError("physics replay step payload is invalid");
    }
    else if (bodyId === ZERO || !DURABLE.test(bodyId) || expectedHash !== 0 || ![x, y, z].every(value => Number.isFinite(value) && Math.abs(value) <= LIMIT))
        throw new RangeError("physics replay body command is invalid");
    parseReplayId(bodyId, state.bodyWords!, bodyOffset);
    const vector = state.count * 3;
    state.ticks![state.count] = tick;
    state.kinds![state.count] = kindCode;
    state.vectors![vector] = x;
    state.vectors![vector + 1] = y;
    state.vectors![vector + 2] = z;
    state.hashes![state.count] = expectedHash;
    state.count += 1;
    state.generation += 1;
}
/** AX-PHY-055 */
export function encodePhysicsReplayTrace(owner: PhysicsReplayTrace): Uint8Array {
    const state = requireReplayTrace(owner);
    validateReplaySequence(state.ticks!, state.kinds!, state.bodyWords!, state.vectors!, state.hashes!, state.count);
    const bytes = new Uint8Array(HEADER_BYTES + state.count * RECORD_BYTES + 4), view = new DataView(bytes.buffer);
    bytes.set([65, 88, 80, 82, 49, 0, 0, 0]);
    view.setUint32(8, 1, true);
    view.setUint32(12, state.count, true);
    for (let index = 0; index < state.count; index += 1) {
        const record = HEADER_BYTES + index * RECORD_BYTES, body = index * 4, vector = index * 3;
        view.setUint32(record, state.ticks![index]!, true);
        view.setUint8(record + 4, state.kinds![index]!);
        for (let word = 0; word < 4; word += 1)
            view.setUint32(record + 8 + word * 4, state.bodyWords![body + word]!, true);
        view.setFloat64(record + 24, state.vectors![vector]!, true);
        view.setFloat64(record + 32, state.vectors![vector + 1]!, true);
        view.setFloat64(record + 40, state.vectors![vector + 2]!, true);
        view.setUint32(record + 48, state.hashes![index]!, true);
    }
    view.setUint32(bytes.length - 4, replayChecksum(bytes, bytes.length - 4), true);
    return bytes;
}
/** AX-PHY-056 */
export function decodePhysicsReplayTrace(bytes: Uint8Array): PhysicsReplayTrace {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < HEADER_BYTES + 4)
        throw new RangeError("physics replay bytes are invalid");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes[0] !== 65 || bytes[1] !== 88 || bytes[2] !== 80 || bytes[3] !== 82 || bytes[4] !== 49 || bytes[5] !== 0 || bytes[6] !== 0 || bytes[7] !== 0
        || view.getUint32(8, true) !== 1)
        throw new RangeError("physics replay header is invalid");
    const count = view.getUint32(12, true);
    if (count < 1 || count > 262144 || bytes.byteLength !== HEADER_BYTES + count * RECORD_BYTES + 4
        || view.getUint32(bytes.byteLength - 4, true) !== replayChecksum(bytes, bytes.byteLength - 4))
        throw new RangeError("physics replay length or checksum is invalid");
    const owner = createPhysicsReplayTrace(count), state = requireReplayTrace(owner);
    try {
        for (let index = 0; index < count; index += 1) {
            const record = HEADER_BYTES + index * RECORD_BYTES, body = index * 4, vector = index * 3;
            if (view.getUint8(record
                + 5) !== 0 || view.getUint8(record + 6) !== 0 || view.getUint8(record + 7) !== 0 || view.getUint32(record + 52, true) !== 0)
                throw new RangeError("physics replay padding is invalid");
            state.ticks![index] = view.getUint32(record, true);
            state.kinds![index] = view.getUint8(record + 4);
            for (let word = 0; word < 4; word += 1)
                state.bodyWords![body + word] = view.getUint32(record + 8 + word * 4, true);
            state.vectors![vector] = view.getFloat64(record + 24, true);
            state.vectors![vector + 1] = view.getFloat64(record + 32, true);
            state.vectors![vector + 2] = view.getFloat64(record + 40, true);
            state.hashes![index] = view.getUint32(record + 48, true);
        }
        validateReplaySequence(state.ticks!, state.kinds!, state.bodyWords!, state.vectors!, state.hashes!, count);
        state.count = count;
        state.generation = 1;
        return owner;
    }
    catch (error) {
        destroyPhysicsReplayTrace(owner);
        throw error;
    }
}
/** AX-PHY-057 */
export function replayPhysicsTrace(owner: PhysicsReplayTrace, world: PhysicsWorld, output: Uint32Array): void {
    const state = requireReplayTrace(owner);
    if (!(output instanceof Uint32Array) || output.length < 4 || world.tick !== 0)
        throw new RangeError("physics replay target is invalid");
    validateReplaySequence(state.ticks!, state.kinds!, state.bodyWords!, state.vectors!, state.hashes!, state.count);
    let steps = 0, lastHash = 0;
    for (let index = 0; index < state.count; index += 1) {
        const kind = state.kinds![index]!, tick = state.ticks![index]!, vector = index * 3;
        if (tick !== world.tick + 1)
            throw new Error("physics replay tick diverged");
        if (kind === 4) {
            const receipt = stepPhysicsWorld(world, tick);
            steps += 1;
            lastHash = receipt.stateHash;
            if (receipt.stateHash !== state.hashes![index])
                throw new Error(`physics replay hash diverged at tick ${tick}`);
            continue;
        }
        const handle = resolvePhysicsBodyHandle(world, formatReplayId(state.bodyWords!, index * 4));
        if (handle === 0)
            throw new Error("physics replay body is missing");
        const x = state.vectors![vector]!, y = state.vectors![vector + 1]!, z = state.vectors![vector + 2]!;
        if (kind === 1)
            applyPhysicsBodyImpulse(world, handle, x, y, z);
        else if (kind === 2)
            setPhysicsKinematicVelocity(world, handle, x, y, z);
        else
            teleportPhysicsBody(world, handle, x, y, z, true);
    }
    output[0] = state.count;
    output[1] = steps;
    output[2] = world.tick;
    output[3] = lastHash;
}
/** AX-PHY-058 */
export function readPhysicsReplaySnapshot(owner: PhysicsReplayTrace): PhysicsReplaySnapshot {
    const state = requireReplayTrace(owner), commands: PhysicsReplayCommandSnapshot[] = [];
    for (let index = 0; index < state.count; index += 1) {
        const kind = state.kinds![index]!, vector = index * 3;
        commands.push(Object.freeze({ tick: state.ticks![index]!,
            kind: kind === 1 ?
                "impulse" : kind === 2 ? "kinematicVelocity" : kind === 3 ? "teleport" : "step", bodyId: formatReplayId(state.bodyWords!, index * 4),
            x: state.vectors![vector]!, y: state.vectors![vector + 1]!, z: state.vectors![vector + 2]!, expectedHash: state.hashes![index]! }));
    }
    return Object.freeze({ count: state.count, generation: state.generation, byteLength: state.byteLength, commands: Object.freeze(commands) });
}
/** AX-PHY-059 */
export function clearPhysicsReplayTrace(owner: PhysicsReplayTrace): void {
    const state = requireReplayTrace(owner);
    state.ticks!.fill(0, 0, state.count);
    state.kinds!.fill(0, 0, state.count);
    state.bodyWords!.fill(0, 0, state.count * 4);
    state.vectors!.fill(0, 0, state.count * 3);
    state.hashes!.fill(0, 0, state.count);
    state.count = 0;
    state.generation += 1;
}
/** AX-PHY-060 */
export function destroyPhysicsReplayTrace(owner: PhysicsReplayTrace): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("physics replay trace is foreign");
    if (state.closed)
        return;
    state.ticks = null;
    state.kinds = null;
    state.bodyWords = null;
    state.vectors = null;
    state.hashes = null;
    state.count = 0;
    state.byteLength = 0;
    state.closed = true;
}
