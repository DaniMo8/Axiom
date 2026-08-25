import { createBrowserWorkerPool, destroyBrowserWorkerPool, readBrowserWorkerPoolSnapshot,
    submitBrowserWorkerJob } from "../../dist/src/workers/browser-worker-pool.js";
const status = document.querySelector("#result");
const pool = createBrowserWorkerPool(2, 1000);
const job = submitBrowserWorkerJob(pool, "copy", new Uint8Array([4, 5]));
try {
    const output = await job.result;
    const snapshot = readBrowserWorkerPoolSnapshot(pool);
    status.textContent = output.length === 2 && output[0] === 4 && output[1] === 5 && snapshot.liveWorkers === 0
        ? "fallback verified" : "fallback mismatch";
}
catch (error) {
    status.textContent = `failed: ${error instanceof Error ? error.message : "unknown"}`;
}
finally {
    destroyBrowserWorkerPool(pool);
}
