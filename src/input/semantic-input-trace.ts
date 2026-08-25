export interface SemanticInputTrace {
    readonly componentCount: number;
    readonly capacity: number;
    readonly closed: boolean;
    readonly byteLength: number;
}
export interface SemanticInputTraceSnapshot {
    readonly componentCount: number;
    readonly count: number;
    readonly capacity: number;
    readonly firstTick: number;
    readonly lastTick: number;
    readonly byteLength: number;
    readonly hash: number;
}
interface State {
    values: Int16Array | null;
    ticks: Uint32Array | null;
    contexts: Uint32Array | null;
    remaps: Uint32Array | null;
    count: number;
    bytes: number;
    closed: boolean;
}
const states = new WeakMap<SemanticInputTrace, State>();
function requireTrace(owner: SemanticInputTrace): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || state.values === null
        || !Object.isFrozen(owner))
        throw new TypeError("semantic input trace is closed or foreign");
    return state;
}
function traceHash(state: State, componentCount: number): number {
    let hash = 2166136261;
    const feed = (byte: number) => {
        hash = Math.imul(hash ^ byte, 16777619) >>> 0;
    };
    for (let rank = 0; rank < state.count; rank += 1) {
        for (const value of [state.ticks![rank]!, state.contexts![rank]!, state.remaps![rank]!])
            for (let shift = 0; shift < 32; shift += 8)
                feed(value >>> shift & 255);
        const offset = rank * componentCount;
        for (let component = 0; component < componentCount; component += 1) {
            const value = state.values![offset + component]!;
            feed(value & 255);
            feed(value >>> 8 & 255);
        }
    }
    return hash;
}
/** AX-INP-013 */
export function createSemanticInputTrace(componentCount: number, capacity: number): SemanticInputTrace {
    if (!Number.isInteger(componentCount) || componentCount < 1 || componentCount > 512 || !Number.isInteger(capacity)
        || capacity < 1 || capacity > 36000)
        throw new RangeError("semantic trace dimensions are invalid");
    const bytes = capacity * (componentCount * 2 + 12);
    if (bytes > 8388608)
        throw new RangeError("semantic trace exceeds eight MiB");
    let state: State;
    const owner = Object.freeze(Object.defineProperties({}, { componentCount: { enumerable: true, value: componentCount },
        capacity: { enumerable: true, value: capacity }, closed: { enumerable: true, get: () => state.closed },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : bytes }
    })) as SemanticInputTrace;
    state = { values: new Int16Array(componentCount * capacity), ticks: new Uint32Array(capacity),
        contexts: new Uint32Array(capacity), remaps: new Uint32Array(capacity), count: 0, bytes, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-INP-014 */
export function appendSemanticInputTrace(owner: SemanticInputTrace, tick: number, values: Float32Array, contextMask: number, remapGeneration: number): void {
    const state = requireTrace(owner);
    if (!Number.isInteger(tick) || tick < 0 || tick > 0xffffffff
        || state.count > 0 && tick <= state.ticks![state.count - 1]! || !(values instanceof Float32Array) || values.length !== owner.componentCount
        || !Number.isInteger(contextMask) || contextMask < 0 || contextMask > 0xffffffff || (contextMask & 1) === 0
        || !Number.isInteger(remapGeneration) || remapGeneration < 0 || remapGeneration > 0xffffffff || state.count >= owner.capacity)
        throw new RangeError("semantic trace record is invalid");
    for (const value of values)
        if (!Number.isFinite(value) || value < -1 || value > 1)
            throw new RangeError("semantic trace value is invalid");
    const offset = state.count * owner.componentCount;
    for (let component = 0; component < owner.componentCount; component += 1)
        state.values![offset + component] = Math.round(values[component]! * 32767);
    state.ticks![state.count] = tick;
    state.contexts![state.count] = contextMask;
    state.remaps![state.count] = remapGeneration;
    state.count += 1;
}
/** AX-INP-015 */
export function writeSemanticInputTraceRecord(owner: SemanticInputTrace, rank: number, values: Float32Array, metadata: Uint32Array): void {
    const state = requireTrace(owner);
    if (!Number.isInteger(rank) || rank < 0 || rank >= state.count || !(values instanceof Float32Array)
        || values.length !== owner.componentCount || !(metadata instanceof Uint32Array) || metadata.length !== 3)
        throw new RangeError("semantic trace output is invalid");
    const offset = rank * owner.componentCount;
    for (let component = 0; component < owner.componentCount; component += 1)
        values[component] = state.values![offset + component]! / 32767;
    metadata[0] = state.ticks![rank]!;
    metadata[1] = state.contexts![rank]!;
    metadata[2] = state.remaps![rank]!;
}
/** AX-INP-016 */
export function hashSemanticInputTrace(owner: SemanticInputTrace): number { const state = requireTrace(owner); return traceHash(state, owner.componentCount); }
/** AX-INP-017 */
export function readSemanticInputTraceSnapshot(owner: SemanticInputTrace): SemanticInputTraceSnapshot {
    const state = requireTrace(owner);
    return Object.freeze({ componentCount: owner.componentCount, count: state.count, capacity: owner.capacity,
        firstTick: state.count === 0 ? -1 : state.ticks![0]!, lastTick: state.count === 0 ? -1 : state.ticks![state.count - 1]!,
        byteLength: state.bytes, hash: traceHash(state, owner.componentCount) });
}
/** AX-INP-018 */
export function destroySemanticInputTrace(owner: SemanticInputTrace): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("semantic input trace is foreign");
    if (state.closed)
        return;
    state.values = null;
    state.ticks = null;
    state.contexts = null;
    state.remaps = null;
    state.closed = true;
}
