import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("AX-WLD-068 remains Scene-authoring-owned without editor, Play, renderer, DOM, audio-runtime, particle-runtime, or platform owners", async () => {
    const source = await readFile("src/world/world-media-emitter-placement.ts", "utf8"), imports = [...source.matchAll(/from\s+"([^"]+)"/gu)]
        .map(match => match[1]);
    assert.ok(imports.every(value => value.startsWith("./")));
    assert.doesNotMatch(source, /(?:\.\.\/app\/|gameplay|renderer|audio-runtime|particle-runtime|document|window|navigator|localStorage|sessionStorage)/u);
});
