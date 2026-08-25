import { createBrowserWorkerPool, destroyBrowserWorkerPool, readBrowserWorkerPoolSnapshot,
    submitBrowserWorkerJob } from "../../dist/src/workers/browser-worker-pool.js";
const status = document.querySelector("#result");
const input = Uint8Array.from({ length: 1048576 }, (_, index) => index & 255);
const accelerated = createBrowserWorkerPool(2, 5000);
const workerOrder = [];
const workerStarted = performance.now();
const workerJobs = Array.from({ length: 4 }, () => submitBrowserWorkerJob(accelerated, "copy", input));
workerJobs.forEach(job => job.result.then(() => workerOrder.push(job.sequence)));
const workerResults = await Promise.all(workerJobs.map(job => job.result));
const workerMilliseconds = performance.now() - workerStarted;
const workerSnapshot = readBrowserWorkerPoolSnapshot(accelerated);
destroyBrowserWorkerPool(accelerated);
const fallback = createBrowserWorkerPool(0, 5000);
const fallbackStarted = performance.now();
const fallbackJobs = Array.from({ length: 4 }, () => submitBrowserWorkerJob(fallback, "copy", input));
const fallbackResults = await Promise.all(fallbackJobs.map(job => job.result));
const fallbackMilliseconds = performance.now() - fallbackStarted;
destroyBrowserWorkerPool(fallback);
const valid = [...workerResults, ...fallbackResults].every(output => output.length === input.length
    && output[0] === 0 && output[output.length - 1] === 255);
status.textContent = JSON.stringify({ valid, liveWorkers: workerSnapshot.liveWorkers, workerOrder,
    workerMilliseconds, fallbackMilliseconds, speedup: fallbackMilliseconds / workerMilliseconds });
