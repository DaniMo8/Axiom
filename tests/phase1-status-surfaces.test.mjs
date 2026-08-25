import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
test("Phase 1 exposes keyboard-reachable Problems, Tasks and History surfaces", () => {
    assert.match(html, /href="#workbench-problems">Problems/u);
    assert.match(html, /href="#workbench-tasks">Tasks/u);
    assert.match(html, /href="#workbench-authority-history">History/u);
    assert.match(html, /id="workbench-tasks"[\s\S]*role="status"/u);
    assert.doesNotMatch(html, /Tasks unavailable/u);
});
