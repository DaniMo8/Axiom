import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
test("UI exposes labelled native controls and a polite atomic status", async () => {
    const html = await readFile("index.html", "utf8");
    for (const id of ["play-animation", "pause-animation",
        "animation-timeline", "animation-clip", "animation-speed", "asset-import", "start-engine", "stop-engine", "test-context",
        "destroy-engine", "project-name", "new-project", "open-project", "save-project", "project-open-input", "project-status",
        "editor-play", "editor-pause", "editor-stop", "hierarchy-filter", "scene-hierarchy", "inspector-name",
        "inspector-parent", "inspector-mesh", "inspector-skin", "inspector-translation", "inspector-x", "inspector-y",
        "inspector-z", "transform-snap", "transform-undo", "transform-redo", "editor-status"])
        assert.match(html, new RegExp(`id="${id}"`));
    assert.match(html, /id="diagnostics"[^>]*role="status"[^>]*aria-atomic="true"/);
    assert.match(html, /<label[^>]*for="animation-timeline"/);
    assert.match(html, /<label[^>]*for="animation-speed"/);
    assert.match(html, /<label[^>]*for="animation-clip"/);
    assert.match(html, /<label[^>]*for="asset-import"/);
    assert.match(html, /<label[^>]*for="project-name"/);
    assert.match(html, /<section class="project-tools developer-only" aria-label="Project files">/);
    assert.match(html, /<aside class="editor-shell" aria-label="World inspector">/);
    assert.match(html, /id="scene-hierarchy"[^>]*role="tree"[^>]*aria-label="Scene hierarchy"/);
    assert.match(html, /id="editor-status"[^>]*role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);
    assert.match(html, /id="project-status"[^>]*role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);
    assert.match(html, /id="project-open-input"[^>]*type="file"[^>]*accept="\.axiom,application\/json,application\/vnd\.axiom\.project\+json"/);
    assert.match(html, /id="asset-import"[^>]*accept="[^"]*\.glb,[^"]*\.gltf,[^"]*\.png,[^"]*\.wav,[^"]*\.ogg/);
    assert.match(html, /<nav aria-label="Engine diagnostics">/);
});
test("UI stylesheet has 320px-safe panel sizing and visible keyboard focus", async () => {
    const css = await readFile("styles.css", "utf8");
    assert.match(css, /width:min\(370px,calc\(100vw - 32px\)\)/);
    assert.match(css, /@media\(max-width:700px\)/);
    assert.match(css, /width:calc\(100vw - 20px\)/);
    assert.match(css, /:focus-visible/);
    assert.match(css, /max-height:calc\(100vh - 110px\)/);
    assert.match(css, /\.visually-hidden/);
    assert.match(css, /summary:focus-visible/);
    assert.match(css, /\.tree-row:focus-visible/);
    assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
    assert.match(css, /@media\(max-width:799px\)/);
    assert.match(css, /min-height:44px/u);
    assert.equal(/@media\(max-width:699px\)[^{]*\{[^}]*\.editor-shell[^}]*display:none/su.test(css), false);
});
