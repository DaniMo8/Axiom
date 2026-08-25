import { readEquipmentLoadoutSnapshot,
setEquipmentSlot, type EquipmentLoadout, type EquipmentLoadoutSnapshot, type EquipmentSlotDefinition } from "../game-data/equipment-loadout.ts";
export interface EquipmentInspectorUi {
    readonly closed: boolean;
}
interface State {
    root: HTMLElement;
    owner: EquipmentLoadout;
    definitions: readonly EquipmentSlotDefinition[];
    inventory: (() => Readonly<Record<string, number>>) | null;
    publish: ((snapshot: EquipmentLoadoutSnapshot) => void) | null;
    selects: HTMLSelectElement[];
    listeners: (() => void)[];
    closed: boolean;
}
const states = new WeakMap<EquipmentInspectorUi, State>();
function requireUi(owner: EquipmentInspectorUi): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("equipment Inspector is closed or foreign");
    return state;
}
function render(state: State): void {
    const inventory = state.inventory!(), snapshot = readEquipmentLoadoutSnapshot(state.owner);
    state.selects.forEach((select, index) => {
        const definition = state.definitions[index]!, current = snapshot.slots[definition.id] ?? null;
        select.replaceChildren(new Option("None", ""));
        for (const item of definition.accepts)
            if ((inventory[item] ?? 0) > 0)
                select.append(new Option(`${item} (${inventory[item]})`, item));
        select.value = current ?? "";
    });
}
/** AX-EQU-001 */
export function initializeEquipmentInspectorUi(root: HTMLElement, owner: EquipmentLoadout, definitions: readonly EquipmentSlotDefinition[],
inventory: () => Readonly<Record<string, number>>, publish?: (snapshot: EquipmentLoadoutSnapshot) => void): EquipmentInspectorUi {
    if (!Object.isFrozen(definitions) || definitions.length !== owner.slotCount || typeof inventory !== "function"
        || publish !== undefined && typeof publish !== "function")
        throw new TypeError("equipment Inspector input is invalid");
    const selects: HTMLSelectElement[] = [], listeners: (() => void)[] = [];
    root.replaceChildren();
    const state: State = { root, owner, definitions, inventory, publish: publish ?? null, selects, listeners, closed: false };
    for (const definition of definitions) {
        const label = document.createElement("label"), select = document.createElement("select");
        label.textContent = definition.id;
        label.append(select);
        root.append(label);
        const listener = () => {
            const item = select.value || null, quantity = item === null ? 0 : state.inventory!()[item] ?? 0;
            setEquipmentSlot(owner, definition.id, item, quantity);
            state.publish?.(readEquipmentLoadoutSnapshot(owner));
            render(state);
        };
        select.addEventListener("change", listener);
        selects.push(select);
        listeners.push(listener);
    }
    render(state);
    const facade = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true,
            get: () => state.closed } })) as EquipmentInspectorUi;
    states.set(facade, state);
    return facade;
}
/** AX-EQU-002 */
export function refreshEquipmentInspectorUi(owner: EquipmentInspectorUi): void { render(requireUi(owner)); }
/** AX-EQU-003 */
export function destroyEquipmentInspectorUi(owner: EquipmentInspectorUi): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("equipment Inspector is foreign");
    if (state.closed)
        return;
    state.selects.forEach((select, index) => select.removeEventListener("change", state.listeners[index]!));
    state.inventory = null;
    state.publish = null;
    state.selects.length = 0;
    state.listeners.length = 0;
    state.closed = true;
}
