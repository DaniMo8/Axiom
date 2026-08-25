import assert from "node:assert/strict";
import test from "node:test";
import { epaPenetration, gjkIntersect, measureGjk } from "../experiments/physics-gjk-lab.ts";
function cube(x: number, y: number, z: number): Float64Array {
    const values: number[] = [];
    for (const dz of [-1, 1])
        for (const dy of [-1, 1])
            for (const dx of [-1, 1]) {
                values.push(x + dx, y + dy, z + dz);
            }
    return Float64Array.from(values);
}
test("M27 GJK matches axis-aligned SAT and vertex reorder controls", () => {
    const result = measureGjk();
    assert.equal(result.oracleMatches, result.randomizedCases);
    assert.equal(result.reorderMatches, result.randomizedCases);
    assert.ok(result.maximumIterations <= 32);
    assert.equal(result.touchingAccepted, true);
    assert.equal(result.degenerateExplicit, true);
    assert.equal(result.rotatedOracleMatches, result.rotatedCases);
    assert.equal(result.rotatedReorderMatches, result.rotatedCases);
    assert.equal(result.epaDepthMatches, result.epaCases);
    assert.equal(result.epaReorderMatches, result.epaCases);
});
test("M27 EPA matches box SAT penetration and vertex reorder", () => {
    const origin = cube(0, 0, 0);
    for (const [x, y, z] of [[1.5, 0, 0], [0, -1.25, 0], [0, 0, 0.5], [0.75, 1.5, 1.25]]) {
        const expected = Math.min(2 - Math.abs(x), 2 - Math.abs(y), 2 - Math.abs(z));
        const result = epaPenetration(origin, cube(x, y, z));
        assert.equal(result.status, "penetrating");
        assert.ok(Math.abs(result.depth - expected) < 1e-7);
        const reversed = Float64Array.from([...cube(x, y, z)].reduce<number[]>((output, _, index, source) => {
            if (index % 3 === 0) {
                const offset = source.length - 3 - index;
                output.push(source[offset]!, source[offset + 1]!, source[offset + 2]!);
            }
            return output;
        }, []));
        const reordered = epaPenetration(origin, reversed);
        assert.equal(reordered.status, result.status);
        assert.ok(Math.abs(reordered.depth - result.depth) < 1e-7);
    }
    assert.equal(epaPenetration(origin, cube(3, 0, 0)).status, "separated");
    assert.throws(() => epaPenetration(origin, origin, 0), RangeError);
});
test("M27 GJK rejects malformed vertices and iteration limits", () => {
    const tetra = new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]);
    assert.throws(() => gjkIntersect(new Float64Array(9), tetra), RangeError);
    assert.throws(() => gjkIntersect(tetra, tetra, 0), RangeError);
    const hostile = tetra.slice();
    hostile[0] = Number.NaN;
    assert.throws(() => gjkIntersect(hostile, tetra), RangeError);
});
