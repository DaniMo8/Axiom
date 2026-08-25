import assert from "node:assert/strict";
import test from "node:test";
import { canonicalNumericValue,
decodePersistentScopes, encodePersistentScopes, measureNumericScopeOracle } from "../experiments/game-data-numeric-scope-lab.ts";
test("M24 numeric and scope oracle covers canonical boundaries and filtering", () => {
    const result = measureNumericScopeOracle();
    assert.equal(result.boundaryExact, true);
    assert.equal(result.negativeZeroCanonical, true);
    assert.equal(result.scopeRoundTripExact, true);
    assert.equal(result.excludedScopes, 3);
    assert.equal(result.randomizedCases, 100000);
    assert.equal(result.randomizedExact, true);
});
test("M24 numeric and scope oracle rejects malformed and noncanonical data", () => {
    assert.throws(() => canonicalNumericValue("i32", Number.NaN, 0, 1), RangeError);
    assert.throws(() => canonicalNumericValue("u32", 1, -1, 2), RangeError);
    assert.throws(() => encodePersistentScopes([
        { id: 1, scope: "campaign", value: 1 }, { id: 1, scope: "campaign", value: 2 }
    ]), /duplicate/);
    assert.throws(() => decodePersistentScopes(new TextEncoder().encode("[[2,\"profile\",1],[1,\"campaign\",1]]")), /noncanonical/);
});
