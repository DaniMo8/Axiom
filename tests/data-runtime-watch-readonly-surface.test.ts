import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Runtime Watch is visibly separate and exposes no mutation actions", async () => {
    const [html, source] = await Promise.all([
        readFile("index.html", "utf8"),
        readFile("src/app/data-runtime-watch-ui.ts", "utf8"),
    ]);
    assert.match(html, /class="data-runtime-inspection-panel"[\s\S]*?<summary>Runtime Watch<\/summary>/u);
    assert.match(html, /Inspection only\.[\s\S]*?without changing authored Data or runtime state/u);
    assert.match(html, /aria-label="Read-only Runtime Watch"/u);
    assert.equal(/applyRuntimeWatchOverride|setRuntimeWatchBreakpoint/u.test(source), false);
    assert.match(source, /Capture filtered records/u);
    assert.match(source, /Export capture/u);
    assert.equal(/temporary override|Break on change/u.test(source), false);
});
