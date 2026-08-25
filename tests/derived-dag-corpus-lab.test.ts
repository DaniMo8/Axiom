import assert from "node:assert/strict";
import test from "node:test";
import { compileDerivedOrder, measureDerivedDagCorpus } from "../experiments/derived-dag-corpus-lab.ts";
test("M24 derived graph corpus is reorder-exact across adverse shapes", () => {
    const result = measureDerivedDagCorpus();
    assert.equal(result.randomizedExact, true);
    assert.equal(result.deepChainExact, true);
    assert.equal(result.diamondExact, true);
    assert.equal(result.fanOutExact, true);
    assert.equal(result.reorderExact, true);
    assert.equal(result.exactCyclePath, "cycle:1>2>1");
});
test("M24 derived graph compiler rejects malformed identity and duplicates", () => {
    assert.deepEqual([...compileDerivedOrder(3, [{ from: 0, to: 2 }])], [0, 1, 2]);
    assert.throws(() => compileDerivedOrder(0, []), RangeError);
    assert.throws(() => compileDerivedOrder(2, [{ from: 0, to: 2 }]), RangeError);
    assert.throws(() => compileDerivedOrder(2, [{ from: 0, to: 1 }, { from: 0, to: 1 }]), /duplicate/);
    const deepCycle = Array.from({ length: 9999 }, (_, from) => ({ from, to: from + 1 }));
    deepCycle.push({ from: 9999, to: 0 });
    assert.throws(() => compileDerivedOrder(10000, deepCycle), /^Error: cycle:0>1>/);
    assert.throws(() => measureDerivedDagCorpus(15), RangeError);
});
