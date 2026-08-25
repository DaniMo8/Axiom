import type { DemoFlowNodeRecord } from "./project-readiness.ts";
export interface StrategyOutcomePlayOwner {
    readonly capabilities: readonly string[];
    readonly closed: boolean;
    readonly resolve: (won: boolean) => Readonly<{
        readonly outcome: "win" | "lose";
        readonly nodeId: string;
    }>;
}
interface State {
    success: string;
    failure: string;
    closed: boolean;
}
const states = new WeakMap<StrategyOutcomePlayOwner, State>();
/** AX-PLY-024 */
export function createStrategyOutcomePlayOwner(nodes: readonly DemoFlowNodeRecord[]): StrategyOutcomePlayOwner {
    if (!Object.isFrozen(nodes))
        throw new TypeError("Strategy outcome nodes are invalid");
    const success = nodes.find(node => node.kind === "success"), failure = nodes.find(node => node.kind === "failure");
    if (success === undefined || failure === undefined)
        throw new RangeError("Strategy outcome routes are missing");
    const state: State = { success: success.id, failure: failure.id, closed: false };
    const resolve = (won: boolean) => {
        if (state.closed || typeof won !== "boolean")
            throw new TypeError("Strategy outcome is invalid");
        return Object.freeze({ outcome: won ? "win" as const : "lose" as const, nodeId: won ? state.success : state.failure });
    };
    const owner = Object.freeze(Object.defineProperties({}, { capabilities: { enumerable: true, value: Object.freeze(["flow.win-lose"]) },
        closed: { enumerable: true, get: () => state.closed }, resolve: { enumerable: true, value: resolve } })) as StrategyOutcomePlayOwner;
    states.set(owner, state);
    return owner;
}
/** AX-PLY-025 */
export function destroyStrategyOutcomePlayOwner(owner: StrategyOutcomePlayOwner): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("Strategy outcome owner is foreign");
    state.closed = true;
}
