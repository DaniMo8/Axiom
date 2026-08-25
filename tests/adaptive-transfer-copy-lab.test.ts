import assert from "node:assert/strict";
import test from "node:test";
import { measureAdaptiveTransferCopy } from "../experiments/adaptive-transfer-copy-lab.ts";
test("M35 transfer experiment measures ownership and exact bytes honestly", () => {
    const result = measureAdaptiveTransferCopy(65536, 5);
    assert.equal(result.bytesExact, true);
    assert.equal(result.sourceDetached, true);
    assert.equal(result.replacementOwned, true);
    assert.equal(result.cancellationReleasedExactlyOnce, true);
    assert.equal(result.clonePeakOwnedBytes, 131072);
    assert.equal(result.transferPeakOwnedBytes, 65536);
    assert.equal(result.adopted, result.p95Improvement >= 0.2);
});
test("M35 transfer experiment handles empty buffers and validates limits", () => {
    const empty = measureAdaptiveTransferCopy(0, 5);
    assert.equal(empty.bytesExact, true);
    assert.equal(empty.adopted, false);
    assert.throws(() => measureAdaptiveTransferCopy(-1, 5), RangeError);
    assert.throws(() => measureAdaptiveTransferCopy(64 * 1024 * 1024 + 1, 5), RangeError);
    assert.throws(() => measureAdaptiveTransferCopy(1, 4), RangeError);
    assert.throws(() => measureAdaptiveTransferCopy(1, 101), RangeError);
});
