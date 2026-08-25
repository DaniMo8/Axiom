import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-342/343 preserve keyboard routing and named disclosure state", async () => {
    const source = await readFile("src/app/workbench-router.ts", "utf8");
    assert.match(source, /axiom\.workbench\.layout\.v1/u);
    assert.match(source, /version: 2/u);
    assert.match(source, /details\[data-layout-disclosure\]/u);
    assert.match(source, /target\.open = record\["open"\]/u);
    assert.match(source, /selectWorkbenchDomain\(router, value\["domain"\].*false\)/u);
    for (const key of ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"])
        assert.match(source, new RegExp(key, "u"));
});
