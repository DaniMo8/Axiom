import type { GameplayRuntimeFrameReceipt } from "../app/runtime-gameplay-coordinator.ts";
import type { StrategyEconomyVisibilityOwner } from "./strategy-economy-visibility-owner.ts";
export interface StrategyTickOwner {
    readonly tick: number;
    readonly latest: GameplayRuntimeFrameReceipt | null;
    readonly closed: boolean;
}
interface State {
    runtime: StrategyEconomyVisibilityOwner;
    timer: ReturnType<typeof setInterval> | null;
    tick: number;
    latest: GameplayRuntimeFrameReceipt | null;
    closed: boolean;
}
const states = new WeakMap<StrategyTickOwner, State>();
/** AX-PLY-019 */
export function createStrategyTickOwner(runtime: StrategyEconomyVisibilityOwner, intervalMilliseconds: number): StrategyTickOwner {
    if (!Object.isFrozen(runtime) || runtime.closed || !Number.isInteger(intervalMilliseconds) || intervalMilliseconds < 16
        || intervalMilliseconds > 1000)
        throw new RangeError("Strategy tick owner input is invalid");
    const state: State = { runtime, timer: null, tick: 1, latest: null, closed: false }, advance = () => {
        if (state.closed)
            return;
        state.tick += 1;
        state.latest = runtime.frame(state.tick);
    };
    state.timer = setInterval(advance, intervalMilliseconds);
    const owner = Object.freeze(Object.defineProperties({}, { tick: { enumerable: true, get: () => state.tick },
        latest: { enumerable: true, get: () => state.latest }, closed: { enumerable: true, get: () => state.closed } })) as StrategyTickOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-020 */
export function stepStrategyTickOwner(owner: StrategyTickOwner): GameplayRuntimeFrameReceipt {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("Strategy tick owner is closed or foreign");
    state.tick += 1;
    state.latest = state.runtime.frame(state.tick);
    return state.latest;
}
/** AX-PLY-021 */
export function destroyStrategyTickOwner(owner: StrategyTickOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Strategy tick owner is foreign");
    if (state.closed)
        return;
    if (state.timer !== null)
        clearInterval(state.timer);
    state.timer = null;
    state.closed = true;
}
