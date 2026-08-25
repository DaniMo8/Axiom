import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-APP-260/261 capture controls are visibly mounted and lifecycle-owned", async () => {
    const [html, main] = await Promise.all([readFile("index.html", "utf8"), readFile("src/app/main.ts", "utf8")]);
    for (const id of ["viewport-capture-volume", "viewport-capture-path", "viewport-capture-finish",
        "viewport-capture-cancel", "viewport-capture-status"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.match(main, /initializeViewportSpatialAuthoringUi/u);
    assert.match(main, /destroyViewportSpatialAuthoringUi/u);
});
