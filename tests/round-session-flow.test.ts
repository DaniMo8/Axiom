import assert from "node:assert/strict";
import test from "node:test";
import { advanceRoundSessionFlow, compileRoundSessionFlowAsset,
createRoundSessionFlowRuntime, destroyRoundSessionFlowRuntime, readRoundSessionFlowSnapshot } from "../src/gameplay/round-session-flow.ts";
const asset = compileRoundSessionFlowAsset(Object.freeze({ id: "match.standard", rounds: 2, attemptsPerRound: 2, successScore: 20,
    failureScore: null, continueOutcome: "match.continue", successOutcome: "match.won", failureOutcome: "match.lost" }));
test("AX-RND-001–005 advance attempts, rounds, score and generic outcomes", () => {
    const runtime = createRoundSessionFlowRuntime(asset);
    assert.equal(advanceRoundSessionFlow(runtime, 4, false).status, "continue");
    assert.equal(advanceRoundSessionFlow(runtime, 4, false).status, "round-complete");
    assert.deepEqual(readRoundSessionFlowSnapshot(runtime), { round: 2, attempt: 0, cumulativeScore: 8, generation: 2 });
    assert.equal(advanceRoundSessionFlow(runtime, 12, false).status, "session-success");
    destroyRoundSessionFlowRuntime(runtime);
    assert.equal(runtime.closed, true);
});
