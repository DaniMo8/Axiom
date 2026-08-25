export interface EquipmentSlotDefinition {
    readonly id: string;
    readonly accepts: readonly string[];
    readonly conflicts: readonly string[];
}
export interface EquipmentLoadout {
    readonly slotCount: number;
    readonly generation: number;
    readonly closed: boolean;
}
export interface EquipmentLoadoutSnapshot {
    readonly slots: Readonly<Record<string, string | null>>;
    readonly generation: number;
}
interface State {
    definitions: readonly EquipmentSlotDefinition[];
    values: (string | null)[];
    generation: number;
    closed: boolean;
}
const states = new WeakMap<EquipmentLoadout, State>(), name = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u, item = /^[0-9a-f]{32}$/u;
function requireLoadout(owner: EquipmentLoadout): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("equipment loadout is closed or foreign");
    return state;
}
/** AX-DAT-024 */
export function createEquipmentLoadout(definitions: readonly EquipmentSlotDefinition[]): EquipmentLoadout {
    if (!Array.isArray(definitions) || !Object.isFrozen(definitions) || definitions.length < 1 || definitions.length > 128)
        throw new RangeError("equipment slots are invalid");
    const owned = definitions.map(value => {
        if (!Object.isFrozen(value) || !name.test(value.id) || !Object.isFrozen(value.accepts)
            || !Object.isFrozen(value.conflicts) || value.accepts.length < 1 || value.accepts.length > 1024 || value.conflicts.length > 127
            || value.accepts.some((id: string) => !item.test(id)) || value.conflicts.some((id: string) => !name.test(id)))
            throw new TypeError("equipment slot is invalid");
        return Object.freeze({ id: value.id, accepts: Object.freeze([...value.accepts].sort()), conflicts: Object.freeze([...value.conflicts].sort()) });
    }).sort((a, b) => a.id.localeCompare(b.id));
    for (let index = 0; index < owned.length; index += 1) {
        if (index > 0 && owned[index - 1]!.id === owned[index]!.id)
            throw new Error("duplicate equipment slot");
        for (const conflict of owned[index]!.conflicts) {
            const other = owned.find(slot => slot.id === conflict);
            if (other === undefined || !other.conflicts.includes(owned[index]!.id))
                throw new Error("equipment conflict is not symmetric");
        }
    }
    const state: State = { definitions: Object.freeze(owned), values: Array(owned.length).fill(null), generation: 0, closed: false };
    const facade = Object.freeze(Object.defineProperties({}, { slotCount: { enumerable: true, value: owned.length }, generation: { enumerable: true,
            get: () => state.generation }, closed: { enumerable: true, get: () => state.closed } })) as EquipmentLoadout;
    states.set(facade, state);
    return facade;
}
/** AX-DAT-025 */
export function setEquipmentSlot(owner: EquipmentLoadout, slotId: string, itemId: string | null, inventoryQuantity: number): void {
    const state = requireLoadout(owner), rank = state.definitions.findIndex(slot => slot.id === slotId);
    if (rank < 0 || !Number.isSafeInteger(inventoryQuantity) || inventoryQuantity < 0 || itemId !== null && (!item.test(itemId)
        || inventoryQuantity < 1 || !state.definitions[rank]!.accepts.includes(itemId)))
        throw new RangeError("equipment assignment is invalid");
    const next = [...state.values];
    next[rank] = itemId;
    if (itemId !== null)
        for (const conflict of state.definitions[rank]!.conflicts)
            next[state.definitions.findIndex(slot => slot.id === conflict)] = null;
    state.values = next;
    state.generation += 1;
}
/** AX-DAT-026 */
export function readEquipmentLoadoutSnapshot(owner: EquipmentLoadout): EquipmentLoadoutSnapshot {
    const state = requireLoadout(owner);
    return Object.freeze({ slots: Object.freeze(Object.fromEntries(state.definitions.map((slot, index) => [slot.id, state.values[index]!]))),
        generation: state.generation });
}
/** AX-DAT-027 */
export function destroyEquipmentLoadout(owner: EquipmentLoadout): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("equipment loadout is foreign");
    if (state.closed)
        return;
    state.values.fill(null);
    state.closed = true;
}
