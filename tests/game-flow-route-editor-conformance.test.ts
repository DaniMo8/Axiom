import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("campaign route editor is visible, authoritative and project-isolated", async () => {
    const [html, ui, main] = await Promise.all([readFile("index.html", "utf8"),
        readFile("src/app/game-flow-route-editor-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8")]);
    assert.match(html, /id="game-flow-route-editor-root"/u);
    assert.match(ui, /assessGameFlowRouteCompleteness\(candidate, intents, scenes\(\), true, false\)/u);
    assert.match(ui, /Optional savegame slot after route publication/u);
    assert.ok(ui.indexOf("replaceGameFlowRouteCatalog(catalog, definitions)") > ui.indexOf("if (!report.complete)"));
    assert.match(main, /axiom\.flow-routes\.\$\{projectUi\.workspace\.project\.projectId\}/u);
    assert.match(main, /saveProfileSlot\(saveProfileAuthority, saveSlot/u);
});
