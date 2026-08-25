import test from "node:test";
import assert from "node:assert/strict";
import { projectReviewedRetryPresentation } from "./candidate.mjs";

test("request display text alone cannot enable reviewed retry", () => {
    assert.deepEqual(projectReviewedRetryPresentation(Object.freeze({ affectedItem: "Player", gameEvidence: "needs jump" })), {
        enabled: false,
        guidance: "Open the originating Project requirement before retrying; this request card is not command authority."
    });
});

test("complete Project-bound authority enables only a review step", () => {
    const result = projectReviewedRetryPresentation(Object.freeze({ projectId: "01890f57-7b2c-7cc8-98c4-dc0c0c07398f",
        requirementId: "AX-REQMT-1", originatingCommandId: "scene.place", targets: Object.freeze(["scene:1"]),
        expectedProjectRevision: 7, lockTupleHash: "a".repeat(64) }));
    assert.deepEqual(result, { enabled: true, guidance: "Review the exact originating command preview before retrying." });
});
