import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("AX-AST-143 remains Asset-owned and independent of editor, Play, renderer, DOM, and platform owners", async () => {
    const source = await readFile("src/assets/typed-asset-placement.ts", "utf8"), imports = [...source.matchAll(/from\s+"([^"]+)"/gu)]
        .map(match => match[1]);
    assert.deepEqual(imports, []);
    assert.doesNotMatch(source, /(?:\.\.\/app\/|gameplay|renderer|document|window|navigator|localStorage|sessionStorage)/u);
});
