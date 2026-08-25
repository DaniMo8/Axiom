import { cancelWorkerContinuation, createWorkerContinuation,
serviceWorkerContinuation, takeWorkerContinuationResult, type WorkerByteKernelKind, type WorkerContinuation } from "./worker-byte-kernel.ts";
export interface BrowserWorkerPool {
    readonly maximumWorkers: number;
    readonly timeoutMilliseconds: number;
    readonly closed: boolean;
}
export interface BrowserWorkerPoolSnapshot {
    readonly configuredWorkers: number;
    readonly liveWorkers: number;
    readonly queued: number;
    readonly running: number;
    readonly buffered: number;
    readonly fallback: number;
    readonly cancelled: number;
    readonly settled: number;
    readonly inFlightBytes: number;
    readonly nextSequence: number;
    readonly settlementSequence: number;
    readonly failureCount: number;
    readonly timeoutCount: number;
    readonly closed: boolean;
}
type JobPhase = "queued" | "worker" | "fallback" | "buffered" | "cancelled";
interface PoolJob {
    readonly sequence: number;
    readonly kind: WorkerByteKernelKind;
    source: Uint8Array | null;
    readonly reservedBytes: number;
    phase: JobPhase;
    continuation: WorkerContinuation | null;
    result: Uint8Array | null;
    resolve: (value: Uint8Array) => void;
    reject: (reason: Error) => void;
    timer: ReturnType<typeof setTimeout> | null;
}
interface WorkerSlot {
    worker: Worker;
    ready: boolean;
    sequence: number;
    startupTimer: ReturnType<typeof setTimeout> | null;
}
interface PoolState {
    readonly jobs: Map<number, PoolJob>;
    readonly slots: WorkerSlot[];
    readonly maximumWorkers: number;
    readonly timeoutMilliseconds: number;
    readonly nonce: number;
    nextSequence: number;
    settlementSequence: number;
    inFlightBytes: number;
    cancelled: number;
    settled: number;
    failureCount: number;
    timeoutCount: number;
    fallbackScheduled: boolean;
    closed: boolean;
}
const pools = new WeakMap<BrowserWorkerPool, PoolState>();
const PROTOCOL = "AXIOM-WRK-1";
const WORKER_SOURCE = `"use strict";let nonce=0;onmessage=e=>{const m=e.data;if(m&&m.protocol==="${PROTOCOL}"&&m.type==="init"&&
Number.isInteger(m.nonce)){nonce=m.nonce;postMessage({protocol:"${PROTOCOL}",type:"ready",nonce});return}if(!m||m.protocol!=="${PROTOCOL}"||
m.type!=="run"||m.nonce!==nonce||!Number.isInteger(m.sequence)||!(m.input instanceof ArrayBuffer))return;const a=new Uint8Array(m.input);
let out;if(m.kind==="copy")out=a.slice();else if(m.kind==="fnv1a"){let h=2166136261;for(let i=0;i<a.length;i++)h=Math.imul(h^a[i],16777619)>>>0;
out=new Uint8Array(4);out[0]=h&255;out[1]=h>>>8&255;out[2]=h>>>16&255;out[3]=h>>>24&255}else return;
postMessage({protocol:"${PROTOCOL}",type:"result",nonce,sequence:m.sequence,result:out.buffer},[out.buffer])}`;
function requirePool(owner: BrowserWorkerPool): PoolState {
    const state = pools.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("browser worker pool is closed or foreign");
    return state;
}
function poolReservation(kind: WorkerByteKernelKind, length: number): number { return length + (kind === "copy" ? length : 4) + 64; }
function abortError(): Error {
    try {
        return new DOMException("worker job cancelled", "AbortError");
    }
    catch {
        const error = new Error("worker job cancelled");
        error.name = "AbortError";
        return error;
    }
}
function clearJobTimer(job: PoolJob): void {
    if (job.timer !== null) {
        clearTimeout(job.timer);
        job.timer = null;
    }
}
function settleReady(state: PoolState): void {
    while (state.settlementSequence < state.nextSequence) {
        const job = state.jobs.get(state.settlementSequence);
        if (job === undefined) {
            state.settlementSequence += 1;
            continue;
        }
        if (job.phase !== "buffered" && job.phase !== "cancelled")
            break;
        clearJobTimer(job);
        state.jobs.delete(job.sequence);
        state.inFlightBytes -= job.reservedBytes;
        state.settlementSequence += 1;
        state.settled += 1;
        if (job.phase === "cancelled")
            job.reject(abortError());
        else
            job.resolve(job.result!);
    }
}
function scheduleFallback(state: PoolState): void {
    if (state.fallbackScheduled || state.closed)
        return;
    state.fallbackScheduled = true;
    setTimeout(() => {
        state.fallbackScheduled = false;
        if (state.closed)
            return;
        let job: PoolJob | undefined;
        for (const candidate of state.jobs.values())
            if (candidate.phase === "fallback") {
                job = candidate;
                break;
            }
        if (job === undefined) {
            dispatchJobs(state);
            return;
        }
        if (job.continuation === null) {
            job.continuation = createWorkerContinuation(job.kind, job.source!, 16384);
            job.source = null;
        }
        const receipt = serviceWorkerContinuation(job.continuation);
        if (receipt.complete) {
            job.result = takeWorkerContinuationResult(job.continuation);
            job.continuation = null;
            job.phase = "buffered";
            settleReady(state);
            scheduleFallback(state);
            dispatchJobs(state);
        }
        else
            scheduleFallback(state);
    }, 0);
}
function retireSlot(state: PoolState, slot: WorkerSlot, timedOut: boolean): void {
    const sequence = slot.sequence;
    try {
        slot.worker.terminate();
    }
    catch { /* closed host */ }
    if (slot.startupTimer !== null) {
        clearTimeout(slot.startupTimer);
        slot.startupTimer = null;
    }
    const index = state.slots.indexOf(slot);
    if (index >= 0)
        state.slots.splice(index, 1);
    state.failureCount += 1;
    if (timedOut)
        state.timeoutCount += 1;
    if (sequence !== 0) {
        const job = state.jobs.get(sequence);
        if (job !== undefined && job.phase === "worker") {
            clearJobTimer(job);
            job.phase = "fallback";
            scheduleFallback(state);
        }
    }
    dispatchJobs(state);
}
function acceptWorkerMessage(state: PoolState, slot: WorkerSlot, event: MessageEvent<unknown>): void {
    if (state.closed || typeof event.data !== "object"
        || event.data === null)
        return;
    const message = event.data as Record<string, unknown>;
    if (message["protocol"] !== PROTOCOL || message["nonce"] !== state.nonce)
        return;
    if (message["type"] === "ready" && slot.sequence === 0) {
        if (slot.startupTimer !== null)
            clearTimeout(slot.startupTimer);
        slot.startupTimer = null;
        slot.ready = true;
        dispatchJobs(state);
        return;
    }
    if (message["type"] !== "result" || !Number.isInteger(message["sequence"]) || message["sequence"] !== slot.sequence
        || !(message["result"] instanceof ArrayBuffer))
        return;
    const job = state.jobs.get(slot.sequence);
    if (job === undefined || job.phase !== "worker")
        return;
    const result = new Uint8Array(message["result"]);
    if (result.byteLength !== (job.kind === "copy" ? job.source!.byteLength : 4)) {
        retireSlot(state, slot, false);
        return;
    }
    clearJobTimer(job);
    job.source = null;
    job.result = result;
    job.phase = "buffered";
    slot.sequence = 0;
    settleReady(state);
    dispatchJobs(state);
}
function dispatchJobs(state: PoolState): void {
    if (state.closed)
        return;
    for (const slot of state.slots) {
        if (!slot.ready || slot.sequence !== 0)
            continue;
        let job: PoolJob | undefined;
        for (const candidate of state.jobs.values())
            if (candidate.phase === "queued") {
                job = candidate;
                break;
            }
        if (job === undefined)
            break;
        const transfer = job.source!.slice().buffer;
        job.phase = "worker";
        slot.sequence = job.sequence;
        job.timer = setTimeout(() => retireSlot(state, slot, true), state.timeoutMilliseconds);
        try {
            slot.worker.postMessage({ protocol: PROTOCOL,
                type: "run", nonce: state.nonce, sequence: job.sequence, kind: job.kind, input: transfer }, [transfer]);
        }
        catch {
            retireSlot(state, slot, false);
        }
    }
    let hasQueued = false;
    for (const job of state.jobs.values())
        if (job.phase === "queued") {
            hasQueued = true;
            break;
        }
    if (hasQueued && state.slots.length === 0) {
        for (const job of state.jobs.values())
            if (job.phase === "queued")
                job.phase = "fallback";
        scheduleFallback(state);
    }
}
function createSlots(state: PoolState): void {
    if (state.maximumWorkers === 0 || typeof Worker !== "function" || typeof Blob !== "function"
        || typeof URL?.createObjectURL !== "function" || globalThis.location?.protocol === "file:")
        return;
    let url: string | null = null;
    try {
        url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
        for (let index = 0; index < state.maximumWorkers; index += 1) {
            const worker = new Worker(url, { name: `axiom-worker-${index}` }), slot: WorkerSlot = { worker, ready: false, sequence: 0, startupTimer: null };
            worker.onmessage = event => acceptWorkerMessage(state, slot, event);
            worker.onerror = () => retireSlot(state, slot, false);
            slot.startupTimer = setTimeout(() => retireSlot(state, slot, true), state.timeoutMilliseconds);
            state.slots.push(slot);
            worker.postMessage({ protocol: PROTOCOL, type: "init", nonce: state.nonce });
        }
    }
    catch {
        state.failureCount += 1;
        for (const slot of state.slots.splice(0))
            try {
                slot.worker.terminate();
            }
            catch { /* failed host */ }
    }
    finally {
        if (url !== null)
            URL.revokeObjectURL(url);
    }
}
/** AX-WRK-013 */
export function createBrowserWorkerPool(maximumWorkers: number, timeoutMilliseconds: number): BrowserWorkerPool {
    if (!Number.isInteger(maximumWorkers)
        || maximumWorkers < 0 || maximumWorkers > 2 || !Number.isInteger(timeoutMilliseconds) || timeoutMilliseconds < 100 || timeoutMilliseconds > 60000)
        throw new RangeError("browser worker pool limits are invalid");
    let state: PoolState;
    const owner = Object.freeze(Object.defineProperties({}, {
        maximumWorkers: { enumerable: true, value: maximumWorkers }, timeoutMilliseconds: { enumerable: true, value: timeoutMilliseconds },
        closed: { enumerable: true, get: () => state.closed }
    })) as BrowserWorkerPool;
    state = { jobs: new Map(), slots: [], maximumWorkers,
        timeoutMilliseconds, nonce: Math.floor(Math.random() * 4294967295) + 1, nextSequence: 1, settlementSequence: 1, inFlightBytes: 0,
        cancelled: 0, settled: 0, failureCount: 0, timeoutCount: 0, fallbackScheduled: false, closed: false };
    pools.set(owner, state);
    createSlots(state);
    return owner;
}
/** AX-WRK-014 */
export function submitBrowserWorkerJob(owner: BrowserWorkerPool, kind: WorkerByteKernelKind, input: Uint8Array): Readonly<{
    sequence: number;
    result: Promise<Uint8Array>;
}> {
    const state = requirePool(owner);
    if ((kind !== "copy" && kind !== "fnv1a") || !(input instanceof Uint8Array)
        || input.byteLength > 67108864)
        throw new RangeError("browser worker job input is invalid");
    if (state.jobs.size >= 128 || state.nextSequence > 4294967295)
        throw new RangeError("browser worker pool is full");
    const reservedBytes = poolReservation(kind, input.byteLength);
    if (reservedBytes > 67108864 - state.inFlightBytes)
        throw new RangeError("browser worker byte capacity exceeded");
    const sequence = state.nextSequence++;
    let resolve!: (value: Uint8Array) => void, reject!: (reason: Error) => void;
    const result = new Promise<Uint8Array>((accept, decline) => {
        resolve = accept;
        reject = decline;
    });
    state.jobs.set(sequence, { sequence, kind, source: input.slice(), reservedBytes, phase: "queued",
        continuation: null, result: null, resolve, reject, timer: null });
    state.inFlightBytes += reservedBytes;
    dispatchJobs(state);
    return Object.freeze({ sequence, result });
}
/** AX-WRK-015 */
export function cancelBrowserWorkerJob(owner: BrowserWorkerPool, sequence: number): boolean {
    const state = requirePool(owner);
    if (!Number.isInteger(sequence) || sequence < 1 || sequence > 4294967295)
        throw new RangeError("browser worker job sequence is invalid");
    const job = state.jobs.get(sequence);
    if (job === undefined || job.phase === "cancelled")
        return false;
    clearJobTimer(job);
    if (job.continuation !== null
        && !job.continuation.closed)
        cancelWorkerContinuation(job.continuation);
    const slot = state.slots.find(candidate => candidate.sequence === sequence);
    if (slot !== undefined)
        retireSlot(state, slot, false);
    job.source = null;
    job.continuation = null;
    job.result = null;
    job.phase = "cancelled";
    state.cancelled += 1;
    settleReady(state);
    dispatchJobs(state);
    return true;
}
/** AX-WRK-016 */
export function readBrowserWorkerPoolSnapshot(owner: BrowserWorkerPool): BrowserWorkerPoolSnapshot {
    const state = requirePool(owner);
    let queued = 0, running = 0, buffered = 0, fallback = 0;
    for (const job of state.jobs.values()) {
        if (job.phase === "queued")
            queued += 1;
        else if (job.phase === "worker")
            running += 1;
        else if (job.phase === "buffered")
            buffered += 1;
        else if (job.phase === "fallback")
            fallback += 1;
    }
    return Object.freeze({ configuredWorkers: state.maximumWorkers, liveWorkers: state.slots.length, queued, running, buffered, fallback,
        cancelled: state.cancelled, settled: state.settled, inFlightBytes: state.inFlightBytes, nextSequence: state.nextSequence,
        settlementSequence: state.settlementSequence, failureCount: state.failureCount, timeoutCount: state.timeoutCount, closed: state.closed });
}
/** AX-WRK-017 */
export function destroyBrowserWorkerPool(owner: BrowserWorkerPool): void {
    const state = pools.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("browser worker pool is foreign");
    if (state.closed)
        return;
    state.closed = true;
    for (const slot of state.slots)
        try {
            slot.worker.terminate();
        }
        catch { /* closed host */ }
    state.slots.length = 0;
    for (const job of state.jobs.values()) {
        clearJobTimer(job);
        if (job.continuation !== null && !job.continuation.closed)
            cancelWorkerContinuation(job.continuation);
        job.reject(abortError());
    }
    state.jobs.clear();
    state.inFlightBytes = 0;
}
