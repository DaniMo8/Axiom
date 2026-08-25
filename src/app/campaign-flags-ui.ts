import { readCampaignFlagBranches, readCampaignFlagSnapshot,
resetCampaignFlags, setCampaignFlag, type CampaignFlagAuthority, type CampaignFlagValue } from "../game-data/campaign-flags.ts";
export interface CampaignFlagsUi {
    readonly closed: boolean;
}
interface State {
    root: HTMLElement;
    authority: CampaignFlagAuthority | null;
    tick: (() => number) | null;
    listeners: Array<readonly [
        HTMLElement,
        string,
        EventListener
    ]>;
    closed: boolean;
}
const states = new WeakMap<CampaignFlagsUi, State>();
function requireUi(owner: CampaignFlagsUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("campaign flags UI is closed or foreign");
    return state;
}
function clear(state: State): void {
    for (const [element, kind, listener] of state.listeners)
        element.removeEventListener(kind, listener);
    state.listeners.length = 0;
}
function render(state: State): void {
    clear(state);
    const snapshot = readCampaignFlagSnapshot(state.authority!);
    const rows = Object.entries(snapshot.values).map(([id, value]) => {
        const row = document.createElement("label"), input = document.createElement("input");
        row.textContent = id;
        input.value = String(value);
        if (typeof value === "boolean")
            input.type = "checkbox", input.checked = value;
        const listener = () => {
            let next: CampaignFlagValue = input.value;
            if (typeof value === "boolean")
                next = input.checked;
            else if (typeof value === "number")
                next = Number(input.value);
            try {
                setCampaignFlag(state.authority!, state.authority!.generation, state.tick!(), id, next, "editor.flags");
                render(state);
            }
            catch {
                input.value = String(value);
            }
        };
        input.addEventListener("change", listener);
        state.listeners.push(Object.freeze([input, "change", listener]));
        row.append(input);
        return row;
    });
    const scene = document.createElement("button"), campaign = document.createElement("button");
    scene.textContent = "Reset scene flags";
    campaign.textContent = "Reset campaign flags";
    for (const [control, boundary] of [[scene, "scene"], [campaign, "campaign"]] as const) {
        const listener = () => { resetCampaignFlags(state.authority!, boundary, state.tick!(), "editor.flags"); render(state); };
        control.addEventListener("click", listener);
        state.listeners.push(Object.freeze([control, "click", listener]));
    }
    const branches = document.createElement("ol");
    branches.replaceChildren(...readCampaignFlagBranches(state.authority!).map(branch => {
        const row = document.createElement("li");
        row.textContent = `${branch.id} · ${branch.lifetime} · ${branch.changeCount} changes · `
            + `${branch.sources.join(", ") || "initial"}`;
        return row;
    }));
    state.root.replaceChildren(...rows, scene, campaign, branches);
}
/** AX-FUI-001 */
export function initializeCampaignFlagsUi(root: HTMLElement, authority: CampaignFlagAuthority, tick: () => number): CampaignFlagsUi {
    if (authority.closed || typeof tick !== "function")
        throw new TypeError("campaign flags UI input is invalid");
    const state: State = { root, authority, tick, listeners: [], closed: false };
    render(state);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as CampaignFlagsUi;
    states.set(facade, state);
    return facade;
}
/** AX-FUI-002 */
export function refreshCampaignFlagsUi(owner: CampaignFlagsUi): void { render(requireUi(owner)); }
/** AX-FUI-003 */
export function destroyCampaignFlagsUi(owner: CampaignFlagsUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("campaign flags UI is foreign");
    if (state.closed)
        return;
    clear(state);
    state.authority = null;
    state.tick = null;
    state.closed = true;
}
