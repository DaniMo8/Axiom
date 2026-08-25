import { createUnitNavigationDispatch, planUnitMoveCommand, type UnitNavigationDispatch } from "./unit-command-formation.ts";
export interface StrategyCommandPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly command: (x: number, z: number) => UnitNavigationDispatch;
}
interface State {
    unitId: string;
    sequence: number;
    closed: boolean;
}
const states = new WeakMap<StrategyCommandPlayOwner, State>();
/** AX-PLY-017 */
export function createStrategyCommandPlayOwner(componentTypes: readonly string[], unitId: string): StrategyCommandPlayOwner {
    if (!Object.isFrozen(componentTypes) || !["ai.formation-member", "ai.navigation-agent", "camera.strategy", "input.strategy-controller",
        "strategy.owner", "strategy.selection"].every(kind => componentTypes.includes(kind)) || !/^[0-9a-f]{32}$/u.test(unitId))
        throw new RangeError("Strategy command dependencies are missing");
    const state: State = { unitId, sequence: 0, closed: false };
    const command = (x: number, z: number) => {
        if (state.closed)
            throw new TypeError("Strategy command owner is closed");
        const commandId = (++state.sequence).toString(16).padStart(32, "0"), plan = planUnitMoveCommand(Object.freeze([Object.freeze({
                id: state.unitId, enabled: true, commandable: true
            })]), Object.freeze({ id: commandId, selectedUnitIds: Object.freeze([state.unitId]),
            target: Object.freeze([x, 0, z] as const), forward: Object.freeze([0, 1] as const), formation: "grid", spacing: 2 }));
        return createUnitNavigationDispatch(plan, Object.freeze([Object.freeze({ entityId: state.unitId,
                position: Object.freeze([0, 0, 0] as const) })]), .1);
    };
    const owner = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["camera.strategy",
                "input.strategy", "navigation.formation", "strategy.commands", "strategy.ownership", "strategy.selection"]) },
        closed: { enumerable: true, get: () => state.closed }, command: { enumerable: true, value: command } })) as StrategyCommandPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-018 */
export function destroyStrategyCommandPlayOwner(owner: StrategyCommandPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Strategy command owner is foreign");
    state.closed = true;
}
