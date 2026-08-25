import { auditDataSafetyValue, copyDataSafetyPolicies, type DataSafetyPolicy } from "../game-data/data-safety-policy.ts";
export interface DataSafetyDiagnosticsUi {
    readonly closed: boolean;
}
interface State {
    root: HTMLElement;
    policy: DataSafetyPolicy | null;
    values: (() => Readonly<Record<string, unknown>>) | null;
    closed: boolean;
}
const states = new WeakMap<DataSafetyDiagnosticsUi, State>();
function requireUi(owner: DataSafetyDiagnosticsUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("data safety UI is closed or foreign");
    return state;
}
function render(state: State): void {
    const values = state.values!(), rows = copyDataSafetyPolicies(state.policy!).map(policy => {
        const audit = auditDataSafetyValue(state.policy!, policy.id, values[policy.id] ?? null), row = document.createElement("li");
        row.textContent = `${policy.id} · ${policy.privacy}/${policy.export} · ${audit.valid ? "valid" : audit.diagnostics.join(", ")} · `
            + `${audit.serializedBytes} bytes · ${audit.estimatedResidentBytes} resident`;
        return row;
    });
    state.root.replaceChildren(...rows);
}
/** AX-DPS-001 */
export function initializeDataSafetyDiagnosticsUi(root:
HTMLElement, policy: DataSafetyPolicy, values: () => Readonly<Record<string, unknown>>): DataSafetyDiagnosticsUi {
    if (policy.closed || typeof values !== "function")
        throw new TypeError("data safety UI input is invalid");
    const state: State = { root, policy, values, closed: false };
    render(state);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as DataSafetyDiagnosticsUi;
    states.set(facade, state);
    return facade;
}
/** AX-DPS-002 */
export function refreshDataSafetyDiagnosticsUi(owner: DataSafetyDiagnosticsUi): void { render(requireUi(owner)); }
/** AX-DPS-003 */
export function destroyDataSafetyDiagnosticsUi(owner: DataSafetyDiagnosticsUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("data safety UI is foreign");
    if (state.closed)
        return;
    state.policy = null;
    state.values = null;
    state.root.replaceChildren();
    state.closed = true;
}
