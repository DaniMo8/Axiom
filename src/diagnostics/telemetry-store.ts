export type TelemetryKind = "counter" | "gauge" | "histogram";
export type TelemetryPrivacy = "public" | "local" | "project";
export interface TelemetryDefinition {
    readonly id: string;
    readonly kind: TelemetryKind;
    readonly privacy: TelemetryPrivacy;
}
export interface TelemetryStore {
    readonly metricCount: number;
    readonly traceCapacity: number;
    readonly closed: boolean;
}
export interface TelemetryStoreSnapshot {
    readonly metricCount: number;
    readonly generation: number;
    readonly traceCount: number;
    readonly lostTraceCount: number;
    readonly nextTraceSequence: number;
    readonly allocatedBytes: number;
    readonly wrapResetCount: number;
    readonly closed: boolean;
}
export interface TelemetrySnapshotDefinition extends TelemetryDefinition {
    readonly sourceIndex: number;
}
export interface TelemetrySnapshot {
    readonly definitions: readonly TelemetrySnapshotDefinition[];
    readonly metricIndices: Uint16Array;
    readonly values: Float64Array;
    readonly histogramCounts: Uint32Array;
    readonly traceSequences: Uint32Array;
    readonly traceParents: Uint32Array;
    readonly traceMetricIndices: Uint16Array;
    readonly traceValues: Float64Array;
    readonly generation: number;
    readonly lostTraceCount: number;
    readonly byteLength: number;
}
interface StoreState {
    definitions: TelemetryDefinition[] | null;
    stamps: Uint32Array | null;
    values: Float64Array | null;
    histograms: Uint32Array | null;
    traceSequences: Uint32Array | null;
    traceParents: Uint32Array | null;
    traceMetrics: Uint16Array | null;
    traceValues: Float64Array | null;
    generation: number;
    traceStart: number;
    traceCount: number;
    lostTraceCount: number;
    nextTraceSequence: number;
    allocatedBytes: number;
    wrapResetCount: number;
    closed: boolean;
}
const stores = new WeakMap<TelemetryStore, StoreState>();
const PRIVACY_LEVEL = Object.freeze({ public: 0, local: 1, project: 2 });
function requireTelemetryStore(owner: TelemetryStore): StoreState {
    const state = stores.get(owner);
    if (state === undefined || state.closed
        || !Object.isFrozen(owner) || state.definitions === null || state.stamps === null || state.values === null || state.histograms === null
        || state.traceSequences === null || state.traceParents === null || state.traceMetrics === null || state.traceValues === null)
        throw new TypeError("telemetry store is closed or foreign");
    return state;
}
function copyTelemetryDefinitions(definitions: readonly TelemetryDefinition[]): TelemetryDefinition[] {
    if (!Array.isArray(definitions)
        || !Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 65535)
        throw new TypeError("telemetry definitions are invalid");
    const copied: TelemetryDefinition[] = [];
    let previous = "";
    for (const definition of definitions) {
        if (definition === null
            || Object.getPrototypeOf(definition) !== Object.prototype || !Object.isFrozen(definition))
            throw new TypeError("telemetry definition is invalid");
        const descriptors = Object.getOwnPropertyDescriptors(definition), keys = Object.keys(descriptors).sort();
        if (keys.join(",") !== "id,kind,privacy"
            || keys.some(key => descriptors[key]!.get !== undefined || descriptors[key]!.set !== undefined))
            throw new TypeError("telemetry definition shape is invalid");
        const { id, kind, privacy } = definition;
        if (typeof id !== "string" || !/^[a-z][a-z0-9]*(?:[.][a-z0-9]+)*$/u.test(id) || id.length > 64
            || kind !== "counter" && kind !== "gauge" && kind !== "histogram" || privacy !== "public" && privacy !== "local" && privacy !== "project"
            || id <= previous)
            throw new RangeError("telemetry definition value is invalid");
        previous = id;
        copied.push(Object.freeze({ id, kind, privacy }));
    }
    return copied;
}
function telemetryHistogramBucket(value: number): number {
    const magnitude = Math.abs(value);
    if (magnitude === 0)
        return 0;
    for (let bucket = 1, exponent = -8; bucket < 15; bucket += 1, exponent += 4)
        if (magnitude < 2 ** exponent)
            return bucket;
    return 15;
}
function telemetryDefinitionBytes(definitions: readonly TelemetryDefinition[]): number {
    let bytes = 0;
    for (const definition of definitions)
        bytes += new TextEncoder().encode(definition.id).byteLength + 16;
    return bytes;
}
/** AX-DIA-003 */
export function createTelemetryStore(definitions: readonly TelemetryDefinition[], traceCapacity: number): TelemetryStore {
    if (!Number.isInteger(traceCapacity) || traceCapacity < 0 || traceCapacity > 65536)
        throw new RangeError("telemetry trace capacity is invalid");
    const copied = copyTelemetryDefinitions(definitions), metricCount = copied.length, allocatedBytes = telemetryDefinitionBytes(copied)
        + metricCount * 76 + traceCapacity * 18;
    if (allocatedBytes > 16777216)
        throw new RangeError("telemetry memory budget exceeded");
    let state: StoreState;
    const owner = Object.freeze(Object.defineProperties({}, { metricCount: { enumerable: true, value: metricCount },
        traceCapacity: { enumerable: true, value: traceCapacity }, closed: { enumerable: true, get: () => state.closed } })) as TelemetryStore;
    state = { definitions: copied, stamps: new Uint32Array(metricCount), values: new Float64Array(metricCount),
        histograms: new Uint32Array(metricCount * 16), traceSequences: new Uint32Array(traceCapacity), traceParents: new Uint32Array(traceCapacity),
        traceMetrics: new Uint16Array(traceCapacity), traceValues: new Float64Array(traceCapacity), generation: 1, traceStart: 0, traceCount: 0,
        lostTraceCount: 0, nextTraceSequence: 1, allocatedBytes, wrapResetCount: 0, closed: false };
    stores.set(owner, state);
    return owner;
}
/** AX-DIA-004 */
export function beginTelemetryFrame(owner: TelemetryStore, steps = 1): number {
    const state = requireTelemetryStore(owner);
    if (!Number.isInteger(steps) || steps < 1 || steps > 4294967295)
        throw new RangeError("telemetry frame steps are invalid");
    const total = state.generation - 1 + steps, wraps = Math.floor(total / 4294967295);
    if (wraps > 0) {
        state.stamps!.fill(0);
        state.values!.fill(0);
        state.histograms!.fill(0);
        state.wrapResetCount += wraps;
    }
    state.generation = total % 4294967295 + 1;
    return state.generation;
}
/** AX-DIA-005 */
export function recordTelemetryValue(owner: TelemetryStore, metricIndex: number, value: number): void {
    const state = requireTelemetryStore(owner);
    if (!Number.isInteger(metricIndex) || metricIndex < 0 || metricIndex >= owner.metricCount || !Number.isFinite(value))
        throw new RangeError("telemetry value is invalid");
    const definition = state.definitions![metricIndex]!;
    if (definition.kind === "counter" && value < 0)
        throw new RangeError("telemetry counter is invalid");
    if (state.stamps![metricIndex] !== state.generation) {
        state.stamps![metricIndex] = state.generation;
        state.values![metricIndex] = 0;
        state.histograms!.fill(0, metricIndex * 16, metricIndex * 16 + 16);
    }
    if (definition.kind === "counter") {
        const next = state.values![metricIndex]! + value;
        if (!Number.isFinite(next))
            throw new RangeError("telemetry counter overflow");
        state.values![metricIndex] = next;
    }
    else if (definition.kind === "gauge")
        state.values![metricIndex] = value;
    else {
        const bucket = metricIndex * 16 + telemetryHistogramBucket(value), count = state.histograms![bucket]!;
        if (count === 4294967295 || state.values![metricIndex] === Number.MAX_SAFE_INTEGER)
            throw new RangeError("telemetry histogram overflow");
        state.histograms![bucket] = count + 1;
        state.values![metricIndex] = state.values![metricIndex]! + 1;
    }
}
/** AX-DIA-006 */
export function appendTelemetryTrace(owner: TelemetryStore, metricIndex: number, parentSequence: number, value: number): number {
    const state = requireTelemetryStore(owner);
    if (!Number.isInteger(metricIndex) || metricIndex < 0 || metricIndex >= owner.metricCount
        || !Number.isInteger(parentSequence) || parentSequence < 0 || parentSequence > 4294967295 || !Number.isFinite(value) || owner.traceCapacity === 0)
        throw new RangeError("telemetry trace is invalid");
    if (state.nextTraceSequence > 4294967295)
        throw new RangeError("telemetry trace sequence exhausted");
    let index: number;
    if (state.traceCount < owner.traceCapacity) {
        index = (state.traceStart + state.traceCount) % owner.traceCapacity;
        state.traceCount += 1;
    }
    else {
        if (state.lostTraceCount === Number.MAX_SAFE_INTEGER)
            throw new RangeError("telemetry lost count exhausted");
        index = state.traceStart;
        state.traceStart = (state.traceStart + 1) % owner.traceCapacity;
        state.lostTraceCount += 1;
    }
    const sequence = state.nextTraceSequence++;
    state.traceSequences![index] = sequence;
    state.traceParents![index] = parentSequence;
    state.traceMetrics![index] = metricIndex;
    state.traceValues![index] = value;
    return sequence;
}
/** AX-DIA-007 */
export function createTelemetrySnapshot(owner: TelemetryStore, maximumPrivacy: TelemetryPrivacy): TelemetrySnapshot {
    const state = requireTelemetryStore(owner);
    if (maximumPrivacy !== "public" && maximumPrivacy !== "local" && maximumPrivacy !== "project")
        throw new RangeError("telemetry privacy is invalid");
    const allowed = PRIVACY_LEVEL[maximumPrivacy], selected: number[] = [], definitionCopies: TelemetrySnapshotDefinition[] = [];
    for (let index = 0; index < owner.metricCount; index += 1)
        if (PRIVACY_LEVEL[state.definitions![index]!.privacy] <= allowed) {
            definitionCopies.push(Object.freeze({ ...state.definitions![index]!, sourceIndex: index }));
            if (state.stamps![index] === state.generation)
                selected.push(index);
        }
    let traceCount = 0;
    for (let offset = 0; offset < state.traceCount; offset += 1) {
        const index = (state.traceStart + offset) % owner.traceCapacity;
        if (PRIVACY_LEVEL[state.definitions![state.traceMetrics![index]!]!.privacy] <= allowed)
            traceCount += 1;
    }
    const byteLength = telemetryDefinitionBytes(definitionCopies) + selected.length * 74 + traceCount * 18;
    if (byteLength > 8388608)
        throw new RangeError("telemetry snapshot budget exceeded");
    const metricIndices = new Uint16Array(selected.length), values = new Float64Array(selected.length), histogramCounts = new Uint32Array(selected.length * 16);
    for (let output = 0; output < selected.length; output += 1) {
        const source = selected[output]!;
        metricIndices[output] = source;
        values[output] = state.values![source]!;
        histogramCounts.set(state.histograms!.subarray(source * 16, source * 16 + 16), output * 16);
    }
    const traceSequences = new Uint32Array(traceCount),
    traceParents = new Uint32Array(traceCount), traceMetricIndices = new Uint16Array(traceCount), traceValues = new Float64Array(traceCount);
    let output = 0;
    for (let offset = 0; offset < state.traceCount; offset += 1) {
        const source = (state.traceStart + offset) % owner.traceCapacity, metric = state.traceMetrics![source]!;
        if (PRIVACY_LEVEL[state.definitions![metric]!.privacy] > allowed)
            continue;
        traceSequences[output] = state.traceSequences![source]!;
        traceParents[output] = state.traceParents![source]!;
        traceMetricIndices[output] = metric;
        traceValues[output] = state.traceValues![source]!;
        output += 1;
    }
    return Object.freeze({ definitions: Object.freeze(definitionCopies), metricIndices, values, histogramCounts, traceSequences, traceParents,
        traceMetricIndices, traceValues, generation: state.generation, lostTraceCount: state.lostTraceCount, byteLength });
}
/** AX-DIA-008 */
export function readTelemetryStoreSnapshot(owner: TelemetryStore): TelemetryStoreSnapshot {
    const state = requireTelemetryStore(owner);
    return Object.freeze({ metricCount: owner.metricCount, generation: state.generation, traceCount: state.traceCount,
        lostTraceCount: state.lostTraceCount, nextTraceSequence: state.nextTraceSequence, allocatedBytes: state.allocatedBytes,
        wrapResetCount: state.wrapResetCount, closed: state.closed });
}
/** AX-DIA-009 */
export function destroyTelemetryStore(owner: TelemetryStore): void {
    const state = stores.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("telemetry store is foreign");
    if (state.closed)
        return;
    state.definitions = null;
    state.stamps = null;
    state.values = null;
    state.histograms = null;
    state.traceSequences = null;
    state.traceParents = null;
    state.traceMetrics = null;
    state.traceValues = null;
    state.closed = true;
}
