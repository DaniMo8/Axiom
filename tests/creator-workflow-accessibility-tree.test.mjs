import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
test("all four creator workflows expose named tabs, focus state, landmarks and live status", () => {
    const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*data-workbench-domain="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gu)];
    assert.deepEqual(tabs.map(match => match[1]), ["game", "scene", "assets", "data"]);
    for (const match of tabs) {
        const name = match[2].match(/<span>([^<]+)<\/span>/u)?.[1];
        assert.match(name ?? "", /^(?:Game|Scene|Asset|Data)$/u);
        assert.match(match[0], /aria-selected="(?:true|false)"/u);
    }
    assert.match(html, /<nav[^>]*aria-label="Creation workspaces"[^>]*role="tablist"/u);
    for (const status of ["game-document-status", "world-authoring-status", "asset-place-active-scene-status", "data-authoring-status"])
        assert.match(html, new RegExp(`<output[^>]*id="${status}"[^>]*role="status"[^>]*aria-live="polite"`, "u"));
});

test("primary workflow controls have programmatic names and status relationships", () => {
    for (const id of ["game-document-id", "world-entity-name", "asset-library", "data-stat-name"])
        assert.match(html, new RegExp(`(?:<label[^>]*for="${id}"|id="${id}"[^>]*aria-label=)`, "u"));
    assert.match(html, /id="workbench-project-build"[^>]*aria-describedby="workbench-project-build-help"/u);
    assert.match(html, /id="data-runtime-watch-root"[^>]*aria-label="Read-only Runtime Watch"/u);
    assert.match(html, /id="asset-library-browser"[^>]*role="listbox"[^>]*aria-label="Asset browser"[^>]*tabindex="0"/u);
});
