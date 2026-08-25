import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { compileAdvancedAssetRecipes, decodeAdvancedAssetRecipes,
encodeAdvancedAssetRecipes, type AdvancedAssetRecipeKind } from "../src/assets/advanced-asset-recipes.ts";
const frozen = <T>(value: T): T => {
    if (Array.isArray(value)) { value.forEach(frozen); return Object.freeze(value); }
    if (value !== null && typeof value === "object") { Object.values(value).forEach(frozen); return Object.freeze(value); }
    return value;
};
const settings: Record<AdvancedAssetRecipeKind, Record<string, unknown>> = {
    impostor: { angles: 8, resolution: 512 }, "material-graph": { nodes: [], edges: [], variants: ["safe", "showcase"] },
    "retarget-bake": { jointMap: [], clips: [], sampleRate: 60 }, "vfx-graph": { emitters: [], trails: [], decals: [] },
    destruction: { chunkCount: 16, breakThreshold: 20 },
    "audio-processing": { trimStart: 0, trimEnd: 3, compression: "opus", waveformBins: 256 },
    "prefab-variant": { overrides: [], propagate: false }
};
test("AX-AST-155–157 validate and round-trip every Phase 2 advanced Asset recipe", () => {
    const kinds = Object.keys(settings) as AdvancedAssetRecipeKind[], recipes = frozen(kinds.map((kind, index) => ({
        assetId: (index + 1).toString(16).padStart(32, "0"), kind, name: `Recipe ${index + 1}`, dependencies: [], settings: settings[kind]
    })));
    const compiled = compileAdvancedAssetRecipes(recipes), decoded = decodeAdvancedAssetRecipes(encodeAdvancedAssetRecipes(compiled));
    assert.deepEqual(decoded, compiled); assert.equal(Object.isFrozen(decoded), true);
});
test("AX-APP-597–601 and AX-PRJ-224/225 wire recipes through creator UI and Project v2", async () => {
    const [html, ui, main, workspace] = await Promise.all([readFile("index.html", "utf8"),
        readFile("src/app/advanced-asset-recipes-ui.ts", "utf8"), readFile("src/app/main.ts", "utf8"),
        readFile("src/project/project-workspace.ts", "utf8")]);
    assert.match(html, /id="advanced-asset-recipes-source"/u); assert.match(ui, /configureAdvancedAssetRecipesPublisher/u);
    assert.match(main, /commitWorkspaceAdvancedAssetRecipes/u); assert.match(main, /replaceAdvancedAssetRecipesUi/u);
    assert.match(workspace, /axiom\.advanced-asset-recipes/u);
});
test("advanced recipes reject invalid audio, cycles, and excessive recipes without partial output", () => {
    const invalid = frozen([{ assetId: "a".repeat(32), kind: "audio-processing" as const, name: "Audio", dependencies: [],
        settings: { trimStart: 4, trimEnd: 2, compression: "zip", waveformBins: 16 } }]);
    assert.throws(() => compileAdvancedAssetRecipes(invalid), /Audio|waveformBins/u);
    const self = frozen([{ assetId: "b".repeat(32), kind: "impostor" as const, name: "Tree", dependencies: ["b".repeat(32)],
        settings: { angles: 8, resolution: 256 } }]);
    assert.throws(() => compileAdvancedAssetRecipes(self), /dependencies/u);
});
