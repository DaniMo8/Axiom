import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { commitDataTableRow, copyDataTableColumns, createDataTable, createDataTableFromBytes,
destroyDataTable, exportDataTable, readDataTableWindow } from "../src/game-data/data-table.ts";

const columns = Object.freeze([
    Object.freeze({ id: "item.name", label: "Name", type: "string" as const, required: true }),
    Object.freeze({ id: "item.cost", label: "Cost", type: "number" as const, required: true }),
    Object.freeze({ id: "item.enabled", label: "Enabled", type: "boolean" as const, required: true }),
    Object.freeze({ id: "item.rarity", label: "Rarity", type: "enum" as const, required: true,
        enumValues: Object.freeze(["common", "rare"]) }),
    Object.freeze({ id: "item.asset", label: "Asset", type: "reference" as const, required: true, referenceKind: "asset" }),
]);

test("friendly field kinds and stable schema/table/record IDs survive portable round-trip", () => {
    const table = createDataTable(columns, 20, Object.freeze({ schemaId: "items.v1", tableId: "items.main" }));
    commitDataTableRow(table, 0, Object.freeze({ id: "sword.iron", values: Object.freeze({
        "item.name": "Iron Sword", "item.cost": 12, "item.enabled": true, "item.rarity": "common", "item.asset": "a".repeat(32),
    }) }));
    const reopened = createDataTableFromBytes(exportDataTable(table));
    assert.equal(reopened.schemaId, "items.v1"); assert.equal(reopened.tableId, "items.main");
    assert.equal(readDataTableWindow(reopened, 0, 1)[0]!.id, "sword.iron");
    assert.deepEqual(copyDataTableColumns(reopened).map(value => value.type), ["string", "number", "boolean", "enum", "reference"]);
    assert.throws(() => commitDataTableRow(reopened, reopened.generation, Object.freeze({ id: "bad.enum", values: Object.freeze({
        "item.name": "Bad", "item.cost": 1, "item.enabled": true, "item.rarity": "mythic", "item.asset": "a".repeat(32),
    }) })), /enum/u);
    assert.throws(() => commitDataTableRow(reopened, reopened.generation, Object.freeze({ id: "bad.ref", values: Object.freeze({
        "item.name": "Bad", "item.cost": 1, "item.enabled": true, "item.rarity": "rare", "item.asset": "display-name",
    }) })), /reference/u);
    destroyDataTable(table); destroyDataTable(reopened);
});

test("Data editor exposes table list, filter, sort, friendly form, validation, and portable controls", async () => {
    const source = await readFile("src/app/data-table-editor-ui.ts", "utf8");
    for (const evidence of ["Data table list", "Filter Data records", "Stable record ID", "Save record", "Validation:",
        "column.type === \"enum\"", "column.type === \"boolean\"", "column.type === \"reference\"", "Export JSON", "Import JSON"])
        assert.match(source, new RegExp(evidence, "u"));
    assert.match(source, /Schema ID \$\{table\.schemaId\} · Table ID \$\{table\.tableId\}/u);
});
