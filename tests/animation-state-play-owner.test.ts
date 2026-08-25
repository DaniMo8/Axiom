import assert from "node:assert/strict";
import test from "node:test";
import { createAnimationStatePlayOwner, destroyAnimationStatePlayOwner } from "../src/gameplay/animation-state-play-owner.ts";
test("AX-PLY-032/033 own authored animation state projection", () => {
    const owner = createAnimationStatePlayOwner(Object.freeze([
        "animation.state-graph"
    ]));
    assert.equal(owner.play().state, "idle");
    destroyAnimationStatePlayOwner(owner);
});
