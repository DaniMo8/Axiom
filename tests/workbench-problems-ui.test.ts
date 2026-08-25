import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-APP-281 exposes semantic Problems ports and explicit actions", async () => {
    const html = await readFile("index.html", "utf8");
    const source = await readFile("src/app/workbench-problems-ui.ts", "utf8");
    for (const id of ["workbench-problems", "workbench-problems-summary", "workbench-problems-filter",
        "workbench-problems-list"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.match(html, /id="workbench-problems-list" role="list"/u);
    assert.match(source, /\[\["Focus", problem\.focusActionId\], \["Fix", problem\.fixActionId\]\]/u);
    assert.match(source, /export async function invokeWorkbenchProblemAction/u);
    assert.match(source, /Promise<WorkbenchProblemActionReceipt>/u);
    assert.equal(source.includes("innerHTML"), false);
});
