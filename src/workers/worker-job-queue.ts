import { cancelWorkerContinuation, createWorkerContinuation,
serviceWorkerContinuation, takeWorkerContinuationResult, type WorkerByteKernelKind, type WorkerContinuation } from "./worker-byte-kernel.ts";
export interface WorkerJobQueue {
    readonly capacity: number;
    readonly maximumInFlightBytes: number;
    readonly closed: boolean;
}
export interface WorkerJobQueueSnapshot {
    readonly queued: number;
    readonly running: number;
    readonly completed: number;
    readonly cancelled: number;
    readonly published: number;
    readonly inFlightBytes: number;
    readonly nextSequence: number;
    readonly publicationSequence: number;
    readonly maximumBufferedResults: number;
    readonly maximumBufferedBytes: number;
    readonly closed: boolean;
}
type JobPhase = "queued" | "running" | "completed" | "cancelled" | "published";
interface Job {
    readonly sequence: number;
    readonly kind: WorkerByteKernelKind;
    source: Uint8Array | null;
    readonly priority: number;
    readonly independentKey: number;
    readonly reservedBytes: number;
    phase: JobPhase;
    continuation: WorkerContinuation | null;
    result: Uint8Array | null;
}
interface QueueState {
    readonly jobs: Map<number, Job>;
    readonly capacity: number;
    readonly maximumBytes: number;
    nextSequence: number;
    publicationSequence: number;
    inFlightBytes: number;
    cancelled: number;
    published: number;
    maximumBufferedResults: number;
    maximumBufferedBytes: number;
    closed: boolean;
}
const queues = new WeakMap<WorkerJobQueue, QueueState>();
function requireQueue(owner: WorkerJobQueue): QueueState {
    const state = queues.get(owner);
    if (state === undefined || state.closed
        || !Object.isFrozen(owner))
        throw new TypeError("worker job queue is closed or foreign");
    return state;
}
function validUint32(value: number): boolean { return Number.isInteger(value) && value >= 0 && value <= 4294967295; }
function reservedByteLength(kind: WorkerByteKernelKind, length: number): number { return length + (kind === "copy" ? length : 4) + 64; }
function advancePublication(state: QueueState): void {
    while (state.publicationSequence < state.nextSequence) {
        const job = state.jobs.get(state.publicationSequence);
        if (job === undefined || job.phase === "cancelled" || job.phase === "published") {
            state.jobs.delete(state.publicationSequence);
            state.publicationSequence += 1;
        }
        else
            break;
    }
}
function selectQueued(state: QueueState): Job | null {
    let selected: Job | null = null;
    for (const job of state.jobs.values())
        if (job.phase === "queued"
            && (selected === null || job.priority > selected.priority || job.priority === selected.priority && job.sequence < selected.sequence))
            selected = job;
    return selected;
}
function countBuffered(state: QueueState): {
    count: number;
    bytes: number;
} {
    let count = 0, bytes = 0;
    for (const job of state.jobs.values())
        if (job.phase === "completed") {
            count += 1;
            bytes += job.result!.byteLength;
        }
    return { count, bytes };
}
/** AX-WRK-006 */
export function createWorkerJobQueue(capacity: number, maximumInFlightBytes: number): WorkerJobQueue {
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 128 || !Number.isSafeInteger(maximumInFlightBytes)
        || maximumInFlightBytes < 1 || maximumInFlightBytes > 67108864)
        throw new RangeError("worker job queue limits are invalid");
    let state: QueueState;
    const owner = Object.freeze(Object.defineProperties({}, { capacity: { enumerable: true, value: capacity },
        maximumInFlightBytes: { enumerable: true, value: maximumInFlightBytes }, closed: { enumerable: true, get: () => state.closed } })) as WorkerJobQueue;
    state = { jobs: new Map(), capacity, maximumBytes: maximumInFlightBytes, nextSequence: 1, publicationSequence: 1,
        inFlightBytes: 0, cancelled: 0, published: 0, maximumBufferedResults: 0, maximumBufferedBytes: 0, closed: false };
    queues.set(owner, state);
    return owner;
}
/** AX-WRK-007 */
export function enqueueWorkerJob(owner: WorkerJobQueue, kind: WorkerByteKernelKind, input: Uint8Array, priority: number, independentKey: number): number {
    const state = requireQueue(owner);
    if (!(input instanceof Uint8Array) || input.byteLength > 67108864
        || (kind !== "copy" && kind !== "fnv1a") || !Number.isInteger(priority) || priority < 0 || priority > 255 || !validUint32(independentKey))
        throw new RangeError("worker job input is invalid");
    if (state.jobs.size >= state.capacity || state.nextSequence > 4294967295)
        throw new RangeError("worker job queue is full");
    const reservedBytes = reservedByteLength(kind, input.byteLength);
    if (reservedBytes > state.maximumBytes - state.inFlightBytes)
        throw new RangeError("worker job byte capacity exceeded");
    const sequence = state.nextSequence;
    state.nextSequence += 1;
    const source = input.slice();
    state.jobs.set(sequence, { sequence, kind, source,
        priority, independentKey, reservedBytes, phase: "queued", continuation: null, result: null });
    state.inFlightBytes += reservedBytes;
    return sequence;
}
/** AX-WRK-008 */
export function cancelWorkerJob(owner: WorkerJobQueue, sequence: number): boolean {
    const state = requireQueue(owner);
    if (!validUint32(sequence) || sequence === 0)
        throw new RangeError("worker job sequence is invalid");
    const job = state.jobs.get(sequence);
    if (job === undefined || job.phase === "cancelled"
        || job.phase === "published")
        return false;
    if (job.continuation !== null && !job.continuation.closed)
        cancelWorkerContinuation(job.continuation);
    job.continuation = null;
    job.result = null;
    job.phase = "cancelled";
    state.inFlightBytes -= job.reservedBytes;
    state.cancelled += 1;
    advancePublication(state);
    return true;
}
/** AX-WRK-009 */
export function serviceWorkerJobQueue(owner: WorkerJobQueue, workUnits: number): boolean {
    const state = requireQueue(owner);
    if (!Number.isInteger(workUnits) || workUnits < 1 || workUnits > 1048576)
        throw new RangeError("worker job work units are invalid");
    let job: Job | null = null;
    for (const candidate of state.jobs.values())
        if (candidate.phase === "running") {
            job = candidate;
            break;
        }
    if (job === null) {
        job = selectQueued(state);
        if (job === null)
            return false;
        job.continuation = createWorkerContinuation(job.kind, job.source!, workUnits);
        job.source = null;
        job.phase = "running";
    }
    const receipt = serviceWorkerContinuation(job.continuation!);
    if (receipt.complete) {
        job.result = takeWorkerContinuationResult(job.continuation!);
        job.continuation = null;
        job.phase = "completed";
        const buffered = countBuffered(state);
        state.maximumBufferedResults = Math.max(state.maximumBufferedResults, buffered.count);
        state.maximumBufferedBytes = Math.max(state.maximumBufferedBytes, buffered.bytes);
    }
    return true;
}
/** AX-WRK-010 */
export function takeWorkerJobResult(owner: WorkerJobQueue, sequence: number): Uint8Array | null {
    const state = requireQueue(owner);
    if (!validUint32(sequence) || sequence === 0)
        throw new RangeError("worker job sequence is invalid");
    const job = state.jobs.get(sequence);
    if (job === undefined || job.phase !== "completed")
        return null;
    let eligible = sequence === state.publicationSequence;
    if (!eligible && job.independentKey !== 0) {
        eligible = true;
        for (const earlier of state.jobs.values())
            if (earlier.sequence < sequence && earlier.independentKey === job.independentKey
                && earlier.phase !== "cancelled" && earlier.phase !== "published") {
                eligible = false;
                break;
            }
    }
    if (!eligible)
        return null;
    const result = job.result!;
    job.result = null;
    job.phase = "published";
    state.inFlightBytes -= job.reservedBytes;
    state.published += 1;
    advancePublication(state);
    return result;
}
/** AX-WRK-011 */
export function readWorkerJobQueueSnapshot(owner: WorkerJobQueue): WorkerJobQueueSnapshot {
    const state = requireQueue(owner);
    let queued = 0, running = 0, completed = 0;
    for (const job of state.jobs.values()) {
        if (job.phase === "queued")
            queued += 1;
        else if (job.phase === "running")
            running += 1;
        else if (job.phase === "completed")
            completed += 1;
    }
    return Object.freeze({ queued, running, completed, cancelled: state.cancelled,
        published: state.published, inFlightBytes: state.inFlightBytes, nextSequence: state.nextSequence, publicationSequence: state.publicationSequence,
        maximumBufferedResults: state.maximumBufferedResults, maximumBufferedBytes: state.maximumBufferedBytes, closed: state.closed });
}
/** AX-WRK-012 */
export function destroyWorkerJobQueue(owner: WorkerJobQueue): void {
    const state = queues.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("worker job queue is foreign");
    if (state.closed)
        return;
    for (const job of state.jobs.values())
        if (job.continuation !== null
            && !job.continuation.closed)
            cancelWorkerContinuation(job.continuation);
    state.jobs.clear();
    state.inFlightBytes = 0;
    state.closed = true;
}
