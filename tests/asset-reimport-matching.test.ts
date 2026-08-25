import assert from "node:assert/strict";
import test from "node:test";
import { matchAssetReimportFiles, type AssetReimportMatchFile, type AssetReimportMatchTarget } from "../src/assets/asset-reimport-matching.ts";
const target = (assetId: string, displayName: string, sourceName: string | null): AssetReimportMatchTarget => Object.freeze({
    assetId, displayName, kind: "model" as const, sourceName
});
const file = (fileId: string, name: string, embeddedAssetId: string | null = null): AssetReimportMatchFile => Object.freeze({
    fileId, name, mime: "model/gltf-binary", byteLength: 64, embeddedAssetId
});
test("AX-AST-117 matches embedded ID, exact source, and unique normalized source deterministically", () => {
    const a = "1".repeat(32), b = "2".repeat(32), c = "3".repeat(32), plan = matchAssetReimportFiles(Object.freeze([
        target(a, "Hero", "Hero.glb"), target(b, "Enemy", "Enemy.glb"), target(c, "Tree", "Tree.GLB")
    ]), Object.freeze([
        file("03", "ignored.glb", a), file("01", "Enemy.glb"), file("02", "tree.glb")
    ]));
    assert.deepEqual(plan.readyAssetIds, [a, b, c]);
    assert.deepEqual(plan.matches.map(value => [value.fileId, value.reasonCode]), [["01", "exact-source-name-match"],
        ["02", "normalized-source-name-match"], ["03", "embedded-id-match"]]);
    assert.ok(Object.isFrozen(plan.matches));
});
test("AX-AST-117 never guesses ambiguous, incompatible, duplicate, or outside-selection files", () => {
    const a = "1".repeat(32), b = "2".repeat(32), plan = matchAssetReimportFiles(Object.freeze([
        target(a, "Hero", "Shared.glb"), target(b, "Other Hero", "Shared.glb")
    ]), Object.freeze([
        file("ambiguous", "Shared.glb"), file("outside", "x.glb", "9".repeat(32)), file("first", "Hero.glb", a),
        file("duplicate", "Hero.glb", a), Object.freeze({ fileId: "wrong-type", name: "Hero.wav", mime: "audio/wav",
            byteLength: 64, embeddedAssetId: a })
    ]));
    const byId = new Map(plan.matches.map(value => [value.fileId, value]));
    assert.equal(byId.get("ambiguous")?.disposition, "unmatched");
    assert.equal(byId.get("outside")?.reasonCode, "embedded-id-outside-selection");
    assert.equal(byId.get("duplicate")?.reasonCode, "duplicate-target");
    assert.equal(byId.get("wrong-type")?.reasonCode, "type-incompatible");
});
test("AX-AST-117 makes display-name-only matches reviewable and rejects hostile accessors", () => {
    const a = "1".repeat(32),
    plan = matchAssetReimportFiles(Object.freeze([target(a, "Hero Character", null)]), Object.freeze([file("candidate", "hero_character.glb")]));
    assert.deepEqual([plan.matches[0]?.disposition, plan.matches[0]?.assetId], ["needs-review", a]);
    const hostile = Object.freeze(Object.defineProperty({}, "assetId", { get: () => a })) as AssetReimportMatchTarget;
    assert.throws(() => matchAssetReimportFiles(Object.freeze([hostile]), Object.freeze([file("x", "x.glb")])), /accessors/u);
});
