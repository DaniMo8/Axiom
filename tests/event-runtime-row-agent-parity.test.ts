import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("selected Event runtime rows expose the visible candidate boundary to agents", async () => {
    const source = await readFile("src/app/event-runtime-row-ui.ts", "utf8");
    assert.match(source, /export function applyEventRuntimeRowDraft/u);
    assert.match(source, /compileEventNodeRuntimeAuthority\(Object\.freeze\(\[record\]\)\)/u);
    assert.match(source, /candidate\.nodeId !== state\.selected/u);
    assert.match(source, /const receipt = applyEventRuntimeRowDraft\(facade, record\)/u);
    assert.match(source, /conditionCount: candidate\.conditions\.length/u);
});
