import assert from "node:assert/strict";
import test from "node:test";
import { commitDataTableRow, commitDataTableRows, createDataTable, destroyDataTable,
diffDataTableBytes, exportDataTable, importDataTable, readDataTableWindow, removeDataTableRow } from "../src/game-data/data-table.ts";
const columns = Object.freeze([Object.freeze({ id: "item.name", type: "string" as const, required: true }),
    Object.freeze({ id: "item.value", type: "number" as const, required: true })]);
test("AX-TBL-001–007 validate, window and roundtrip stable rows", () => {
    const table = createDataTable(columns, 10);
    commitDataTableRow(table, 0, Object.freeze({ id: "row.b", values: Object.freeze({ "item.name": "Bow", "item.value": 2 }) }));
    commitDataTableRow(table, 1, Object.freeze({ id: "row.a", values: Object.freeze({ "item.name": "Axe", "item.value": 1 }) }));
    assert.deepEqual(readDataTableWindow(table, 0, 1)[0]!.id, "row.a");
    const bytes = exportDataTable(table);
    removeDataTableRow(table, 2, "row.a");
    importDataTable(table, 3, bytes);
    assert.equal(table.rowCount, 2);
    assert.throws(() => commitDataTableRow(table, 3, Object.freeze({ id: "row.c", values: Object.freeze({ "item.name": "Bad" }) })));
    destroyDataTable(table);
    assert.equal(table.closed, true);
});
test("AX-TBL-009/010 batch failure is atomic and portable diffs are stable", () => {
    const table = createDataTable(columns, 10);
    assert.equal(commitDataTableRows(table, 0, Object.freeze([Object.freeze({ id: "row.a", values: Object.freeze({ "item.name": "A", "item.value": 1 }) }),
        Object.freeze({ id: "row.b", values: Object.freeze({ "item.name": "B", "item.value": 2 }) })])), 2);
    const before = exportDataTable(table);
    assert.throws(() => commitDataTableRows(table, 1, Object.freeze([
        Object.freeze({ id: "row.c", values: Object.freeze({ "item.name": "Missing" }) })
    ])));
    assert.equal(table.rowCount, 2);
    commitDataTableRow(table, 1, Object.freeze({ id: "row.c", values: Object.freeze({ "item.name": "C", "item.value": 3 }) }));
    assert.deepEqual(diffDataTableBytes(table, before), { addedIds: [], removedIds: ["row.c"], changedIds: [] });
});
test("100,000 localized rows retain bounded cached virtualization", () => {
    const localized = Object.freeze([
        Object.freeze({ id: "text.key", type: "string" as const, required: true, localized: true })
    ]), table = createDataTable(localized, 100000);
    for (let batch = 0; batch < 10; batch += 1) {
        const rows = Object.freeze(Array.from({ length: 10000 }, (_, index) => {
            const row = batch * 10000 + index;
            return Object.freeze({ id: `row.${String(row).padStart(5, "0")}`,
                values: Object.freeze({ "text.key": `message.${row}` }) });
        }));
        commitDataTableRows(table, table.generation, rows);
    }
    const started = performance.now();
    assert.equal(readDataTableWindow(table, 99900, 100).length, 100);
    const firstMs = performance.now() - started, cached = performance.now();
    assert.equal(readDataTableWindow(table, 50000, 100).length, 100);
    assert.ok(firstMs < 2000);
    assert.ok(performance.now() - cached < 50);
});
