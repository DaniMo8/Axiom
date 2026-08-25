import assert from "node:assert/strict";
import test from "node:test";
import { compileInternedConditions, measureConditionCompile, measureTypedCausalTrace } from "../experiments/trigger-intern-trace-lab.ts";
test("M25 condition compiler byte-checks collisions and reports compile gate honestly", () => {
    const a = new Uint8Array([1, 2]);
    const b = new Uint8Array([1, 3]);
    const result = compileInternedConditions([a, b, a], 2, () => 7);
    assert.equal(result.uniqueCount, 2);
    assert.deepEqual([...result.ruleCondition], [0, 1, 0]);
    const measured = measureConditionCompile(10000, 100, 32);
    assert.equal(measured.exactReferences, true);
    assert.equal(measured.collisionGuardExact, true);
    assert.equal(measured.adopted, measured.savedFraction >= 0.3 && measured.compileRatio <= 1.5);
});
test("M25 typed causal trace stays below sixteen bytes with explicit truncation", () => {
    const result = measureTypedCausalTrace();
    assert.equal(result.bytesPerRecord, 12);
    assert.equal(result.parentExact, true);
    assert.equal(result.truncationExplicit, true);
    assert.equal(result.adopted, true);
});
test("M25 intern and trace experiments reject malformed limits", () => {
    assert.throws(() => compileInternedConditions([new Uint8Array(1)], 2), RangeError);
    assert.throws(() => measureConditionCompile(0), RangeError);
    assert.throws(() => measureConditionCompile(10, 11), RangeError);
    assert.throws(() => measureTypedCausalTrace(0), RangeError);
});
