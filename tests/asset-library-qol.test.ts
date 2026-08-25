import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-333/334 Asset library QoL ports and callable contracts are present", async () => {
    const html = await readFile("index.html", "utf8"), source = await readFile("src/app/asset-library-ui.ts", "utf8");
    for (const id of ["asset-library-search", "asset-library-collection", "asset-library-folder-scope",
        "asset-library-type-filter", "asset-library-source-filter", "asset-library-sort",
        "asset-library-view", "asset-library-tags", "asset-library-tags-apply",
        "asset-smart-collection", "asset-smart-collection-name", "asset-smart-collection-save",
        "asset-smart-collection-update", "asset-smart-collection-rename", "asset-smart-collection-duplicate",
        "asset-smart-collection-delete", "asset-smart-collection-reset", "asset-smart-collection-status",
        "asset-library-selection-all-matching", "asset-library-selection-visible",
        "asset-library-bulk-review", "asset-library-bulk-review-title", "asset-library-bulk-review-summary",
        "asset-library-bulk-review-apply", "asset-library-bulk-review-cancel",
        "asset-library-selection-bar", "asset-library-selection-count", "asset-library-selection-copy",
        "asset-library-selection-tag",
        "asset-library-dependencies", "asset-import-progress", "asset-import-cancel", "asset-library-name",
        "asset-library-import-status", "asset-library-recipe", "asset-library-provenance", "asset-library-usages",
        "asset-library-problems", "asset-library-metadata-summary",
        "asset-image-preview", "asset-audio-preview", "asset-supplemental-origin", "asset-supplemental-creator",
        "asset-supplemental-source-uri", "asset-supplemental-license", "asset-supplemental-attribution",
        "asset-supplemental-primitive", "asset-supplemental-size", "asset-supplemental-collider-mode",
        "asset-supplemental-collider-kind", "asset-supplemental-collider-parameters", "asset-supplemental-save",
        "asset-supplemental-status",
        "asset-library-type", "asset-library-validation", "asset-library-id", "asset-library-source", "asset-library-copy-id",
        "asset-library-browser"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    assert.match(source, /export function setAssetLibraryTags/u);
    assert.match(source, /export function copyAssetLibrarySelectionDetails/u);
    assert.match(source, /record\.dependencyIds\.join/u);
    assert.match(source, /state\.progress\.value = 3/u);
    assert.match(source, /export function cancelAssetLibraryImport/u);
    assert.match(source, /export function copyAssetLibrarySourceName/u);
    assert.match(source, /export async function importAssetLibraryFiles/u);
    assert.match(source, /files\.length > 64/u);
    assert.match(source, /Copied Asset ID/u);
    assert.match(source, /Scene usages are checked during delete review/u);
    assert.match(source, /add origin and license details before redistribution/u);
    assert.match(source, /URL\.createObjectURL/u);
    assert.match(source, /URL\.revokeObjectURL/u);
    for (const detail of ["Overview", "Source", "Materials", "Geometry", "Rig", "Animation", "Physics", "Audio", "VFX",
        "Dependencies", "History"])
        assert.match(html, new RegExp(`>${detail}<`, "u"));
    assert.match(source, /export function requestAssetLibrarySmartCollection/u);
    assert.match(source, /export function copyAssetLibrarySmartCollections/u);
    assert.match(source, /export function createAssetLibraryQuerySelectionSnapshot/u);
    assert.match(source, /export function previewAssetLibrarySelectionOperation/u);
});
