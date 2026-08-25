import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-185 command and authority-status ports are unique and accessible", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["workbench-command-search", "workbench-command-results", "workbench-authority-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    assert.match(html, /id="workbench-command-results"[^>]*role="listbox"/u);
    assert.match(html, /id="workbench-authority-status"[^>]*role="status"/u);
});
test("AX-APP-185-187 remain bounded and release timer, keyboard and DOM ownership", async () => {
    const source = await readFile("src/app/workbench-qol-ui.ts", "utf8");
    assert.match(source, /queryWorkbenchActionCatalog\(state\.commands, query, 8\)/u);
    assert.match(source, /undoCount/u);
    assert.match(source, /lastCheckpoint/u);
    assert.match(source, /clearInterval/u);
    assert.match(source, /removeEventListener/u);
    assert.match(source, /replaceWorkbenchAuthorityStatuses/u);
    assert.match(source, /copyWorkbenchAuthorityStatus/u);
    assert.match(source, /authorities\.filter\(value => value\.dirty\)/u);
    assert.equal(/innerHTML/u.test(source), false);
});
test("AX-APP-509 projects governed capability receipts and request fallback through the command palette", async () => {
    const source = await readFile("src/app/workbench-qol-ui.ts",
    "utf8"), main = await readFile("src/app/main.ts", "utf8"), server = await readFile("tools/dev-server.mjs", "utf8");
    assert.match(source, /receipt\.format !== "AXCAPSEARCH1"/u);
    assert.match(source, /data-capability-id|capabilityId/u);
    assert.match(source, /Request new Axiom capability/u);
    assert.match(main, /__axiom\/capabilities\/search/u);
    assert.match(server, /searchValidatedCapabilities/u);
    assert.equal(/innerHTML/u.test(source), false);
});
