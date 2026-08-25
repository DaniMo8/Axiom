import { createEquipmentLoadout,
destroyEquipmentLoadout, readEquipmentLoadoutSnapshot, setEquipmentSlot, type EquipmentLoadout } from "../game-data/equipment-loadout.ts";
export interface RpgDataReceipt {
    readonly equipmentGeneration: number;
    readonly equippedItemId: string;
    readonly health: number;
    readonly mana: number;
    readonly hudText: string;
}
export interface RpgDataPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly equipAndRead: () => RpgDataReceipt;
}
interface State {
    loadout: EquipmentLoadout | null;
    health: number;
    mana: number;
    closed: boolean;
}
const states = new WeakMap<RpgDataPlayOwner, State>(), itemId = "85000000000000000000000000000001";
/** AX-PLY-028 */
export function createRpgDataPlayOwner(componentTypes: readonly string[]): RpgDataPlayOwner {
    if (!Object.isFrozen(componentTypes) || !["data.equipment", "data.stats", "ui.data-binding", "ui.hud"]
        .every(kind => componentTypes.includes(kind)))
        throw new RangeError("RPG data dependencies are missing");
    const loadout = createEquipmentLoadout(Object.freeze([Object.freeze({ id: "hand", accepts: Object.freeze([itemId]),
            conflicts: Object.freeze([]) })])), state: State = { loadout, health: 100, mana: 50, closed: false };
    const equipAndRead = () => {
        if (state.closed)
            throw new TypeError("RPG data owner is closed");
        setEquipmentSlot(state.loadout!, "hand", itemId, 1);
        const equipment = readEquipmentLoadoutSnapshot(state.loadout!);
        return Object.freeze({ equipmentGeneration: equipment.generation, equippedItemId: equipment.slots["hand"]!, health: state.health,
            mana: state.mana, hudText: `Health ${state.health} · Mana ${state.mana}` });
    };
    const owner = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["data.equipment",
                "data.stats", "ui.hud"]) }, closed: { enumerable: true, get: () => state.closed },
        equipAndRead: { enumerable: true, value: equipAndRead } })) as RpgDataPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-029 */
export function destroyRpgDataPlayOwner(owner: RpgDataPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("RPG data owner is foreign");
    if (state.closed)
        return;
    destroyEquipmentLoadout(state.loadout!);
    state.loadout = null;
    state.closed = true;
}
