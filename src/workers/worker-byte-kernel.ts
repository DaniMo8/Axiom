export type WorkerByteKernelKind = "copy" | "fnv1a";
export interface WorkerContinuation {
    readonly kind: WorkerByteKernelKind;
    readonly total: number;
    readonly closed: boolean;
    readonly byteLength: number;
}
export interface WorkerContinuationReceipt {
    readonly complete: boolean;
    readonly processed: number;
    readonly total: number;
}
interface State {
    input: Uint8Array | null;
    output: Uint8Array | null;
    cursor: number;
    hash: number;
    units: number;
    complete: boolean;
    closed: boolean;
}
const states = new WeakMap<WorkerContinuation, State>();
function validKernel(kind: WorkerByteKernelKind, input: Uint8Array, output?: Uint8Array): boolean {
    return (kind === "copy" || kind === "fnv1a")
        && input instanceof Uint8Array && input.byteLength <= 67108864 && (output === undefined || output instanceof Uint8Array
        && output.byteLength === (kind === "copy" ? input.byteLength : 4) && output.buffer !== input.buffer);
}
function requireContinuation(owner: WorkerContinuation): State {
    const state = states.get(owner);
    if (state === undefined || state.closed
        || state.input === null || state.output === null || !Object.isFrozen(owner))
        throw new TypeError("worker continuation is closed or foreign");
    return state;
}
function writeHash(output: Uint8Array, hash: number): void {
    output[0] = hash & 255;
    output[1] = hash >>> 8 & 255;
    output[2] = hash >>> 16 & 255;
    output[3] = hash >>> 24 & 255;
}
/** AX-WRK-001 */
export function runWorkerByteKernel(kind: WorkerByteKernelKind, input: Uint8Array, output: Uint8Array): number {
    if (!validKernel(kind, input, output))
        throw new RangeError("worker byte kernel input is invalid");
    if (kind === "copy")
        output.set(input);
    else {
        let hash = 2166136261;
        for (const byte of input)
            hash = Math.imul(hash ^ byte, 16777619) >>> 0;
        writeHash(output, hash);
    }
    return output.byteLength;
}
/** AX-WRK-002 */
export function createWorkerContinuation(kind: WorkerByteKernelKind, input: Uint8Array, unitsPerSlice: number): WorkerContinuation {
    if (!validKernel(kind, input) || !Number.isInteger(unitsPerSlice) || unitsPerSlice < 1 || unitsPerSlice > 1048576)
        throw new RangeError("worker continuation input is invalid");
    const source = input.slice(), output = new Uint8Array(kind === "copy" ? input.length : 4), complete = input.length === 0;
    if (complete && kind === "fnv1a")
        writeHash(output, 2166136261);
    let state: State;
    const bytes = source.byteLength + output.byteLength + 64, owner = Object.freeze(Object.defineProperties({}, {
        kind: { enumerable: true, value: kind }, total: { enumerable: true, value: input.length }, closed: { enumerable: true, get: () => state.closed },
        byteLength: { enumerable: true, get: () => state.closed ? 0 : bytes }
    })) as WorkerContinuation;
    state = { input: source, output, cursor: 0, hash: 2166136261, units: unitsPerSlice, complete, closed: false };
    states.set(owner, state);
    return owner;
}
/** AX-WRK-003 */
export function serviceWorkerContinuation(owner: WorkerContinuation): WorkerContinuationReceipt {
    const state = requireContinuation(owner);
    if (!state.complete) {
        const end = Math.min(owner.total, state.cursor + state.units);
        if (owner.kind === "copy")
            for (let index = state.cursor; index < end; index += 1)
                state.output![index] = state.input![index]!;
        else
            for (let index = state.cursor; index < end; index += 1)
                state.hash = Math.imul(state.hash ^ state.input![index]!, 16777619) >>> 0;
        state.cursor = end;
        if (end === owner.total) {
            state.complete = true;
            if (owner.kind === "fnv1a")
                writeHash(state.output!, state.hash);
        }
    }
    return Object.freeze({ complete: state.complete, processed: state.cursor, total: owner.total });
}
/** AX-WRK-004 */
export function takeWorkerContinuationResult(owner: WorkerContinuation): Uint8Array {
    const state = requireContinuation(owner);
    if (!state.complete)
        throw new Error("worker continuation is incomplete");
    const result = state.output!;
    state.input = null;
    state.output = null;
    state.closed = true;
    return result;
}
/** AX-WRK-005 */
export function cancelWorkerContinuation(owner: WorkerContinuation): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("worker continuation is foreign");
    if (state.closed)
        return;
    state.input = null;
    state.output = null;
    state.closed = true;
}
