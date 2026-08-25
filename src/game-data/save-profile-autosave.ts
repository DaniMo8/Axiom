import { saveProfileSlot, type SaveProfileAuthority, type SaveProfileSlotMetadata } from "./save-profile-authority.ts";
export interface SaveProfileAutosavePolicy {
    readonly closed: boolean;
}
export interface SaveProfileAutosaveReceipt {
    readonly status: "saved" | "not-due";
    readonly slotId: string | null;
    readonly savedAtMs: number;
    readonly metadata: SaveProfileSlotMetadata | null;
}
interface State {
    intervalMs: number;
    maximumSlots: number;
    lastSavedAtMs: number;
    next: number;
    closed: boolean;
}
const states = new WeakMap<SaveProfileAutosavePolicy, State>();
function requirePolicy(owner: SaveProfileAutosavePolicy): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("autosave policy is closed or foreign");
    return state;
}
/** AX-SAV-009 */
export function createSaveProfileAutosavePolicy(intervalMs: number, maximumSlots: number): SaveProfileAutosavePolicy {
    if (!Number.isSafeInteger(intervalMs) || intervalMs < 10000 || intervalMs > 3600000
        || !Number.isSafeInteger(maximumSlots) || maximumSlots < 1 || maximumSlots > 8)
        throw new RangeError("autosave policy input is invalid");
    const state = { intervalMs, maximumSlots, lastSavedAtMs: -1, next: 0, closed: false };
    const owner = Object.freeze(Object.defineProperties({}, { closed: { enumerable: true, get: () => state.closed } })) as SaveProfileAutosavePolicy;
    states.set(owner, state);
    return owner;
}
/** AX-SAV-010 */
export async function serviceSaveProfileAutosave(policy:
SaveProfileAutosavePolicy, authority: SaveProfileAuthority, value: unknown, nowMs: number): Promise<SaveProfileAutosaveReceipt> {
    const state = requirePolicy(policy);
    if (!Number.isFinite(nowMs) || nowMs < 0)
        throw new RangeError("autosave time is invalid");
    if (state.lastSavedAtMs >= 0 && nowMs - state.lastSavedAtMs < state.intervalMs)
        return Object.freeze({ status: "not-due", slotId: null, savedAtMs: nowMs, metadata: null });
    const slotId = `autosave.${state.next + 1}`, metadata = await saveProfileSlot(authority, slotId, value, nowMs);
    state.lastSavedAtMs = nowMs;
    state.next = (state.next + 1) % state.maximumSlots;
    return Object.freeze({ status: "saved", slotId, savedAtMs: nowMs, metadata });
}
/** AX-SAV-011 */
export function destroySaveProfileAutosavePolicy(owner: SaveProfileAutosavePolicy): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("autosave policy is foreign");
    state.closed = true;
}
