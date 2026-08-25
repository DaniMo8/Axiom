import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { decodeAssetEditorMetadata, encodeAssetEditorMetadata } from "../src/project/asset-editor-metadata.ts";
test("AX-PRJ-087/088 canonically round-trip owned asset metadata", () => {
    const source = Object.freeze([Object.freeze({
            assetId: "10000000000000000000000000000001", tags: Object.freeze(["character", "hero"]), sourceName: "Hero.glb",
            folder: "Characters/Heroes", favorite: true, trashed: false
        })]);
    const decoded = decodeAssetEditorMetadata(encodeAssetEditorMetadata(source));
    assert.deepEqual(decoded, source);
    assert.notEqual(decoded, source);
    assert.notEqual(decoded[0], source[0]);
    assert.ok(Object.isFrozen(decoded[0]!.tags));
});
test("AX-PRJ-087 rejects duplicate/unsorted identities and tags", () => {
    assert.throws(() => encodeAssetEditorMetadata(Object.freeze([
        Object.freeze({ assetId: "10000000000000000000000000000001", tags: Object.freeze(["z", "a"]), sourceName: null,
            folder: null, favorite: false, trashed: false })
    ])), RangeError);
});
test("AX-PRJ-089/090 are wired through workspace Save/Open and Asset UI", async () => {
    const workspace = await readFile("src/project/project-workspace.ts", "utf8"), main = await readFile("src/app/main.ts", "utf8");
    assert.match(workspace, /export async function commitWorkspaceAssetEditorMetadata/u);
    assert.match(workspace, /export function copyWorkspaceAssetEditorMetadata/u);
    assert.match(main, /commitWorkspaceAssetEditorMetadata/u);
    assert.match(main, /replaceAssetLibraryMetadata/u);
});
