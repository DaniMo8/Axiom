export interface CanonicalRenderWorkQueue {
    readonly capacity: number;
    readonly count: number;
    readonly indices: Uint32Array;
    readonly byteLength: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface CanonicalRenderWorkMetrics {
    readonly capacity: number;
    readonly count: number;
    readonly byteLength: number;
    readonly generation: number;
}
interface State {
    capacity: number;
    count: number;
    generation: number;
    closed: boolean;
    indices: Uint32Array;
    scratch: Uint32Array;
    stateKeys: Uint32Array;
    counts: Uint32Array;
    byteLength: number;
}
const states = new WeakMap<CanonicalRenderWorkQueue, State>();
function requireQueue(queue: CanonicalRenderWorkQueue): State {
    const state = states.get(queue);
    if (state === undefined || state.closed || !Object.isFrozen(queue))
        throw new TypeError("render-work queue is unavailable");
    return state;
}
function validateColumns(state:
State, count: number, pass: Uint32Array, program: Uint32Array, material: Uint32Array, primitive: Uint32Array, entityOrder: Uint32Array): void {
    if (!Number.isInteger(count) || count < 0 || count > state.capacity || [pass, program, material, primitive, entityOrder]
        .some(column => !(column instanceof Uint32Array) || column.length < count || column.buffer === state.indices.buffer
        || column.buffer === state.scratch.buffer || column.buffer === state.stateKeys.buffer || column.buffer === state.counts.buffer))
        throw new RangeError("render-work columns are invalid");
    for (let item = 0; item < count; item += 1)
        if (pass[item]! > 3 || program[item]! > 31 || material[item]! > 4095
            || primitive[item]! > 4095 || entityOrder[item]! > 99999)
            throw new RangeError("render-work key is invalid");
}
function radixField(source: Uint32Array, target: Uint32Array, length: number, values: Uint32Array, counts: Uint32Array): void {
    for (let shift = 0; shift < 32; shift += 8) {
        counts.fill(0);
        for (let index = 0; index < length; index += 1) {
            const bucket = values[source[index]!]! >>> shift & 255;
            counts[bucket] = counts[bucket]! + 1;
        }
        let offset = 0;
        for (let bucket = 0; bucket < 256; bucket += 1) {
            const size = counts[bucket]!;
            counts[bucket] = offset;
            offset += size;
        }
        for (let index = 0; index < length; index += 1) {
            const item = source[index]!, bucket = values[item]! >>> shift & 255;
            target[counts[bucket]!] = item;
            counts[bucket] = counts[bucket]! + 1;
        }
        source.set(target.subarray(0, length), 0);
    }
}
/** AX-REN-007 */
export function createCanonicalRenderWorkQueue(capacity: number): CanonicalRenderWorkQueue {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000)
        throw new RangeError("render-work capacity is invalid");
    const indices = new Uint32Array(capacity), scratch = new Uint32Array(capacity), stateKeys = new Uint32Array(capacity);
    const counts = new Uint32Array(256), byteLength = indices.byteLength + scratch.byteLength + stateKeys.byteLength + counts.byteLength;
    const state: State = { capacity, count: 0, generation: 0, closed: false, indices, scratch, stateKeys, counts, byteLength };
    let facade: CanonicalRenderWorkQueue;
    facade = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, get: () => state.closed ? 0 : state.capacity },
        count: { enumerable: true, get: () => state.closed ? 0 : state.count }, indices: { enumerable: true, get: () => state.indices },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : state.byteLength }, generation: { enumerable: true,
            get: () => state.closed ? 0 : state.generation }, closed: { enumerable: true, get: () => state.closed } })) as CanonicalRenderWorkQueue;
    states.set(facade, state);
    return facade;
}
/** AX-REN-008 */
export function buildCanonicalRenderWorkQueue(queue: CanonicalRenderWorkQueue,
count: number, pass: Uint32Array, program: Uint32Array, material: Uint32Array, primitive: Uint32Array, entityOrder: Uint32Array): number {
    const state = requireQueue(queue);
    validateColumns(state, count, pass, program, material, primitive, entityOrder);
    if (state.generation >= Number.MAX_SAFE_INTEGER)
        throw new RangeError("render-work generation is exhausted");
    for (let item = 0; item < count; item += 1) {
        state.scratch[item] = item;
        state.stateKeys[item] = (pass[item]! << 29 | program[item]! << 24 | material[item]! << 12 | primitive[item]!) >>> 0;
    }
    radixField(state.scratch, state.indices, count, entityOrder, state.counts);
    radixField(state.scratch, state.indices, count, state.stateKeys, state.counts);
    state.indices.set(state.scratch.subarray(0, count), 0);
    state.count = count;
    state.generation += 1;
    return count;
}
/** AX-REN-009 */
export function readCanonicalRenderWorkMetrics(queue: CanonicalRenderWorkQueue): CanonicalRenderWorkMetrics {
    const state = requireQueue(queue);
    return Object.freeze({ capacity: state.capacity, count: state.count,
        byteLength: state.byteLength, generation: state.generation });
}
/** AX-REN-010 */
export function validateCanonicalRenderWorkQueue(queue:
CanonicalRenderWorkQueue, pass: Uint32Array, program: Uint32Array, material: Uint32Array, primitive: Uint32Array, entityOrder: Uint32Array): boolean {
    const state = requireQueue(queue);
    validateColumns(state, state.count, pass, program, material, primitive, entityOrder);
    const seen = new Uint8Array(state.count);
    let priorState = 0, priorEntity = 0, priorIndex = 0;
    for (let ordered = 0; ordered < state.count; ordered += 1) {
        const item = state.indices[ordered]!;
        if (item >= state.count || seen[item] !== 0)
            throw new Error("render-work permutation is corrupt");
        seen[item] = 1;
        const key = (pass[item]! << 29 | program[item]! << 24 | material[item]! << 12 | primitive[item]!) >>> 0;
        const entity = entityOrder[item]!;
        if (ordered > 0 && (key < priorState || key === priorState && (entity < priorEntity
            || entity === priorEntity && item < priorIndex)))
            throw new Error("render-work order is corrupt");
        priorState = key;
        priorEntity = entity;
        priorIndex = item;
    }
    return true;
}
/** AX-REN-011 */
export function destroyCanonicalRenderWorkQueue(queue: CanonicalRenderWorkQueue): void {
    const state = states.get(queue);
    if (state === undefined || !Object.isFrozen(queue))
        throw new TypeError("render-work queue is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.capacity = 0;
    state.count = 0;
    state.byteLength = 0;
    state.indices = state.scratch = state.stateKeys = state.counts = new Uint32Array(0);
}
