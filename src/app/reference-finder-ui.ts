import { queryIncomingReferences, queryOutgoingReferences,
queryUnresolvedReferences, type ReferenceDomain, type ReferenceFinder, type TypedReferenceEdge } from "../game-data/reference-finder.ts";
export interface ReferenceFinderUi {
    readonly closed: boolean;
}
interface State {
    root: HTMLElement;
    finder: ReferenceFinder | null;
    publish: ((domain: ReferenceDomain, id: string) => void) | null;
    buttons: HTMLButtonElement[];
    listeners: (() => void)[];
    closed: boolean;
}
const states = new WeakMap<ReferenceFinderUi, State>();
function requireUi(owner: ReferenceFinderUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("reference finder UI is closed or foreign");
    return state;
}
function render(state: State, edges: readonly TypedReferenceEdge[]): void {
    state.buttons.forEach((button, index) => button.removeEventListener("click", state.listeners[index]!));
    state.buttons.length = 0;
    state.listeners.length = 0;
    const rows = edges.map(edge => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = `${edge.sourceDomain}:${edge.sourceId}.${edge.field} → ${edge.targetDomain}:${edge.targetId}`;
        const listener = () => state.publish?.(edge.sourceDomain, edge.sourceId);
        button.addEventListener("click", listener);
        state.buttons.push(button);
        state.listeners.push(listener);
        return button;
    });
    state.root.replaceChildren(...rows);
}
/** AX-RFU-001 */
export function initializeReferenceFinderUi(root:
HTMLElement, finder: ReferenceFinder, publish?: (domain: ReferenceDomain, id: string) => void): ReferenceFinderUi {
    if (finder.closed || publish !== undefined && typeof publish !== "function")
        throw new TypeError("reference finder UI input is invalid");
    const state: State = {
        root, finder, publish: publish ?? null,
        buttons: [], listeners: [], closed: false,
    };
    render(state, queryUnresolvedReferences(finder));
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as ReferenceFinderUi;
    states.set(facade, state);
    return facade;
}
/** AX-RFU-002 */
export function showReferenceFinderQuery(owner:
ReferenceFinderUi, mode: "incoming" | "outgoing" | "unresolved", domain: ReferenceDomain | null, id: string | null): void {
    const state = requireUi(owner);
    if (mode === "unresolved") {
        render(state, queryUnresolvedReferences(state.finder!));
        return;
    }
    if (domain === null || id === null)
        throw new RangeError("reference finder query target is missing");
    render(state, mode === "incoming" ? queryIncomingReferences(state.finder!, domain, id)
        : queryOutgoingReferences(state.finder!, domain, id));
}
/** AX-RFU-003 */
export function setReferenceFinderPublisher(owner: ReferenceFinderUi, publish: ((domain: ReferenceDomain, id: string) => void) | null): void {
    if (publish !== null && typeof publish !== "function")
        throw new TypeError("reference publisher is invalid");
    requireUi(owner).publish = publish;
}
/** AX-RFU-004 */
export function destroyReferenceFinderUi(owner: ReferenceFinderUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("reference finder UI is foreign");
    if (state.closed)
        return;
    state.buttons.forEach((button, index) => button.removeEventListener("click", state.listeners[index]!));
    state.buttons.length = 0;
    state.listeners.length = 0;
    state.finder = null;
    state.publish = null;
    state.closed = true;
}
