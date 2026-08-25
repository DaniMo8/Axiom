export interface ProjectIdGenerator {
    lastTimestampMs: number;
    sequence: number;
    readonly entropy: Uint8Array;
}
export type ProjectEntropySource = (output: Uint8Array) => void;
const MAX_TIMESTAMP = 281474976710655;
const ownedGenerators = new WeakSet<ProjectIdGenerator>();
/** AX-PRJ-001 */
export function createProjectIdGenerator(initialTimestampMs?: number, initialSequence?: number): ProjectIdGenerator {
    const initialized = initialTimestampMs !== undefined || initialSequence !== undefined;
    if (initialized && (typeof initialTimestampMs !== "number" || !Number.isSafeInteger(initialTimestampMs)
        || initialTimestampMs < 0 || initialTimestampMs > MAX_TIMESTAMP || typeof initialSequence !== "number"
        || !Number.isInteger(initialSequence) || initialSequence < 0 || initialSequence > 4095))
        throw new RangeError("initial project ID state is invalid");
    const state: ProjectIdGenerator = { lastTimestampMs: initialized ? initialTimestampMs! : -1,
        sequence: initialized ? initialSequence! : -1, entropy: new Uint8Array(8) };
    ownedGenerators.add(state);
    return state;
}
function requireIdGenerator(value: ProjectIdGenerator): void {
    if (!ownedGenerators.has(value) || !Number.isSafeInteger(value.lastTimestampMs) || value.lastTimestampMs < -1
        || value.lastTimestampMs > MAX_TIMESTAMP || !Number.isInteger(value.sequence) || value.sequence < -1 || value.sequence > 4095
        || (value.lastTimestampMs === -1) !== (value.sequence === -1) || !(value.entropy instanceof Uint8Array)
        || value.entropy.length !== 8 || value.entropy.buffer.byteLength < 8)
        throw new TypeError("project ID generator is invalid");
}
/** AX-PRJ-002 */
export function generateProjectUuidV7(state: ProjectIdGenerator, timestampMs: number, entropySource: ProjectEntropySource): string {
    requireIdGenerator(state);
    if (!Number.isSafeInteger(timestampMs) || timestampMs < 0 || timestampMs > MAX_TIMESTAMP || typeof entropySource !== "function")
        throw new RangeError("project ID generation input is invalid");
    const nextTimestamp = Math.max(timestampMs, state.lastTimestampMs);
    const nextSequence = state.lastTimestampMs < nextTimestamp ? 0 : state.sequence + 1;
    if (nextSequence > 4095)
        throw new RangeError("project ID sequence exhausted");
    const previousTimestamp = state.lastTimestampMs, previousSequence = state.sequence, workspace = state.entropy;
    entropySource(workspace);
    if (state.lastTimestampMs !== previousTimestamp || state.sequence !== previousSequence || state.entropy !== workspace
        || workspace.length !== 8 || workspace.buffer.byteLength < 8)
        throw new TypeError("project ID generator changed during entropy generation");
    const bytes = new Uint8Array(16);
    let timestamp = nextTimestamp;
    for (let index = 5; index >= 0; index -= 1) {
        bytes[index] = timestamp % 256;
        timestamp = Math.floor(timestamp / 256);
    }
    bytes[6] = 0x70 | nextSequence >>> 8;
    bytes[7] = nextSequence & 255;
    bytes.set(workspace, 8);
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
    const result = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    state.lastTimestampMs = nextTimestamp;
    state.sequence = nextSequence;
    return result;
}
