import { listProfileSlots, loadProfileSlot, removeProfileSlot, saveProfileSlot, type SaveProfileAuthority, } from "../game-data/save-profile-authority.ts";
import type { ProjectMigration } from "../project/project-migration.ts";
export interface SaveProfileUi {
    readonly closed: boolean;
    readonly busy: boolean;
}
interface State {
    root: HTMLElement;
    authority: SaveProfileAuthority | null;
    snapshot: (() => unknown) | null;
    migrations: (() => readonly ProjectMigration[]) | null;
    publish: ((value: unknown) => void) | null;
    now: (() => number) | null;
    input: HTMLInputElement;
    save: HTMLButtonElement;
    slots: HTMLElement;
    status: HTMLOutputElement;
    saveListener: () => void;
    slotListeners: Array<readonly [
        HTMLButtonElement,
        () => void
    ]>;
    busy: boolean;
    closed: boolean;
}
const states = new WeakMap<SaveProfileUi, State>();
function requireUi(owner: SaveProfileUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("save profile UI is closed or foreign");
    return state;
}
function clearSlotListeners(state: State): void {
    for (const [button, listener] of state.slotListeners)
        button.removeEventListener("click", listener);
    state.slotListeners.length = 0;
}
function button(state: State, label: string, action: () => Promise<void>): HTMLButtonElement {
    const control = document.createElement("button");
    control.type = "button";
    control.textContent = label;
    const listener = () => { void transact(state, action); };
    control.addEventListener("click", listener);
    state.slotListeners.push(Object.freeze([control, listener]));
    return control;
}
async function transact(state: State, action: () => Promise<void>): Promise<void> {
    if (state.busy || state.closed)
        return;
    state.busy = true;
    state.save.disabled = true;
    try {
        await action();
    }
    catch (error) {
        state.status.textContent = error instanceof Error
            ? error.message : "Save operation failed";
    }
    finally {
        state.busy = false;
        state.save.disabled = false;
        if (!state.closed)
            render(state);
    }
}
function render(state: State): void {
    clearSlotListeners(state);
    const rows = listProfileSlots(state.authority!).map(slot => {
        const row = document.createElement("div"), label = document.createElement("span");
        label.textContent = `${slot.id} · save version ${slot.schemaVersion} · revision ${slot.revision} · ${slot.byteLength} bytes`;
        const load = button(state, "Load", async () => {
            const value = await loadProfileSlot(state.authority!, slot.id, state.migrations!());
            state.publish!(value);
            state.status.textContent = `Loaded ${slot.id}`;
        }), remove = button(state, "Delete", async () => {
            removeProfileSlot(state.authority!, slot.id);
            state.status.textContent = `Deleted ${slot.id}`;
        });
        row.append(label, load, remove);
        return row;
    });
    state.slots.replaceChildren(...rows);
}
/** AX-SPU-001 */
export function initializeSaveProfileUi(root: HTMLElement, authority: SaveProfileAuthority,
snapshot: () => unknown, migrations: () => readonly ProjectMigration[], publish: (value: unknown) => void, now: () => number): SaveProfileUi {
    if (authority.closed || [snapshot, migrations, publish, now].some(value => typeof value !== "function"))
        throw new TypeError("save profile UI input is invalid");
    const input = document.createElement("input"),
    save = document.createElement("button"), slots = document.createElement("section"), status = document.createElement("output");
    input.placeholder = "Slot ID";
    save.type = "button";
    save.textContent = "Save";
    root.replaceChildren(input, save, slots, status);
    const state = {} as State;
    const saveListener = () => {
        void transact(state, async () => {
            const slot = input.value.trim();
            await saveProfileSlot(authority, slot, snapshot(), now());
            status.textContent = `Saved ${slot}`;
        });
    };
    Object.assign(state, { root, authority, snapshot, migrations, publish, now, input, save, slots, status, saveListener,
        slotListeners: [], busy: false, closed: false });
    save.addEventListener("click", saveListener);
    render(state);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed },
        busy: { enumerable: true, get: () => state.busy } })) as SaveProfileUi;
    states.set(facade, state);
    return facade;
}
/** AX-SPU-002 */
export function refreshSaveProfileUi(owner: SaveProfileUi): void { render(requireUi(owner)); }
/** AX-SPU-003 */
export function destroySaveProfileUi(owner: SaveProfileUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("save profile UI is foreign");
    if (state.closed)
        return;
    state.save.removeEventListener("click", state.saveListener);
    clearSlotListeners(state);
    state.authority = null;
    state.snapshot = null;
    state.migrations = null;
    state.publish = null;
    state.now = null;
    state.closed = true;
}
