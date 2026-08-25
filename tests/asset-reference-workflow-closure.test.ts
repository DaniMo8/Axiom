import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("asset reference workflow closure retains open, repair, deletion and cross-scene evidence", async () => {
    const [todo, html, library, sceneMap, authority] = await Promise.all([readFile("TODO.md", "utf8"),
        readFile("index.html", "utf8"), readFile("src/app/asset-library-ui.ts", "utf8"),
        readFile("src/app/multi-scene-ui.ts", "utf8"), readFile("src/app/world-scene-authority-ui.ts", "utf8")]);
    assert.match(todo, /# Phase 1 — minimal functioning engine/u);
    assert.match(todo, /Reimport while preserving Asset ID/u);
    for (const id of ["asset-load", "asset-delete-preview", "asset-delete-commit", "asset-dependency-repair"])
        assert.match(html, new RegExp(`id="${id}"`, "u"));
    for (const operation of ["copyImportedAssetSource", "previewAssetLibraryDeletion", "commitAssetLibraryDeletion",
        "repairAssetLibraryDependency"])
        assert.match(library, new RegExp(operation, "u"));
    assert.match(sceneMap, /analyzeSceneDependencies/u);
    assert.match(sceneMap, /broken reference\(s\)/u);
    assert.match(authority, /repairWorldEntityReferences/u);
});
