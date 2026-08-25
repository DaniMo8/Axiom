import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
test("AX-ADB-068–069 remain Asset-owned with only a type dependency on gltf-types", async () => {
    const path = fileURLToPath(new URL("../src/assets/rig-validation.ts", import.meta.url));
    const source = await readFile(path, "utf8");
    const staticImports = [...source.matchAll(/^import\s+[^;]+;$/gmu)].map(match => match[0]);
    assert.deepEqual(staticImports, [
        'import type { DecodedGltfScene, SkinAttributes } from "./gltf-types.ts";',
    ]);
    assert.doesNotMatch(source, /\b(?:import\s*\(|require\s*\()/u);
    assert.doesNotMatch(source, /from\s+["']\.\.\/(?:app|editor|renderer|project|play|platform)\//iu);
    assert.doesNotMatch(source,
    /\b(?:document|window|HTMLElement|WebGLRenderingContext|WebGL2RenderingContext|requestAnimationFrame|localStorage|sessionStorage)\b/u);
});
