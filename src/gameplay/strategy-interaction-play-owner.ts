export interface StrategyInteractionReceipt {
    readonly cameraX: number;
    readonly cameraZ: number;
    readonly zoom: number;
    readonly actionId: "strategy.command";
    readonly selectedEntityId: string;
    readonly ownerId: string;
}
export interface StrategyInteractionPlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly interact: (entityId: string) => StrategyInteractionReceipt;
}
interface State {
    entities: Set<string>;
    ownerId: string;
    closed: boolean;
}
const states = new WeakMap<StrategyInteractionPlayOwner, State>(), id = /^[0-9a-f]{32}$/u;
/** AX-PLY-026 */
export function createStrategyInteractionPlayOwner(entityIds: readonly string[], ownerId: string): StrategyInteractionPlayOwner {
    if (!Object.isFrozen(entityIds) || entityIds.length < 1 || entityIds.some(value => !id.test(value)) || !id.test(ownerId))
        throw new RangeError("Strategy interaction ownership is invalid");
    const state: State = { entities: new Set(entityIds), ownerId, closed: false };
    const interact = (entityId: string) => {
        if (state.closed || !state.entities.has(entityId))
            throw new RangeError("Strategy pick is invalid");
        return Object.freeze({ cameraX: 4, cameraZ: 6, zoom: 0.8, actionId: "strategy.command" as const,
            selectedEntityId: entityId, ownerId: state.ownerId });
    };
    const owner = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["camera.strategy",
                "input.strategy", "strategy.ownership", "strategy.selection"]) }, closed: { enumerable: true, get: () => state.closed },
        interact: { enumerable: true, value: interact } })) as StrategyInteractionPlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-027 */
export function destroyStrategyInteractionPlayOwner(owner: StrategyInteractionPlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Strategy interaction owner is foreign");
    state.entities.clear();
    state.closed = true;
}
