export interface RoundSessionFlowAsset {
    readonly id: string;
    readonly rounds: number;
    readonly attemptsPerRound: number;
    readonly successScore: number | null;
    readonly failureScore: number | null;
    readonly continueOutcome: string;
    readonly successOutcome: string;
    readonly failureOutcome: string;
}
export interface RoundSessionFlowRuntime {
    readonly generation: number;
    readonly closed: boolean;
}
export interface RoundSessionFlowReceipt {
    readonly status: "continue" | "round-complete" | "session-success" | "session-failure";
    readonly round: number;
    readonly attempt: number;
    readonly cumulativeScore: number;
    readonly outcome: string;
}
interface State {
    asset: RoundSessionFlowAsset;
    round: number;
    attempt: number;
    score: number;
    generation: number;
    closed: boolean;
}
const states = new WeakMap<RoundSessionFlowRuntime, State>(), name = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/u;
function requireRuntime(owner: RoundSessionFlowRuntime): State {
    const state = states.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner))
        throw new TypeError("round flow runtime is closed or foreign");
    return state;
}
/** AX-RND-001 */
export function compileRoundSessionFlowAsset(asset: RoundSessionFlowAsset): RoundSessionFlowAsset {
    if (!Object.isFrozen(asset) || !name.test(asset.id) || !Number.isSafeInteger(asset.rounds) || asset.rounds < 1 || asset.rounds > 1000
        || !Number.isSafeInteger(asset.attemptsPerRound) || asset.attemptsPerRound < 1 || asset.attemptsPerRound > 100
        || asset.successScore !== null && !Number.isFinite(asset.successScore) || asset.failureScore !== null && !Number.isFinite(asset.failureScore)
        || !name.test(asset.continueOutcome) || !name.test(asset.successOutcome) || !name.test(asset.failureOutcome))
        throw new RangeError("round flow asset is invalid");
    return Object.freeze({ ...asset });
}
/** AX-RND-002 */
export function createRoundSessionFlowRuntime(asset: RoundSessionFlowAsset): RoundSessionFlowRuntime {
    const owned = compileRoundSessionFlowAsset(asset),
    state: State = { asset: owned, round: 1, attempt: 0, score: 0, generation: 0, closed: false }, facade = Object.freeze(Object.defineProperties({}, {
        generation: { enumerable: true, get: () => state.generation }, closed: { enumerable: true, get: () => state.closed },
    })) as RoundSessionFlowRuntime;
    states.set(facade, state);
    return facade;
}
/** AX-RND-003 */
export function advanceRoundSessionFlow(owner: RoundSessionFlowRuntime, score: number, objectiveComplete: boolean): RoundSessionFlowReceipt {
    const state = requireRuntime(owner);
    if (!Number.isFinite(score) || typeof objectiveComplete !== "boolean")
        throw new RangeError("round result is invalid");
    state.score += score;
    state.attempt += 1;
    state.generation += 1;
    const success = objectiveComplete || state.asset.successScore !== null && state.score >= state.asset.successScore;
    const failure = state.asset.failureScore !== null && state.score <= state.asset.failureScore;
    let status: RoundSessionFlowReceipt["status"] = "continue", outcome = state.asset.continueOutcome;
    if (success) {
        status = "session-success";
        outcome = state.asset.successOutcome;
    }
    else if (failure) {
        status = "session-failure";
        outcome = state.asset.failureOutcome;
    }
    else if (state.attempt >= state.asset.attemptsPerRound) {
        if (state.round >= state.asset.rounds) {
            status = "session-failure";
            outcome = state.asset.failureOutcome;
        }
        else {
            status = "round-complete";
            state.round += 1;
            state.attempt = 0;
        }
    }
    return Object.freeze({ status, round: state.round, attempt: state.attempt, cumulativeScore: state.score, outcome });
}
/** AX-RND-004 */
export function readRoundSessionFlowSnapshot(owner: RoundSessionFlowRuntime): Readonly<{
    round: number;
    attempt: number;
    cumulativeScore: number;
    generation: number;
}> {
    const state = requireRuntime(owner);
    return Object.freeze({ round: state.round, attempt: state.attempt, cumulativeScore: state.score,
        generation: state.generation });
}
/** AX-RND-005 */
export function destroyRoundSessionFlowRuntime(owner: RoundSessionFlowRuntime): void {
    const state = states.get(owner);
    if (state === undefined || !Object.isFrozen(owner))
        throw new TypeError("round flow runtime is foreign");
    state.closed = true;
}
