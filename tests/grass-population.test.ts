import assert from "node:assert/strict";
import test from "node:test";
import { createGrassPopulation, destroyGrassPopulation,
hashGrassInstances, readGrassPopulationSnapshot, setGrassResponse, writeGrassInstances } from "../src/environment/grass-population.ts";
function definition(bladeCount = 500000, retentionDenominator: 1 | 2 | 4 | 8 = 4) {
    return Object.freeze({ seed: 0x31415926, bladeCount, width: 256, depth: 256,
        bladeHeight: 1.2, retentionDenominator });
}
test("AX-GRS-001–006 reconstruct bounded coverage without per-blade ownership", () => {
    const owner = createGrassPopulation(definition());
    assert.ok(Math.abs(owner.retainedCount * 4 - owner.bladeCount) / owner.bladeCount < .01);
    assert.equal(owner.byteLength, 80);
    const output = new Float32Array(owner.retainedCount * 4);
    assert.equal(writeGrassInstances(owner, output), owner.retainedCount);
    const firstHash = hashGrassInstances(owner);
    assert.equal(firstHash, hashGrassInstances(createGrassPopulation(definition())));
    setGrassResponse(owner, 12, -4, .25);
    assert.notEqual(hashGrassInstances(owner), firstHash);
    const snapshot = readGrassPopulationSnapshot(owner);
    assert.equal(snapshot.generation, 1);
    assert.deepEqual([snapshot.windX, snapshot.windZ, snapshot.disturbance], [12, -4, .25]);
    destroyGrassPopulation(owner);
    assert.equal(owner.closed, true);
    assert.equal(owner.byteLength, 0);
    assert.throws(() => hashGrassInstances(owner), TypeError);
});
test("AX-GRS-002/003 reject atomically and preserve stable membership", () => {
    const owner = createGrassPopulation(definition(4096, 8));
    const output = new Float32Array(owner.retainedCount * 4).fill(7);
    assert.throws(() => writeGrassInstances(owner, new Float32Array(output.length - 1)), RangeError);
    assert.deepEqual([...output], new Array(output.length).fill(7));
    assert.throws(() => setGrassResponse(owner, Number.NaN, 0, 0), RangeError);
    assert.equal(readGrassPopulationSnapshot(owner).generation, 0);
    setGrassResponse(owner, 0, 0, 0);
    assert.equal(readGrassPopulationSnapshot(owner).generation, 0);
    assert.equal(writeGrassInstances(owner, output), owner.retainedCount);
    assert.ok(output.every(Number.isFinite));
});
test("AX-GRS-001 rejects hostile definitions and foreign owners", () => {
    assert.throws(() => createGrassPopulation({ ...definition(1) }), RangeError);
    assert.throws(() => createGrassPopulation(definition(500001)), RangeError);
    assert.throws(() => createGrassPopulation(Object.freeze({ ...definition(1), width: 0 })), RangeError);
    assert.throws(() => destroyGrassPopulation(Object.freeze({}) as never), TypeError);
});
