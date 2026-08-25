import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Phase 4 isolates Home, Creator workspaces, Play and opt-in Developer Tools", async () => {
    const [html, css, main] = await Promise.all([
        readFile("index.html", "utf8"), readFile("styles.css", "utf8"), readFile("src/app/main.ts", "utf8"),
    ]);
    assert.match(html, /id="creator-workbench"[^>]*inert[^>]*aria-hidden="true"/u);
    assert.match(html, /id="project-create-dialog"/u);
    for (const id of ["project-overview-game", "project-overview-scene", "project-overview-assets", "project-overview-data"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.equal((html.match(/data-workbench-domain=/gu) ?? []).length, 4);
    assert.match(css, /\.developer-only\{display:none!important\}/u);
    assert.match(css, /html\[data-developer-tools="true"\] \.developer-only\{display:block!important\}/u);
    assert.match(css, /\.creator-workbench\[data-playing="true"\]/u);
    assert.match(main, /setFrontendHubReady\(frontendHub\)/u);
    assert.match(main, /\.axiomAgent = Object\.freeze/u);
});

test("Phase 4 keeps raw Game sources behind Developer Tools and exposes structured editors", async () => {
    const [html, source] = await Promise.all([
        readFile("index.html", "utf8"), readFile("src/app/creator-structured-game-ui.ts", "utf8"),
    ]);
    assert.match(html, /<details class="developer-only"><summary>Advanced JSON fallback/u);
    assert.match(html, /event-authoring-panel developer-only/u);
    assert.match(source, /add\.textContent = `Add /u);
    assert.match(source, /Remove/u);
});
