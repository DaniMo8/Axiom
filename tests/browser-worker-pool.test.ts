import assert from "node:assert/strict";
import test from "node:test";
import { cancelBrowserWorkerJob, createBrowserWorkerPool,
destroyBrowserWorkerPool, readBrowserWorkerPoolSnapshot, submitBrowserWorkerJob } from "../src/workers/browser-worker-pool.ts";
test("zero-worker pool executes byte-identical bounded fallback", async () => {
    const pool = createBrowserWorkerPool(0, 100);
    const copy = submitBrowserWorkerJob(pool, "copy", new Uint8Array([1, 2, 3]));
    const hash = submitBrowserWorkerJob(pool, "fnv1a", new Uint8Array([1]));
    assert.deepEqual(await copy.result, new Uint8Array([1, 2, 3]));
    assert.deepEqual(await hash.result, new Uint8Array([140, 91, 12, 4]));
    const snapshot = readBrowserWorkerPoolSnapshot(pool);
    assert.equal(snapshot.settled, 2);
    assert.equal(snapshot.inFlightBytes, 0);
    assert.equal(snapshot.liveWorkers, 0);
    destroyBrowserWorkerPool(pool);
});
test("worker completion may reorder while promise settlement remains sequenced", async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "Worker");
    class MockWorker {
        onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
        onerror: ((event: Event) => void) | null = null;
        postMessage(message: Record<string, unknown>): void {
            if (message["type"] === "init")
                setTimeout(() => this.onmessage?.({ data: {
                        protocol: "AXIOM-WRK-1", type: "ready", nonce: message["nonce"]
                    } } as MessageEvent<unknown>), 0);
            else {
                const input = new Uint8Array(message["input"] as ArrayBuffer);
                const output = input.slice();
                setTimeout(() => this.onmessage?.({ data: { protocol: "AXIOM-WRK-1", type: "result", nonce: message["nonce"],
                        sequence: message["sequence"], result: output.buffer } } as MessageEvent<unknown>), input[0] === 1 ? 20 : 0);
            }
        }
        terminate(): void { }
    }
    Object.defineProperty(globalThis, "Worker", { configurable: true, value: MockWorker });
    try {
        const pool = createBrowserWorkerPool(2, 1000);
        await new Promise(resolve => setTimeout(resolve, 5));
        const order: number[] = [];
        const first = submitBrowserWorkerJob(pool, "copy", new Uint8Array([1]));
        const second = submitBrowserWorkerJob(pool, "copy", new Uint8Array([2]));
        first.result.then(() => order.push(1));
        second.result.then(() => order.push(2));
        assert.deepEqual(await Promise.all([first.result, second.result]), [new Uint8Array([1]), new Uint8Array([2])]);
        assert.deepEqual(order, [1, 2]);
        assert.equal(readBrowserWorkerPoolSnapshot(pool).liveWorkers, 2);
        destroyBrowserWorkerPool(pool);
    }
    finally {
        if (original === undefined)
            delete (globalThis as {
                Worker?: unknown;
            }).Worker;
        else
            Object.defineProperty(globalThis, "Worker", original);
    }
});
test("worker cancellation rejects in order and releases its reservation", async () => {
    const pool = createBrowserWorkerPool(0, 100);
    const first = submitBrowserWorkerJob(pool, "copy", new Uint8Array(50000));
    const second = submitBrowserWorkerJob(pool, "copy", new Uint8Array([7]));
    assert.equal(cancelBrowserWorkerJob(pool, first.sequence), true);
    await assert.rejects(first.result, { name: "AbortError" });
    assert.deepEqual(await second.result, new Uint8Array([7]));
    assert.equal(readBrowserWorkerPoolSnapshot(pool).inFlightBytes, 0);
    assert.equal(cancelBrowserWorkerJob(pool, first.sequence), false);
    destroyBrowserWorkerPool(pool);
});
test("pool validates limits and destruction rejects pending work", async () => {
    assert.throws(() => createBrowserWorkerPool(3, 100));
    const pool = createBrowserWorkerPool(0, 100), pending = submitBrowserWorkerJob(pool, "copy", new Uint8Array(50000));
    destroyBrowserWorkerPool(pool);
    await assert.rejects(pending.result, { name: "AbortError" });
    destroyBrowserWorkerPool(pool);
    assert.equal(pool.closed, true);
    assert.throws(() => readBrowserWorkerPoolSnapshot(pool));
});
test("malformed worker results retire acceleration and restart byte-exact fallback", async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "Worker");
    class MalformedWorker {
        onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
        onerror: ((event: Event) => void) | null = null;
        postMessage(message: Record<string, unknown>): void {
            setTimeout(() => this.onmessage?.({ data: message["type"] === "init"
                    ? { protocol: "AXIOM-WRK-1", type: "ready", nonce: message["nonce"] } : { protocol: "AXIOM-WRK-1", type: "result",
                    nonce: message["nonce"], sequence: message["sequence"], result: new ArrayBuffer(0) } } as MessageEvent<unknown>), 0);
        }
        terminate(): void { }
    }
    Object.defineProperty(globalThis, "Worker", { configurable: true, value: MalformedWorker });
    try {
        const pool = createBrowserWorkerPool(1, 1000);
        await new Promise(resolve => setTimeout(resolve, 5));
        const job = submitBrowserWorkerJob(pool, "copy", new Uint8Array([5, 6]));
        assert.deepEqual(await job.result, new Uint8Array([5, 6]));
        const snapshot = readBrowserWorkerPoolSnapshot(pool);
        assert.equal(snapshot.failureCount, 1);
        assert.equal(snapshot.liveWorkers, 0);
        destroyBrowserWorkerPool(pool);
    }
    finally {
        if (original === undefined)
            delete (globalThis as {
                Worker?: unknown;
            }).Worker;
        else
            Object.defineProperty(globalThis, "Worker", original);
    }
});
test("worker startup timeout retires a silent worker and drains queued fallback", async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "Worker");
    class SilentWorker {
        onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
        onerror: ((event: Event) => void) | null = null;
        postMessage(): void { }
        terminate(): void { }
    }
    Object.defineProperty(globalThis, "Worker", { configurable: true, value: SilentWorker });
    try {
        const pool = createBrowserWorkerPool(1, 100);
        const job = submitBrowserWorkerJob(pool, "fnv1a", new Uint8Array([1]));
        assert.deepEqual(await job.result, new Uint8Array([140, 91, 12, 4]));
        const snapshot = readBrowserWorkerPoolSnapshot(pool);
        assert.equal(snapshot.timeoutCount, 1);
        assert.equal(snapshot.liveWorkers, 0);
        destroyBrowserWorkerPool(pool);
    }
    finally {
        if (original === undefined)
            delete (globalThis as {
                Worker?: unknown;
            }).Worker;
        else
            Object.defineProperty(globalThis, "Worker", original);
    }
});
test("file origins never attempt worker construction and select fallback", async () => {
    const workerOriginal = Object.getOwnPropertyDescriptor(globalThis, "Worker");
    const locationOriginal = Object.getOwnPropertyDescriptor(globalThis, "location");
    let constructions = 0;
    class ForbiddenWorker {
        constructor() { constructions += 1; throw new Error("worker must not be constructed"); }
    }
    Object.defineProperty(globalThis, "Worker", { configurable: true, value: ForbiddenWorker });
    Object.defineProperty(globalThis, "location", { configurable: true, value: { protocol: "file:" } });
    try {
        const pool = createBrowserWorkerPool(2, 100);
        const job = submitBrowserWorkerJob(pool, "copy", new Uint8Array([3]));
        assert.deepEqual(await job.result, new Uint8Array([3]));
        assert.equal(constructions, 0);
        assert.equal(readBrowserWorkerPoolSnapshot(pool).liveWorkers, 0);
        destroyBrowserWorkerPool(pool);
    }
    finally {
        if (workerOriginal === undefined)
            delete (globalThis as {
                Worker?: unknown;
            }).Worker;
        else
            Object.defineProperty(globalThis, "Worker", workerOriginal);
        if (locationOriginal === undefined)
            delete (globalThis as {
                location?: unknown;
            }).location;
        else
            Object.defineProperty(globalThis, "location", locationOriginal);
    }
});
