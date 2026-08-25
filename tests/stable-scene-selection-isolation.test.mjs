import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("AX-SEL-001 remains Scene-selection-owned with no editor, Play, renderer, DOM, platform, or package dependency", async () => {
    const source = await readFile("src/interaction/stable-scene-selection.ts", "utf8");
    assert.doesNotMatch(source, /(?:^|\n)import\s|(?:\.\.\/app\/|gameplay|renderer|document|window|navigator|localStorage|sessionStorage|package)/u);
});
