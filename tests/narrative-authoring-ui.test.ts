import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-167 narrative ports and reference pickers are unique", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["narrative-node-list", "narrative-node-add", "narrative-node-kind", "narrative-node-text", "narrative-event-ref",
        "narrative-data-ref", "narrative-node-apply", "narrative-authoring-status"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
});
test("AX-APP-167-170 compile candidates and use live Event/Data snapshots", async () => {
    const source = await readFile("src/app/narrative-authoring-ui.ts", "utf8");
    assert.match(source, /compileNarrativeGraph/u);
    assert.match(source, /readEventAuthoringNodes/u);
    assert.match(source, /readDataAuthoringSnapshot/u);
    assert.match(source, /removeEventListener/u);
    assert.equal(/\b(?:fps|rts|rpg|bowling)\b/iu.test(source), false);
});
