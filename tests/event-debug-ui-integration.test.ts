import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("AX-APP-255/256 are visibly mounted and lifecycle-owned", async () => {
    const path = (relative: string) => decodeURIComponent(new URL(relative, import.meta.url).pathname).replace(/^\/([A-Za-z]:\/)/u, "$1");
    const [html, main] = await Promise.all([
        readFile(path("../index.html"), "utf8"),
        readFile(path("../src/app/main.ts"), "utf8")
    ]);
    for (const id of ["event-subgraph-template", "event-subgraph-namespace", "event-subgraph-parameter", "event-subgraph-parameter-type",
        "event-subgraph-schema",
        "event-subgraph-value", "event-subgraph-instantiate", "event-debug-breakpoint", "event-debug-seek",
        "event-debug-step", "event-debug-status"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.match(main, /initializeEventDebugUi\(document\)/u);
    assert.match(main, /destroyEventDebugUi\(eventDebugUi\)/u);
});
