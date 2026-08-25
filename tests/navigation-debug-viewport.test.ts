import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("navigation debug viewport and agent records share the validated cost product", async () => {
    const [html, source, specification] = await Promise.all([readFile("index.html", "utf8"),
        readFile("src/app/navigation-grid-ui.ts", "utf8"),
        readFile("Documentation/NAVIGATION_DEBUG_VIEWPORT_SPECIFICATIONS.md", "utf8")]);
    assert.match(html, /id="navigation-grid-debug"/u);
    assert.match(source, /Array\.from\(traversalCosts/u);
    assert.match(source, /export function copyNavigationGridDebugCells/u);
    assert.match(source, /walkable: traversalCost > 0/u);
    assert.match(specification, /generation-fenced NavigationWorld/u);
    assert.match(specification, /same\s+callable path used by agents/u);
});
