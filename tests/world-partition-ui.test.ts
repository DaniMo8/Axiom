import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-206 exposes bounded partition and data-layer controls", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["partition-extent", "partition-cell-size", "partition-focus-x", "partition-focus-z", "partition-radius",
        "partition-cell-budget", "partition-layer-gameplay", "partition-layer-visual", "partition-preview", "partition-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
});
test("AX-APP-206/207 compile candidates and release partition ownership", async () => {
    const source = await readFile("src/app/world-partition-ui.ts", "utf8");
    assert.match(source, /compileWorldPartition/u);
    assert.match(source, /queryWorldPartitionCells/u);
    assert.match(source, /destroyWorldPartition/u);
    assert.match(source, /removeEventListener/u);
});
