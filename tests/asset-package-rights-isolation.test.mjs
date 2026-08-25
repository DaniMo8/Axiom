import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
test("AX-AST-135/136 import closure is Asset-only and editor/runtime-owner independent", async () => {
    const source = await readFile(resolve(import.meta.dirname, "../src/assets/asset-package-rights-evidence.ts"), "utf8");
    const imports = [...source.matchAll(/from\s+"([^"]+)"/gu)].map(match => match[1]).sort();
    assert.deepEqual(imports, ["./asset-export-package.ts", "./asset-provenance-manifest.ts", "./asset-source-store.ts"]);
    assert.doesNotMatch(source, /(?:\.\.\/app|document|window|localStorage|ProjectWorkspace|PlaySession)/u);
});
