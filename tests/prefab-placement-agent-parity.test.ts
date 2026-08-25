import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("visible prefab placement delegates to a callable identity receipt boundary", async () => {
    const source = await readFile("src/app/prefab-placement-ui.ts", "utf8");
    assert.match(source, /export function requestPrefabPlacement/u);
    assert.match(source, /receipt = requestPrefabPlacement\(owner/u);
    assert.match(source, /entityIds: Object\.freeze\(entities\.map/u);
    assert.match(source, /revision: state\.session\.revision/u);
});
