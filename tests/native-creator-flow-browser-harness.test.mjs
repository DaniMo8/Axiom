import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("browser harness exposes the complete no-source native creator loop", async () => {
    const [html, main, browser, harness, packageText] = await Promise.all([readFile("index.html", "utf8"),
        readFile("src/app/main.ts", "utf8"), readFile("tools/verify-browser.mjs", "utf8"),
        readFile("tools/verify-native-creator-flow.mjs", "utf8"), readFile("package.json", "utf8")]);
    for (const id of ["new-project", "open-project", "game-document-save", "data-table-editor-root", "scene-map-actions",
        "asset-place-active-scene", "editor-play", "editor-stop", "save-project", "workbench-project-build",
        "workbench-project-build-status"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    assert.match(main, /composeNativePlayReadinessProblems[\s\S]*stopImmediatePropagation/u);
    assert.match(main, /games\/summit-rush\/build\/summit-rush\.html/u);
    assert.match(main, /AXRUNTIMEBUNDLE1[\s\S]*__AX_SUMMIT_GRAPHICS_READY__/u);
    assert.match(browser, /collectProjectEvidence/u);
    assert.match(browser, /Page\.reload/u);
    for (const proof of ["game-document-authoring-workspace", "data-table-friendly-authoring", "multi-scene-authority",
        "asset-reference-workflow-closure", "native-play-readiness", "controller-play-lifecycle", "project-ui-change",
        "project-ui-save-location", "summit-reference-release", "verify-browser"])
        assert.match(harness, new RegExp(proof, "u"));
    assert.match(packageText, /"browser:creator-flow": "node tools\/verify-native-creator-flow\.mjs"/u);
});
