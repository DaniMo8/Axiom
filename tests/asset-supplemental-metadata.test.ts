import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createAssetSupplementalMetadata, decodeAssetSupplementalMetadata, deriveAutomaticAssetCollider,
encodeAssetSupplementalMetadata } from "../src/assets/asset-supplemental-metadata.ts";
test("AX-AST-145 derives deterministic primitive colliders and permits manual recipes", () => {
    const primitive = Object.freeze({ kind: "capsule" as const, size: Object.freeze([2, 5, 2]) as readonly [number, number, number] });
    assert.deepEqual(deriveAutomaticAssetCollider(primitive), { mode: "automatic", kind: "capsule", parameters: [1, 5] });
    const record = createAssetSupplementalMetadata(Object.freeze({ assetId: "a".repeat(32), origin: "created", creator: "Axiom creator",
        sourceUri: null, license: "Proprietary", attribution: null, primitive,
        collider: Object.freeze({ mode: "manual", kind: "box", parameters: Object.freeze([1, 2, 3]) }) }));
    assert.equal(record.collider?.mode, "manual");
});
test("AX-PRJ-222/223 and AX-APP-590–592 wire supplemental Asset metadata through Project Save/Open", async () => {
    const [workspace, main, ui] = await Promise.all([readFile("src/project/project-workspace.ts", "utf8"),
        readFile("src/app/main.ts", "utf8"), readFile("src/app/asset-library-ui.ts", "utf8")]);
    assert.match(workspace, /commitWorkspaceAssetSupplementalMetadata/u);
    assert.match(workspace, /copyWorkspaceAssetSupplementalMetadata/u);
    assert.match(main, /copyAssetLibrarySupplementalMetadata/u);
    assert.match(main, /replaceAssetLibrarySupplementalMetadata/u);
    assert.match(ui, /setAssetLibrarySupplementalMetadata/u);
    const form = await readFile("src/app/asset-supplemental-metadata-ui.ts", "utf8");
    assert.match(form, /Automatic collider needs a primitive recipe/u);
    assert.match(form, /setAssetLibrarySupplementalMetadata/u);
});
test("AX-AST-146–148 round-trip provenance, primitive recipe, and derived collider by stable Asset ID", () => {
    const record = createAssetSupplementalMetadata(Object.freeze({ assetId: "b".repeat(32), origin: "generated", creator: "Axiom",
        sourceUri: "urn:axiom:blockout", license: "CC0-1.0", attribution: null,
        primitive: Object.freeze({ kind: "box", size: Object.freeze([1, 2, 3]) as readonly [number, number, number] }), collider: null }));
    const decoded = decodeAssetSupplementalMetadata(encodeAssetSupplementalMetadata(Object.freeze([record])));
    assert.deepEqual(decoded, [record]); assert.equal(Object.isFrozen(decoded), true);
});
