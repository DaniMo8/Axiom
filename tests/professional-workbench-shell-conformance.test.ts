import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("professional workbench shell remains complete and production-owned", async () => {
    const [html, css, main, router] = await Promise.all([readFile("index.html", "utf8"), readFile("styles.css", "utf8"),
        readFile("src/app/main.ts", "utf8"), readFile("src/app/workbench-router.ts", "utf8")]);
    for (const surface of ["workbench-command-search", "domain-rail", "domain-browser", "world-document-tabs",
        "world-component-inspector", "diagnostics-network-status", "workbench-authority-status"])
        assert.match(html, new RegExp(surface, "u"));
    assert.match(css, /@media\(max-width:799px\)/u);
    assert.match(css, /:focus-visible/u);
    assert.match(router, /axiom\.workbench\.layout\.v1/u);
    for (const owner of ["initializeWorkbenchRouter", "initializeWorkbenchQolUi", "initializeWorkbenchProblemsUi", "initializeWorldWorkspace"])
        assert.match(main, new RegExp(owner, "u"));
});
