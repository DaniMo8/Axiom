import assert from "node:assert/strict";
import test from "node:test";
import { measureSemanticInputTrace } from "../experiments/semantic-input-trace-lab.ts";
test("M34 semantic trace is compact deterministic and diagnosable", () => {
    const result = measureSemanticInputTrace();
    assert.ok(result.sizeReductionFactor >= 5);
    assert.equal(result.stateHashesExact, true);
    assert.equal(result.diagnosticMetadataPresent, true);
    assert.equal(result.explicitMigration, true);
    assert.ok(result.semanticTraceBytes <= 8 * 1024 * 1024);
});
test("M34 semantic trace handles minimum and validates duration", () => {
    assert.equal(measureSemanticInputTrace(1).stateHashesExact, true);
    assert.throws(() => measureSemanticInputTrace(0), RangeError);
    assert.throws(() => measureSemanticInputTrace(3601), RangeError);
    assert.throws(() => measureSemanticInputTrace(1.5), RangeError);
});
