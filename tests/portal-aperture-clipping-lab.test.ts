import assert from "node:assert/strict";
import test from "node:test";
import { createApertureTraversalWorkspace, measureApertureClippingCorpus, measureBranchingApertureCorpus, measureDisjointApertureTraversal,
submitRoomsThroughDisjointApertures, submitRoomsThroughApertures, } from "../experiments/portal-aperture-clipping-lab.ts";
test("M28 aperture clipping matches a ray oracle and survives cyclic reorder", () => {
    const result = measureApertureClippingCorpus();
    assert.equal(result.falseCullCount, 0);
    assert.equal(result.falseSubmitCount, 0);
    assert.equal(result.reorderedExact, true);
    assert.equal(result.closedPortalExact, true);
    assert.equal(result.cameraOnPlaneExact, true);
});
test("M28 disjoint aperture hot traversal clears the reference latency gate", () => {
    const result = measureDisjointApertureTraversal(2000);
    assert.equal(result.iterations, 2000);
    assert.ok(result.p95Milliseconds < 0.5);
    assert.ok(result.checksum > 0);
    assert.throws(() => measureDisjointApertureTraversal(0), RangeError);
});
test("M28 disjoint aperture ownership matches branching multi-floor path oracle", () => {
    const result = measureBranchingApertureCorpus();
    assert.equal(result.floorCount, 3);
    assert.equal(result.oracleExact, true);
    assert.equal(result.reorderedExact, true);
    assert.ok(result.maximumRegionsUsed >= 2);
    assert.equal(result.temporalFalseCullCount, 0);
    assert.equal(result.steadyStateAllocations, 0);
});
test("M28 disjoint traversal enforces caller storage and angular-region bounds", () => {
    assert.throws(() => createApertureTraversalWorkspace(0, 1), RangeError);
    assert.throws(() => createApertureTraversalWorkspace(1, 0), RangeError);
    const workspace = createApertureTraversalWorkspace(2, 1);
    assert.throws(() => submitRoomsThroughDisjointApertures(2, [], 0, 0, 0, workspace, new Uint16Array(1)), RangeError);
    const portals = [
        { from: 0, to: 1, x: 1, minimumY: 0.5, maximumY: 1, open: true },
        { from: 0, to: 1, x: 1, minimumY: -1, maximumY: -0.5, open: true },
    ];
    assert.throws(() => submitRoomsThroughDisjointApertures(2, portals, 0, 0, 0, workspace, new Uint16Array(2)), /angular region capacity/);
});
test("M28 aperture clipping rejects hostile graphs atomically", () => {
    assert.throws(() => submitRoomsThroughApertures(0, [], 0, 0, 0), RangeError);
    assert.throws(() => submitRoomsThroughApertures(1, [], 1, 0, 0), RangeError);
    assert.throws(() => submitRoomsThroughApertures(2, [
        { from: 0, to: 2, x: 1, minimumY: -1, maximumY: 1, open: true },
    ], 0, 0, 0), RangeError);
    assert.throws(() => submitRoomsThroughApertures(2, [
        { from: 0, to: 1, x: 1, minimumY: 1, maximumY: -1, open: true },
    ], 0, 0, 0), RangeError);
    assert.throws(() => submitRoomsThroughApertures(2, [], 0, Number.NaN, 0), RangeError);
});
