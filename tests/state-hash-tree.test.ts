import assert from "node:assert/strict";
import test from "node:test";
import { copyStateHashPage, createStateHashTree,
destroyStateHashTree, locateFirstStateDifference, readStateHashTreeSnapshot, replaceStateHashPage } from "../src/diagnostics/state-hash-tree.ts";
function pages(count: number): readonly Uint8Array[] {
    return Object.freeze(Array.from({ length: count }, (_, index) => new Uint8Array([index & 255, index >>> 8])));
}
test("AX-DIA-010–014 build, update, localize, copy, and preserve source ownership", () => {
    const source = pages(5), left = createStateHashTree(source), right = createStateHashTree(source);
    source[2]![0] = 99;
    assert.equal(locateFirstStateDifference(left, right).pageIndex, null);
    assert.equal(replaceStateHashPage(right, 3, new Uint8Array([7, 8, 9])), true);
    const difference = locateFirstStateDifference(left, right);
    assert.equal(difference.pageIndex, 3);
    assert.ok(difference.digestComparisons <= 4);
    const output = new Uint8Array(3);
    assert.equal(copyStateHashPage(right, 3, output), 3);
    assert.deepEqual(output, new Uint8Array([7, 8, 9]));
    destroyStateHashTree(left);
    destroyStateHashTree(right);
});
test("equal roots perform complete page-byte verification and identical replacement is no-op", () => {
    const tree = createStateHashTree(pages(3)), other = createStateHashTree(pages(3)), before = readStateHashTreeSnapshot(tree);
    assert.equal(replaceStateHashPage(tree, 1, new Uint8Array([1, 0])), false);
    assert.equal(readStateHashTreeSnapshot(tree).generation, before.generation);
    const result = locateFirstStateDifference(tree, other);
    assert.equal(result.pageIndex, null);
    assert.equal(result.pageByteComparisons, 3);
    destroyStateHashTree(tree);
    destroyStateHashTree(other);
});
test("hash trees preserve page order and find the first of multiple differences", () => {
    const left = createStateHashTree(pages(7)), right = createStateHashTree(pages(7));
    replaceStateHashPage(right, 5, new Uint8Array([5, 9]));
    replaceStateHashPage(right, 1, new Uint8Array([1, 9]));
    assert.equal(locateFirstStateDifference(left, right).pageIndex, 1);
    const reordered = createStateHashTree(Object.freeze([new Uint8Array([1]), new Uint8Array([0])]));
    const ordered = createStateHashTree(Object.freeze([new Uint8Array([0]), new Uint8Array([1])]));
    assert.notEqual(readStateHashTreeSnapshot(reordered).rootLaneA, readStateHashTreeSnapshot(ordered).rootLaneA);
    for (const owner of [left, right, reordered, ordered])
        destroyStateHashTree(owner);
});
test("65,536-page localization exceeds the ten-times digest gate", () => {
    const source = pages(65536), left = createStateHashTree(source), right = createStateHashTree(source);
    replaceStateHashPage(right, 65535, new Uint8Array([0, 0, 1]));
    const result = locateFirstStateDifference(left, right);
    assert.equal(result.pageIndex, 65535);
    assert.ok(65536 / result.digestComparisons >= 10);
    destroyStateHashTree(left);
    destroyStateHashTree(right);
});
test("state hash validation and budget failures are atomic", () => {
    assert.throws(() => createStateHashTree([new Uint8Array()]));
    const shared = new Uint8Array(4), tree = createStateHashTree(Object.freeze([shared.subarray(0, 2)])), before = readStateHashTreeSnapshot(tree);
    assert.throws(() => replaceStateHashPage(tree, 1, new Uint8Array()));
    assert.deepEqual(readStateHashTreeSnapshot(tree), before);
    assert.throws(() => copyStateHashPage(tree, 0, new Uint8Array(1)));
    destroyStateHashTree(tree);
    destroyStateHashTree(tree);
    assert.throws(() => readStateHashTreeSnapshot(tree));
});
