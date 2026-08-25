import { appendTelemetryTrace, beginTelemetryFrame, createTelemetrySnapshot, createTelemetryStore,
destroyTelemetryStore, recordTelemetryValue, type TelemetryPrivacy, type TelemetryStore } from "../diagnostics/telemetry-store.ts";
import { createStateHashTree,
destroyStateHashTree, locateFirstStateDifference, replaceStateHashPage, type StateHashTree } from "../diagnostics/state-hash-tree.ts";
import { calculateCommandFrameLength, writeCommandFrame } from "../network/command-frame.ts";
import { createCommandStagingQueue,
destroyCommandStagingQueue, stageCommandFrame, takeStagedCommand, type CommandStagingQueue } from "../network/command-staging-queue.ts";
export interface DiagnosticsNetworkUi {
    readonly closed: boolean;
}
interface State {
    runButton: HTMLButtonElement;
    snapshotButton: HTMLButtonElement;
    privacySelect: HTMLSelectElement;
    status: HTMLOutputElement;
    telemetry: TelemetryStore;
    runListener: () => void;
    snapshotListener: () => void;
    closed: boolean;
}
const states = new WeakMap<DiagnosticsNetworkUi, State>();
function diagnosticsUiElement<T extends Element>(value: T, constructor: {
    new (...args: never[]): T;
}, seen: Set<Element>): T {
    if (!(value instanceof constructor) || !value.isConnected || seen.has(value))
        throw new TypeError("diagnostics network UI element is invalid");
    seen.add(value);
    return value;
}
function publishDiagnosticsSelfTest(state: State): void {
    state.runButton.disabled = true;
    let queue: CommandStagingQueue | null = null, left: StateHashTree | null = null, right: StateHashTree | null = null;
    try {
        const payload
        = new Uint8Array([7, 11, 13]), frame = new Uint8Array(calculateCommandFrameLength(payload.length)), recovered = new Uint8Array(payload.length);
        writeCommandFrame(frame, 1, 60, 0, 1, payload);
        queue = createCommandStagingQueue(8, 4096, 1, 32);
        stageCommandFrame(queue, frame);
        const header = takeStagedCommand(queue, recovered);
        if (header === null || header.tick !== 60 || recovered.some((value, index) => value !== payload[index]))
            throw new Error("canonical command recovery mismatch");
        left = createStateHashTree(Object.freeze([new Uint8Array([1, 2, 3])]));
        right = createStateHashTree(Object.freeze([new Uint8Array([1, 2, 3])]));
        replaceStateHashPage(right, 0, new Uint8Array([1, 2, 4]));
        if (locateFirstStateDifference(left, right).pageIndex !== 0)
            throw new Error("state divergence was not localized");
        beginTelemetryFrame(state.telemetry);
        recordTelemetryValue(state.telemetry, 0, 1);
        recordTelemetryValue(state.telemetry, 1, 60);
        appendTelemetryTrace(state.telemetry, 2, 0, 1);
        state.status.textContent = "Diagnostics verified · canonical commands ready · state divergence localized.";
    }
    catch (error) {
        state.status.textContent = `Diagnostics failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
    finally {
        if (right !== null)
            destroyStateHashTree(right);
        if (left !== null)
            destroyStateHashTree(left);
        if (queue !== null)
            destroyCommandStagingQueue(queue);
        if (!state.closed)
            state.runButton.disabled = false;
    }
}
function publishPrivacySnapshot(state: State): void {
    try {
        const privacy = state.privacySelect.value as TelemetryPrivacy;
        if (privacy !== "public" && privacy !== "local" && privacy !== "project")
            throw new TypeError("privacy ceiling is invalid");
        const snapshot = createTelemetrySnapshot(state.telemetry, privacy);
        state.status.textContent = `${privacy} snapshot · ${snapshot.definitions.length} metrics · ${snapshot.traceSequences.length} traces · ${snapshot
            .byteLength.toLocaleString()} bytes`;
    }
    catch (error) {
        state.status.textContent = `Snapshot failed: ${error instanceof Error ? error.message : "unknown error"}`;
    }
}
/** AX-APP-137 */
export function initializeDiagnosticsNetworkUi(runButton:
HTMLButtonElement, snapshotButton: HTMLButtonElement, privacySelect: HTMLSelectElement, status: HTMLOutputElement): DiagnosticsNetworkUi {
    const seen = new Set<Element>();
    diagnosticsUiElement(runButton, HTMLButtonElement, seen);
    diagnosticsUiElement(snapshotButton, HTMLButtonElement, seen);
    diagnosticsUiElement(privacySelect, HTMLSelectElement, seen);
    diagnosticsUiElement(status, HTMLOutputElement, seen);
    const telemetry = createTelemetryStore(Object.freeze([
        Object.freeze({ id: "engine.self.tests", kind: "counter" as const, privacy: "public" as const }),
        Object.freeze({ id: "network.last.tick", kind: "gauge" as const, privacy: "local" as const }),
        Object.freeze({ id: "project.command.trace", kind: "histogram" as const, privacy: "project" as const })
    ]), 32);
    let state: State;
    const owner = Object.freeze(Object.defineProperty({}, "closed", { enumerable: true, get: () => state
            .closed })) as DiagnosticsNetworkUi, runListener = () => publishDiagnosticsSelfTest(state), snapshotListener = () => publishPrivacySnapshot(state);
    state = { runButton, snapshotButton, privacySelect, status, telemetry, runListener, snapshotListener, closed: false };
    states.set(owner, state);
    runButton.addEventListener("click", runListener);
    snapshotButton.addEventListener("click", snapshotListener);
    status.textContent = "Bounded diagnostics ready. No network connection is opened.";
    return owner;
}
/** AX-APP-138 */
export function destroyDiagnosticsNetworkUi(owner: DiagnosticsNetworkUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("diagnostics network UI is foreign");
    if (state.closed)
        return;
    state.closed = true;
    state.runButton.removeEventListener("click", state.runListener);
    state.snapshotButton.removeEventListener("click", state.snapshotListener);
    destroyTelemetryStore(state.telemetry);
}
