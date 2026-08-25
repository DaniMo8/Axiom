import test from "node:test";
import assert from "node:assert/strict";
import { clampFinite, nearlyEqual } from "../src/core/scalar.ts";
test("COR-001 clamps boundaries and preserves interior values", () => {
    assert.equal(clampFinite(-2, -1, 1), -1);
    assert.equal(clampFinite(2, -1, 1), 1);
    assert.equal(clampFinite(0.25, -1, 1), 0.25);
    assert.equal(clampFinite(1, -1, 1), 1);
});
test("COR-001 accepts a zero-width interval", () => {
    assert.equal(clampFinite(100, 3, 3), 3);
});
test("COR-001 rejects non-finite and reversed operands", () => {
    for (const values of [[NaN, 0, 1], [0, -Infinity, 1], [0, 0, Infinity], [0, 2, 1]]) {
        assert.throws(() => clampFinite(values[0], values[1], values[2]), RangeError);
    }
});
test("COR-002 applies absolute and relative tolerance", () => {
    assert.equal(nearlyEqual(0.00001, 0, 0.00001, 0), true);
    assert.equal(nearlyEqual(1000001, 1000000, 0, 0.000001), true);
    assert.equal(nearlyEqual(1.01, 1, 0.001, 0.001), false);
    assert.equal(nearlyEqual(-10, -10, 0, 0), true);
});
test("COR-002 rejects invalid values and tolerances", () => {
    assert.equal(nearlyEqual(NaN, 0, 1, 1), false);
    assert.equal(nearlyEqual(Infinity, Infinity, 0, 0), false);
    assert.equal(nearlyEqual(0, 0, -1, 0), false);
    assert.equal(nearlyEqual(0, 0, 0, -1), false);
});
