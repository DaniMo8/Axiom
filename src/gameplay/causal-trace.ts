export interface CausalTraceRecord {
    readonly sequence: number;
    readonly parentSequence: number;
    readonly triggerRank: number;
    readonly flags: number;
    readonly payload: string;
}
export interface CausalTrace {
    readonly recordCount: number;
    readonly lostTrees: number;
    readonly truncatedTrees: number;
    readonly byteLength: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface CausalTraceAppendReceipt {
    readonly retainedRecords: number;
    readonly truncated: boolean;
    readonly generation: number;
}
export interface CausalTraceSnapshot {
    readonly records: readonly CausalTraceRecord[];
    readonly lostTrees: number;
    readonly truncatedTrees: number;
    readonly byteLength: number;
    readonly generation: number;
}
interface State {
    sequences: Uint32Array | null;
    parents: Int32Array | null;
    triggerFlags: Uint32Array | null;
    payloadOffsets: Uint32Array | null;
    payloadLengths: Uint32Array | null;
    payload: Uint8Array | null;
    treeLengths: Uint32Array | null;
    recordCount: number;
    payloadCount: number;
    treeCount: number;
    lostTrees: number;
    truncatedTrees: number;
    generation: number;
    byteLength: number;
    closed: boolean;
}
const states = new WeakMap<CausalTrace, State>(), encoder = new TextEncoder(), decoder = new TextDecoder("utf-8", { fatal: true });
function exactFrozenArray(value: unknown): value is readonly unknown[] {
    if (!Array.isArray(value) || !Object.isFrozen(value) || value.length > 1000000)
        return false;
    for (let index = 0; index < value.length; index += 1)
        if (!Object.prototype.hasOwnProperty.call(value, index))
            return false;
    return Reflect.ownKeys(value).length === value.length + 1;
}
function exactFrozenRecord(value: unknown): value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || !Object.isFrozen(value))
        return false;
    const keys = ["flags", "parentSequence", "payload", "sequence", "triggerRank"], own = Reflect.ownKeys(value);
    if (own.length !== keys.length || own.some(key => typeof key !== "string" || !keys.includes(key)))
        return false;
    return keys.every(key => {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        return descriptor !== undefined && "value" in descriptor && descriptor.enumerable;
    });
}
function requireTrace(trace: CausalTrace): State {
    const state = states.get(trace);
    if (state === undefined || state.closed || state.sequences === null || state.parents === null || state.triggerFlags === null
        || state.payloadOffsets === null || state.payloadLengths === null || state.payload === null || state.treeLengths === null
        || !Object.isFrozen(trace))
        throw new TypeError("causal trace is closed or foreign");
    return state;
}
/** AX-TRG-005 */
export function createCausalTrace(recordCapacity: number, payloadCapacity: number): CausalTrace {
    if (!Number.isSafeInteger(recordCapacity) || recordCapacity < 1 || recordCapacity > 1000000
        || !Number.isSafeInteger(payloadCapacity) || payloadCapacity < 0 || payloadCapacity > 67108864)
        throw new RangeError("causal trace capacity is invalid");
    const sequences
    = new Uint32Array(recordCapacity), parents = new Int32Array(recordCapacity), triggerFlags = new Uint32Array(recordCapacity), payloadOffsets
    = new Uint32Array(recordCapacity), payloadLengths = new Uint32Array(recordCapacity), payload = new Uint8Array(payloadCapacity), treeLengths
    = new Uint32Array(recordCapacity), byteLength = sequences.byteLength + parents.byteLength + triggerFlags.byteLength + payloadOffsets.byteLength
        + payloadLengths.byteLength + payload.byteLength + treeLengths.byteLength;
    const state: State = { sequences, parents, triggerFlags, payloadOffsets, payloadLengths, payload, treeLengths,
        recordCount: 0, payloadCount: 0, treeCount: 0, lostTrees: 0, truncatedTrees: 0, generation: 0, byteLength, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, {
        recordCount: { enumerable: true, get: () => state.recordCount }, lostTrees: { enumerable: true, get: () => state.lostTrees },
        truncatedTrees: { enumerable: true, get: () => state.truncatedTrees }, byteLength: { enumerable: true, get: () => state.byteLength },
        generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed },
    })) as CausalTrace;
    states.set(facade, state);
    return facade;
}
function evictOldestTree(state: State): void {
    const removed
    = state.treeLengths![0]!, last = removed - 1, payloadRemoved = removed === 0 ? 0 : state.payloadOffsets![last]! + state.payloadLengths![last]!;
    state.sequences!.copyWithin(0, removed, state.recordCount);
    state.parents!.copyWithin(0, removed, state.recordCount);
    state.triggerFlags!.copyWithin(0, removed, state.recordCount);
    state.payloadOffsets!.copyWithin(0, removed, state.recordCount);
    state.payloadLengths!.copyWithin(0, removed, state.recordCount);
    for (let index = 0; index < state.recordCount - removed; index += 1)
        state.payloadOffsets![index] = state.payloadOffsets![index]! - payloadRemoved;
    state.payload!.copyWithin(0, payloadRemoved, state.payloadCount);
    state.treeLengths!.copyWithin(0, 1, state.treeCount);
    state.recordCount -= removed;
    state.payloadCount -= payloadRemoved;
    state.treeCount -= 1;
    state.lostTrees += 1;
}
/** AX-TRG-006 */
export function appendCausalTraceTree(trace: CausalTrace, records: readonly CausalTraceRecord[]): CausalTraceAppendReceipt {
    const state = requireTrace(trace);
    if (!exactFrozenArray(records) || records.length < 1 || state.generation === Number.MAX_SAFE_INTEGER)
        throw new RangeError("causal trace tree is invalid");
    const payloads: Uint8Array[] = [], seen = new Set<number>();
    for (let index = 0; index < records.length; index += 1) {
        const record = records[index]!;
        if (!exactFrozenRecord(record) || !Number.isSafeInteger(record.sequence) || record.sequence < 0 || record.sequence > 0x7fffffff
            || seen.has(record.sequence) || !Number.isSafeInteger(record.parentSequence)
            || (index === 0 ? record.parentSequence !== -1 : !seen.has(record.parentSequence))
            || !Number.isSafeInteger(record.triggerRank) || record.triggerRank < 0 || record.triggerRank > 0xffffff
            || !Number.isSafeInteger(record.flags) || record.flags < 0 || record.flags > 127 || typeof record.payload !== "string"
            || record.payload !== record.payload.normalize("NFC"))
            throw new TypeError("causal trace record is invalid");
        const bytes = encoder.encode(record.payload);
        if (bytes.length > 4096)
            throw new RangeError("causal trace payload is too large");
        payloads.push(bytes);
        seen.add(record.sequence);
    }
    const maximumRecords = Math.min(records.length, state.sequences!.length);
    let retained = 0, payloadBytes = 0;
    while (retained < maximumRecords && payloadBytes + payloads[retained]!.length <= state.payload!.length) {
        payloadBytes += payloads[retained]!.length;
        retained += 1;
    }
    const omittedRootPayload = retained === 0;
    if (omittedRootPayload) {
        retained = 1;
        payloadBytes = 0;
    }
    const truncated = retained < records.length || omittedRootPayload;
    while (state.treeCount > 0 && (state.recordCount + retained > state.sequences!.length
        || state.payloadCount + payloadBytes > state.payload!.length))
        evictOldestTree(state);
    const recordStart = state.recordCount;
    let payloadCursor = state.payloadCount;
    for (let index = 0; index < retained; index += 1) {
        const target = recordStart + index, record = records[index]!,
        bytes = omittedRootPayload ? new Uint8Array(0) : payloads[index]!, flags = record.flags | (truncated && index === retained - 1 ? 0x80 : 0);
        state.sequences![target] = record.sequence;
        state.parents![target] = record.parentSequence;
        state.triggerFlags![target] = record.triggerRank | flags << 24;
        state.payloadOffsets![target] = payloadCursor;
        state.payloadLengths![target] = bytes.length;
        state.payload!.set(bytes, payloadCursor);
        payloadCursor += bytes.length;
    }
    state.treeLengths![state.treeCount++] = retained;
    state.recordCount += retained;
    state.payloadCount = payloadCursor;
    if (truncated)
        state.truncatedTrees += 1;
    state.generation += 1;
    return Object.freeze({ retainedRecords: retained, truncated, generation: state.generation });
}
/** AX-TRG-007 */
export function readCausalTraceSnapshot(trace: CausalTrace): CausalTraceSnapshot {
    const state = requireTrace(trace), records: CausalTraceRecord[] = [];
    for (let index = 0; index < state.recordCount; index += 1) {
        const packed = state.triggerFlags![index]!, offset = state.payloadOffsets![index]!, length = state.payloadLengths![index]!;
        records.push(Object.freeze({ sequence: state.sequences![index]!, parentSequence: state.parents![index]!,
            triggerRank: packed & 0xffffff, flags: packed >>> 24,
            payload: decoder.decode(state.payload!.subarray(offset, offset + length)) }));
    }
    return Object.freeze({ records: Object.freeze(records), lostTrees: state.lostTrees, truncatedTrees: state.truncatedTrees,
        byteLength: state.byteLength, generation: state.generation });
}
/** AX-TRG-008 */
export function destroyCausalTrace(trace: CausalTrace): void {
    const state = states.get(trace);
    if (state === undefined || !Object.isFrozen(trace))
        throw new TypeError("causal trace is foreign");
    if (!state.closed) {
        state.sequences = null;
        state.parents = null;
        state.triggerFlags = null;
        state.payloadOffsets = null;
        state.payloadLengths = null;
        state.payload = null;
        state.treeLengths = null;
        state.recordCount = 0;
        state.payloadCount = 0;
        state.treeCount = 0;
        state.byteLength = 0;
        state.closed = true;
    }
}
