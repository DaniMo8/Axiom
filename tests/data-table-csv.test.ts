import assert from "node:assert/strict";
import test from "node:test";
import { commitDataTableRow, createDataTable, exportDataTableCsv } from "../src/game-data/data-table.ts";
import { readFile } from "node:fs/promises";

test("AX-TBL-012 exports deterministic formula-safe CSV alongside portable JSON", () => {
    const table = createDataTable(Object.freeze([
        Object.freeze({ id: "name", type: "string" as const, required: true }),
        Object.freeze({ id: "score", type: "number" as const, required: true }),
    ]), 8);
    commitDataTableRow(table, 0, Object.freeze({ id: "second", values: Object.freeze({ name: "+SUM(A1:A2)", score: 2 }) }));
    commitDataTableRow(table, 1, Object.freeze({ id: "first", values: Object.freeze({ name: "A, B", score: 1 }) }));
    assert.equal(new TextDecoder().decode(exportDataTableCsv(table)),
        '$id,name,score\r\nfirst,"A, B",1\r\nsecond,\'+SUM(A1:A2),2\r\n');
});
test("Data table UI exposes typed pickers, Copy Data ID, and approved Find Usages", async () => {
    const [ui, main] = await Promise.all([readFile("src/app/data-table-editor-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8")]);
    assert.match(ui, /copyId\.textContent = "Copy Data ID"; findUsages\.textContent = "Find Usages"/u);
    assert.match(ui, /compileReferenceFinder\(Object\.freeze\(edges\)/u);
    assert.match(ui, /picker unavailable/u);
    assert.match(main, /kind === "asset" \? projectUi\.workspace\.project\.assets[\s\S]*?kind === "scene"[\s\S]*?kind === "data"/u);
});
