import assert from "node:assert/strict";
import test from "node:test";
import { projectViewportGroundPoint } from "../src/app/viewport-selection.ts";
import { readFile } from "node:fs/promises";
test("AX-APP-258 projects a viewport ray onto the World ground plane", () => {
    const output = new Float64Array(3);
    assert.equal(projectViewportGroundPoint(new Float32Array([2, 10, 4]), new Float32Array([0.5, -1, -0.25]), output), true);
    assert.deepEqual([...output], [7, 0, 1.5]);
    assert.equal(projectViewportGroundPoint(new Float32Array([0, 1, 0]), new Float32Array([1, 0, 0]), output), false);
});
test("AX-APP-259 routes top-down viewport targets to the live generic command owner with a public receipt", async () => {
    const source = await readFile("src/app/main.ts", "utf8");
    assert.match(source, /setViewportWorldPointPublisher\(viewportSelection/u);
    assert.match(source, /strategyCommandPlayOwner\.command\(x, z\)/u);
    assert.match(source, /axiomTopDownCommandReceipt/u);
});
