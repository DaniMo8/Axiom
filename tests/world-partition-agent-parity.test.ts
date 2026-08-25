import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("World Partition Preview and Paint share a callable streaming receipt", async () => {
    const source = await readFile("src/app/world-partition-ui.ts", "utf8");
    assert.match(source, /export function applyWorldPartitionPreview/u);
    assert.match(source, /receipt = applyWorldPartitionPreview\(facade/u);
    assert.match(source, /streamingCellIds: Object\.freeze/u);
    assert.match(source, /if \(old !== null\) destroyWorldPartition\(old\)/u);
});
