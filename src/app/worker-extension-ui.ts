import { createBrowserWorkerPool,
destroyBrowserWorkerPool, readBrowserWorkerPoolSnapshot, submitBrowserWorkerJob, type BrowserWorkerPool } from "../workers/browser-worker-pool.ts";
import { destroyExtensionProgram, executeExtensionProgram, takeExtensionEffects, validateExtensionProgram } from "../extensions/typed-extension-vm.ts";
export interface WorkerExtensionUi {
    readonly closed: boolean;
}
interface State {
    workerButton: HTMLButtonElement;
    extensionButton: HTMLButtonElement;
    status: HTMLOutputElement;
    pool: BrowserWorkerPool;
    workerListener: () => void;
    extensionListener: () => void;
    closed: boolean;
}
const states = new WeakMap<WorkerExtensionUi, State>();
function workerUiElement<T extends Element>(value: T, constructor: {
    new (...args: never[]): T;
}, seen: Set<Element>): T {
    if (!(value instanceof constructor) || !value.isConnected || seen.has(value))
        throw new TypeError("worker extension UI element is invalid");
    seen.add(value);
    return value;
}
async function publishWorkerSelfTest(state: State): Promise<void> {
    state.workerButton.disabled = true;
    state.status.textContent = "Worker self-test running…";
    try {
        const input = Uint8Array
            .from({ length: 262144 }, (_, index) => index & 255), job = submitBrowserWorkerJob(state.pool, "copy", input), output = await job.result;
        if (output.length !== input.length)
            throw new Error("worker output length mismatch");
        for (let index = 0; index < output.length; index += 1)
            if (output[index] !== input[index])
                throw new Error(`worker output mismatch at ${index}`);
        if (state.closed)
            return;
        const snapshot = readBrowserWorkerPoolSnapshot(state.pool);
        state.status.textContent = snapshot.liveWorkers > 0
            ? `Worker acceleration verified (${snapshot.liveWorkers} active).` : "Deterministic zero-worker fallback verified.";
    }
    catch (error) {
        if (!state.closed)
            state.status.textContent = `Worker self-test failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
    finally {
        if (!state.closed)
            state.workerButton.disabled = false;
    }
}
function publishExtensionSelfTest(state: State): void {
    state.extensionButton.disabled = true;
    try {
        const program = validateExtensionProgram(new Uint8Array([1, 42, 0, 0, 0, 8, 0, 0, 0]), 0, 1, 1, 3, 1);
        try {
            if (executeExtensionProgram(program, new Int32Array()) !== 1)
                throw new Error("extension effect count mismatch");
            const effects = takeExtensionEffects(program);
            if (effects === null || effects.length !== 2
                || effects[0] !== 0 || effects[1] !== 42)
                throw new Error("extension effect mismatch");
            state.status.textContent = "Typed extension VM verified.";
        }
        finally {
            destroyExtensionProgram(program);
        }
    }
    catch (error) {
        state.status.textContent = `Extension self-test failed: ${error instanceof Error
            ? error.message : "unknown error"}`;
    }
    finally {
        state.extensionButton.disabled = false;
    }
}
/** AX-APP-135 */
export function initializeWorkerExtensionUi(workerButton: HTMLButtonElement, extensionButton: HTMLButtonElement, status: HTMLOutputElement): WorkerExtensionUi {
    const seen = new Set<Element>();
    workerUiElement(workerButton, HTMLButtonElement, seen);
    workerUiElement(extensionButton, HTMLButtonElement, seen);
    workerUiElement(status, HTMLOutputElement, seen);
    let state: State;
    const owner
    = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state.closed })) as WorkerExtensionUi, maximumWorkers
    = Math.min(2, Math.max(0, Math.floor(globalThis.navigator?.hardwareConcurrency ?? 0))), pool = createBrowserWorkerPool(maximumWorkers,
    5000), workerListener = () => { void publishWorkerSelfTest(state); }, extensionListener = () => publishExtensionSelfTest(state);
    state = { workerButton, extensionButton, status, pool, workerListener, extensionListener, closed: false };
    states.set(owner, state);
    workerButton.addEventListener("click", workerListener);
    extensionButton.addEventListener("click", extensionListener);
    const snapshot = readBrowserWorkerPoolSnapshot(pool);
    status.textContent = snapshot.configuredWorkers === 0
        ? "Workers unavailable; deterministic fallback ready." : `Worker pool starting (up to ${snapshot.configuredWorkers}).`;
    return owner;
}
/** AX-APP-136 */
export function destroyWorkerExtensionUi(owner: WorkerExtensionUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("worker extension UI is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.workerButton.removeEventListener("click", state.workerListener);
    state.extensionButton.removeEventListener("click", state.extensionListener);
    destroyBrowserWorkerPool(state.pool);
}
