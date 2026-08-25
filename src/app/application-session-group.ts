export interface ApplicationSessionGroup {
    readonly sessionCount: 3;
    readonly closed: boolean;
}
export interface ApplicationSessionEntry {
    readonly id: "asset-viewer" | "hub" | "project-session";
    readonly close: () => void;
}
interface State {
    entries: readonly ApplicationSessionEntry[];
    closed: boolean;
}
const states = new WeakMap<ApplicationSessionGroup, State>(), expected = ["project-session", "asset-viewer", "hub"] as const;
/** AX-SES-001 */
export function createApplicationSessionGroup(entries: readonly ApplicationSessionEntry[]): ApplicationSessionGroup {
    if (!Array.isArray(entries) || !Object.isFrozen(entries) || entries.length !== 3)
        throw new TypeError("application sessions are invalid");
    const owned = entries.map((entry, index) => {
        if (!Object.isFrozen(entry) || entry.id !== expected[index] || typeof entry.close !== "function")
            throw new TypeError("application session entry is invalid");
        return Object.freeze({ ...entry });
    });
    const state: State = { entries: Object.freeze(owned), closed: false }, owner = Object.freeze(Object.defineProperties({}, {
        sessionCount: { enumerable: true, value: 3 }, closed: { enumerable: true, get: () => state.closed }
    })) as ApplicationSessionGroup;
    states.set(owner, state);
    return owner;
}
/** AX-SES-002 */
export function destroyApplicationSessionGroup(owner: ApplicationSessionGroup): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("application session group is foreign");
    if (state.closed)
        return;
    const failures: unknown[] = [];
    for (let index = state.entries.length - 1; index >= 0; index -= 1)
        try {
            state.entries[index]!.close();
        }
        catch (error) {
            failures.push(error);
        }
    state.closed = true;
    if (failures.length > 0)
        throw new AggregateError(failures, "application session teardown failed");
}
