import { readCompoundRigidSimulationDebugSnapshot, type CompoundRigidSimulation, } from "../physics/compound-rigid-simulation.ts";
export interface PhysicsDebugInspectorUi {
    readonly closed: boolean;
}
interface State {
    root: HTMLElement;
    simulation: CompoundRigidSimulation | null;
    closed: boolean;
}
const states = new WeakMap<PhysicsDebugInspectorUi, State>();
function requireUi(owner: PhysicsDebugInspectorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("physics debug inspector is closed or foreign");
    return state;
}
function render(state: State): void {
    if (state.simulation === null) {
        state.root.textContent = "Physics runtime ready · start Play or attach a simulation to inspect bodies.";
        return;
    }
    const snapshot = readCompoundRigidSimulationDebugSnapshot(state.simulation!);
    const summary = document.createElement("p");
    summary.textContent = `Tick ${snapshot.tick} · ${snapshot.contactCount} contacts · `
        + `${snapshot.cachedManifoldCount} cached manifolds · ${snapshot.eventCount} events`;
    const list = document.createElement("ol");
    const rows = snapshot.bodies.map(body => {
        const row = document.createElement("li"), speed = Math.hypot(...body
            .linearVelocity), spin = Math.hypot(...body.angularVelocity), status = body.static ? "static" : body.sleeping ? "sleeping" : "awake";
        row.textContent = `${body.id} · ${status} · ${body.childCount} shapes · speed ${speed.toFixed(3)} · spin ${spin.toFixed(3)}`;
        return row;
    });
    list.replaceChildren(...rows);
    state.root.replaceChildren(summary, list);
}
/** AX-PDI-001 */
export function initializePhysicsDebugInspectorUi(root: HTMLElement, simulation: CompoundRigidSimulation | null): PhysicsDebugInspectorUi {
    if (simulation?.closed === true)
        throw new TypeError("physics debug inspector simulation is closed");
    const state: State = { root, simulation, closed: false };
    render(state);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true,
            get: () => state.closed } })) as PhysicsDebugInspectorUi;
    states.set(facade, state);
    return facade;
}
/** AX-PDI-002 */
export function refreshPhysicsDebugInspectorUi(owner: PhysicsDebugInspectorUi): void { render(requireUi(owner)); }
/** AX-PDI-004 */
export function replacePhysicsDebugInspectorSimulation(owner: PhysicsDebugInspectorUi, simulation: CompoundRigidSimulation | null): void {
    const state = requireUi(owner);
    if (simulation?.closed === true)
        throw new TypeError("physics debug inspector simulation is closed");
    state.simulation = simulation;
    render(state);
}
/** AX-PDI-003 */
export function destroyPhysicsDebugInspectorUi(owner: PhysicsDebugInspectorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("physics debug inspector is foreign");
    if (state.closed)
        return;
    state.root.replaceChildren();
    state.simulation = null;
    state.closed = true;
}
