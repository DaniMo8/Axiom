import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("World and Asset quick actions are sticky and named disclosure is persistent", async () => {
    const [html, css] = await Promise.all([readFile("index.html", "utf8"), readFile("styles.css", "utf8")]);
    assert.match(css, /\.world-entity-commands\{position:sticky/u);
    assert.match(css, /\.asset-library>\.project-actions\{position:sticky/u);
    for (const key of ["world.imported-node", "assets.model-editors", "assets.physics-editor"])
        assert.ok(html.includes(`data-layout-disclosure="${key}"`));
});
test("versioned authoring catalogue exposes exact generic World and Asset APIs", async () => {
    const catalogue = JSON.parse(await readFile("Documentation/AUTHORING_SURFACE_CATALOGUE.json", "utf8")) as {
        schema: string;
        version: number;
        operations: readonly {
            id: string;
            api: string;
            domain: string;
        }[];
    };
    assert.equal(catalogue.schema, "axiom.authoring-surface-catalogue.v1");
    assert.equal(catalogue.version, 1);
    assert.ok(catalogue.operations.some(item => item.domain === "world"));
    assert.ok(catalogue.operations.some(item => item.domain === "assets"));
    for (const api of ["revealWorldSceneEntity", "requestViewportTransformCommit",
        "copyAssetLibrarySelectionDetails", "repairAssetLibraryDependency", "applyAssetLibraryBulkOperation"])
        assert.ok(catalogue.operations.some(operation => operation.api === api));
});
