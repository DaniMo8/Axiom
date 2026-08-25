import assert from "node:assert/strict";
import test from "node:test";
import { rtsAcceptanceManifest as rtsDemoManifest } from "../src/conformance/rts-project-fixture.ts";
import { createStrategyOutcomePlayOwner, destroyStrategyOutcomePlayOwner } from "../src/gameplay/strategy-outcome-play-owner.ts";
test("AX-PLY-024/025 resolve authored win and lose routes", () => {
    const owner = createStrategyOutcomePlayOwner(rtsDemoManifest.flowNodes);
    assert.equal(owner.resolve(true).nodeId, "52000000000000000000000000000003");
    assert.equal(owner.resolve(false).outcome, "lose");
    destroyStrategyOutcomePlayOwner(owner);
});
