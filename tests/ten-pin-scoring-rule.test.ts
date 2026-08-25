import assert from "node:assert/strict";
import test from "node:test";
import { createTenPinScoringRuleAsset, scoreTenPinGame } from "../src/gameplay/ten-pin-scoring-rule.ts";
const rule = createTenPinScoringRuleAsset();
test("AX-RUL-001–002 score perfect, spare and open games", () => {
    assert.equal(scoreTenPinGame(rule, Object.freeze(Array(12).fill(10))).total, 300);
    assert.equal(scoreTenPinGame(rule, Object.freeze(Array(21).fill(5))).total, 150);
    assert.equal(scoreTenPinGame(rule, Object.freeze(Array(20).fill(4))).total, 80);
});
test("AX-RUL-002 reports canonical cumulative frame totals", () => {
    assert.deepEqual(scoreTenPinGame(rule, Object.freeze(Array(20).fill(4))).frameTotals, [8, 16, 24, 32, 40, 48, 56, 64, 72, 80]);
});
test("AX-RUL-002 rejects illegal and incomplete games", () => {
    assert.throws(() => scoreTenPinGame(rule, Object.freeze(Array(11).fill(10))), /rolls/u);
    assert.throws(() => scoreTenPinGame(rule, Object.freeze([8, 5, ...Array(18).fill(0)])), /pinfall/u);
    assert.throws(() => scoreTenPinGame(rule, Object.freeze([...Array(20).fill(0), 1])), /remain/u);
});
