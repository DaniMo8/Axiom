import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
test("AX-AST-119–126 remain Asset-owned and independent of editor, Play, renderer, DOM, and platform owners", async () => {
    const path = fileURLToPath(new URL("../src/assets/asset-validation-evidence.ts", import.meta.url)), source = await readFile(path, "utf8");
    assert.doesNotMatch(source, /from\s+["']\.\.\/(?:app|play|renderer|platform|project)\//u);
    assert.doesNotMatch(source, /\b(?:document|window|HTMLElement|WebGL|requestAnimationFrame|localStorage)\b/u);
    assert.match(source, /new WeakMap<AssetValidationEvidenceAuthority, State>/u);
});
