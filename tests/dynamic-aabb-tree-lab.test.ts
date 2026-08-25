import assert from "node:assert/strict";
import test from "node:test";
import { runDynamicAabbTreeControl } from "../experiments/dynamic-aabb-tree-lab.ts";
test("M23 unbalanced dynamic-tree control exactly matches brute force", () => {
    const result = runDynamicAabbTreeControl(10000, false);
    assert.equal(result.matches, true);
    assert.ok(result.nodeVisits < result.count);
    assert.ok(result.height > 0);
});
test("M23 unbalanced dynamic-tree control exposes identical-box degeneration", () => {
    const result = runDynamicAabbTreeControl(1000, true);
    assert.equal(result.matches, true);
    assert.ok(result.height > 400);
    assert.throws(() => runDynamicAabbTreeControl(0, false), RangeError);
});
test("M23 rotated dynamic-tree control bounds identical-box height and stays exact", () => {
    const result = runDynamicAabbTreeControl(10000, true, true);
    assert.equal(result.matches, true);
    assert.ok(result.height < 20);
    assert.equal(result.rotations, true);
});
