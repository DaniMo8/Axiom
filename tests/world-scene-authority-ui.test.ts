import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("AX-APP-155 dedicated authority ports coexist with legacy renderer editor ports", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["world-entity-filter", "world-entity-hierarchy", "world-entity-status", "world-component-inspector"])
        assert.equal((html.match(new RegExp(`id="${id}"`, "gu")) ?? []).length, 1);
    assert.match(html, /id="world-entity-hierarchy"[^>]*role="tree"[^>]*aria-label="World entity hierarchy"/u);
    assert.equal((html.match(/id="scene-hierarchy"/gu) ?? []).length, 1);
    assert.equal((html.match(/id="inspector-name"/gu) ?? []).length, 1);
});
test("AX-APP-155-157 implementation is bounded, text-safe, and does not import renderer owners", async () => {
    const source = await readFile("src/app/world-scene-authority-ui.ts", "utf8");
    assert.match(source, /count:\s*128/u);
    assert.match(source, /\.textContent\s*=/u);
    assert.equal(/innerHTML|scene-engine|editor-shell|engine-canvas/u.test(source), false);
    assert.match(source, /removeEventListener/u);
});
test("AX-APP-155 exposes keyboard-operable entity commands with dependency-previewed deletion", async () => {
    const html = await readFile("index.html", "utf8"), source = await readFile("src/app/world-scene-authority-ui.ts", "utf8");
    for (const command of ["create-root", "create-child", "rename", "duplicate", "group", "reparent-root", "undo", "redo", "delete"])
        assert.match(html, new RegExp(`data-world-entity-command="${command}"`, "u"));
    assert.match(source, /previewDeleteWorldEntity/u);
    assert.match(source, /externalReferences\.length/u);
    assert.match(source, /pendingDelete/u);
    assert.match(source, /crypto\.randomUUID/u);
});
test("AX-APP-155 schema numeric fields support multi-selection and bounded snapping", async () => {
    const html = await readFile("index.html", "utf8"), source = await readFile("src/app/world-scene-authority-ui.ts", "utf8");
    assert.match(html, /id="world-transform-snap"[^>]*type="number"[^>]*min="0"[^>]*max="100000"/u);
    assert.match(source, /commitWorldSelectionComponentFields/u);
    assert.match(source, /dataset\["componentKind"\]/u);
    assert.match(source, /event\.(ctrlKey|metaKey)/u);
    assert.match(source, /Math\.round/u);
});
test("AX-APP-183 renders schema-declared reference repair and reveal controls", async () => {
    const source = await readFile("src/app/world-scene-authority-ui.ts", "utf8");
    assert.match(source, /field\.type === "entity"/u);
    assert.match(source, /data-reference-action/u);
    assert.match(source, /Broken reference/u);
    assert.match(source, /export function revealWorldSceneEntity/u);
});
