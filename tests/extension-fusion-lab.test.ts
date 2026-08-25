import assert from "node:assert/strict";
import test from "node:test";
import { measureExtensionFusion } from "../experiments/extension-fusion-lab.ts";
test("M35 extension fusion saves memory without identity or collision loss", () => {
    const result = measureExtensionFusion();
    assert.ok(result.memoryReduction >= .25);
    assert.equal(result.capabilityBoundariesIntact, true);
    assert.equal(result.digestCollisionByteChecked, true);
    assert.equal(result.diagnosticsRetained, true);
});
test("M35 extension fusion reports small non-adoption and validates limits", () => {
    assert.equal(measureExtensionFusion(1, 1).adopted, false);
    assert.throws(() => measureExtensionFusion(0, 1), RangeError);
    assert.throws(() => measureExtensionFusion(1, 0), RangeError);
    assert.throws(() => measureExtensionFusion(10001, 1), RangeError);
});
