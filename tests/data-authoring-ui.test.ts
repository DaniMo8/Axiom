import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-161 Data authoring ports are unique, typed and accessible", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["data-schema-list", "data-owner", "data-stat-kind", "data-stat-scope", "data-stat-add", "data-stat-value",
        "data-stat-apply", "data-stat-to-event", "data-authoring-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    assert.match(html, /id="data-schema-list"[^>]*role="listbox"/u);
});
test("AX-APP-161-166 use real transactions and publish current persistence/addressing support", async () => {
    const source = await readFile("src/app/data-authoring-ui.ts", "utf8");
    assert.match(source, /createGameDataSchema/u);
    assert.match(source, /createGameDataStore/u);
    assert.match(source, /beginGameDataTransaction/u);
    assert.match(source, /commitGameDataTransaction/u);
    assert.match(source, /candidate/u);
    assert.match(source, /Included in project save profiles/iu);
    assert.match(source, /stable owner and definition IDs are available to Events and bindings/iu);
    assert.equal(/persistence is pending/iu.test(source), false);
    assert.equal(/\b(?:fps|rts|rpg|bowling)\b|demo-fixture/iu.test(source), false);
});
