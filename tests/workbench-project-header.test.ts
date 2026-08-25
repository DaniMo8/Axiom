import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("production header exposes live project identity and essential actions without adding a workspace", async () => {
    const [html, main, css] = await Promise.all([
        readFile("index.html", "utf8"), readFile("src/app/main.ts", "utf8"), readFile("styles.css", "utf8"),
    ]);
    assert.match(html, /id="workbench-project-name"[\s\S]*?id="workbench-project-save-state"/u);
    assert.match(html, /aria-label="Current resource"[\s\S]*?id="workbench-resource-id"[\s\S]*?id="workbench-resource-copy-id"/u);
    assert.match(html, new RegExp("aria-label=\"Project status panels\"[\\s\\S]*?href=\"#workbench-problems\""
        + "[\\s\\S]*?href=\"#workbench-tasks\"[\\s\\S]*?href=\"#workbench-authority-history\"", "u"));
    assert.match(html, /<details class="developer-tools developer-only"><summary>Advanced diagnostics<\/summary>/u);
    assert.match(html, /id="workbench-developer-toggle"[^>]*aria-pressed="false"/u);
    for (const action of ["save", "save-as", "play", "stop", "build"])
        assert.match(html, new RegExp(`id="workbench-project-${action}"`, "u"));
    assert.match(html, /id="workbench-project-build"[^>]*disabled[^>]*aria-describedby=/u);
    assert.equal((html.match(/data-workbench-domain=/gu) ?? []).length, 4);
    assert.match(main, /workbenchProjectName\.textContent = projectUi\.workspace\.projectName/u);
    assert.match(main, /workbenchProjectSaveState\.textContent = projectDirty \? "Unsaved changes" : "Saved"/u);
    assert.match(main, /refreshWorkbenchResourceHeader\(\)/u);
    assert.match(main, /navigator\.clipboard\.writeText\(id\)/u);
    for (const target of ["save-project", "save-project-as", "editor-play", "editor-stop"])
        assert.match(main, new RegExp(`forwardWorkbenchProjectAction\\("${target}"\\)`, "u"));
    assert.match(css, /@media\(max-width:699px\)[\s\S]*?\.workbench-project-actions button/u);
});
