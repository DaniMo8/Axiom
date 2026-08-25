import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace,
commitWorkspaceAssetSmartCollections, copyWorkspaceAssetSmartCollections, createProjectWorkspace } from "../src/project/project-workspace.ts";
import { copyAssetSmartCollectionSnapshot, createAssetSmartCollectionAuthority, decodeAssetSmartCollections,
destroyAssetSmartCollectionAuthority, encodeAssetSmartCollections, replaceAssetSmartCollections, requestAssetSmartCollectionCommand,
resolveAssetSmartCollection, type AssetSmartCollectionQuery, type AssetSmartCollectionRecord } from "../src/assets/asset-smart-collections.ts";
const query = (overrides: Partial<AssetSmartCollectionQuery> = {}): AssetSmartCollectionQuery => Object.freeze({
    search: "hero", builtInScope: "all", folderScope: "Characters", type: "glb", sourceStatus: "clean",
    includeTrash: false, ...overrides
});
const collection = (id = "1".repeat(32), name = "Heroes") => Object.freeze({ collectionId: id, name, query: query() });
test("AX-AST-109–111 govern stable smart collection identities and frozen receipts", () => {
    const authority = createAssetSmartCollectionAuthority(4);
    const created = requestAssetSmartCollectionCommand(authority, Object.freeze({ action: "create", collection: collection() }));
    assert.deepEqual([created.operation, created.revision, created.collectionId], [1, 1, "1".repeat(32)]);
    assert.equal(Object.isFrozen(created), true);
    const renamed = requestAssetSmartCollectionCommand(authority, Object.freeze({
        action: "rename", collectionId: "1".repeat(32), name: "Playable heroes"
    }));
    assert.equal(renamed.collection?.collectionId, "1".repeat(32));
    requestAssetSmartCollectionCommand(authority, Object.freeze({
        action: "replace-query", collectionId: "1".repeat(32), query: query({ sourceStatus: "modified" })
    }));
    requestAssetSmartCollectionCommand(authority, Object.freeze({
        action: "duplicate", collectionId: "1".repeat(32), newCollectionId: "2".repeat(32), name: "Playable heroes copy"
    }));
    const snapshot = copyAssetSmartCollectionSnapshot(authority);
    assert.deepEqual(snapshot.collections.map(value => value.collectionId), ["1".repeat(32), "2".repeat(32)]);
    assert.equal(Object.isFrozen(snapshot.collections[0]?.query), true);
    const deleted = requestAssetSmartCollectionCommand(authority, Object.freeze({ action: "delete", collectionId: "2".repeat(32) }));
    assert.equal(deleted.collection, null);
    assert.equal(authority.count, 1);
    destroyAssetSmartCollectionAuthority(authority);
    assert.equal(authority.closed, true);
});
test("AX-AST-110 rejects invalid commands without changing the prior snapshot", () => {
    const authority = createAssetSmartCollectionAuthority(2);
    requestAssetSmartCollectionCommand(authority, Object.freeze({ action: "create", collection: collection() }));
    const prior = copyAssetSmartCollectionSnapshot(authority);
    assert.throws(() => requestAssetSmartCollectionCommand(authority, Object.freeze({
        action: "create", collection: collection("2".repeat(32), "heroes")
    })), /identity already exists/);
    assert.throws(() => requestAssetSmartCollectionCommand(authority, Object.freeze({
        action: "rename", collectionId: "f".repeat(32), name: "Missing"
    })), /rename is invalid/);
    assert.deepEqual(copyAssetSmartCollectionSnapshot(authority), prior);
    let invoked = false;
    const hostile = Object.freeze(Object.defineProperty({
        collectionId: "3".repeat(32), query: query()
    }, "name", { enumerable: true, get: () => { invoked = true; throw new Error("getter invoked"); } }));
    assert.throws(() => requestAssetSmartCollectionCommand(authority, Object.freeze({ action: "create", collection: hostile })), /accessors are forbidden/);
    assert.equal(invoked, false);
    destroyAssetSmartCollectionAuthority(authority);
});
test("AX-AST-112 resolves normalized queries by stable ID and catalog generation", () => {
    const records: readonly AssetSmartCollectionRecord[] = Object.freeze([
        Object.freeze({ assetId: "2".repeat(32), name: "Hero Variant", kind: "glb", folder: "Characters/Heroes",
            tags: Object.freeze(["player"]), sourceName: "hero-b.glb", sourceStatus: "clean" as const,
            favorite: false, trashed: false, importedOrder: 2, usedByCount: 1, searchText: "dependency:hero" }),
        Object.freeze({ assetId: "1".repeat(32), name: "Hero", kind: "glb", folder: "Characters",
            tags: Object.freeze(["player"]), sourceName: "hero.glb", sourceStatus: "clean" as const,
            favorite: true, trashed: false, importedOrder: 1, usedByCount: 2, searchText: "problem:none" }),
        Object.freeze({ assetId: "3".repeat(32), name: "Hero old", kind: "glb", folder: "Characters",
            tags: Object.freeze([]), sourceName: "hero-old.glb", sourceStatus: "clean" as const,
            favorite: false, trashed: true, importedOrder: 0, usedByCount: 0, searchText: "legacy" }),
        Object.freeze({ assetId: "4".repeat(32), name: "Hero latest", kind: "glb", folder: "Characters",
            tags: Object.freeze([]), sourceName: "hero-latest.glb", sourceStatus: "clean" as const,
            favorite: false, trashed: false, importedOrder: 100, usedByCount: 0, searchText: "latest" })
    ]);
    const result = resolveAssetSmartCollection(collection(), records, 9);
    assert.deepEqual(result.assetIds, ["1".repeat(32), "2".repeat(32), "4".repeat(32)]);
    assert.deepEqual([result.catalogGeneration, result.totalCount, result.queryDigest.length], [9, 3, 16]);
    assert.deepEqual(resolveAssetSmartCollection(Object
        .freeze({ ...collection(), query: query({ builtInScope: "recent" }) }), records, 9).assetIds, ["4".repeat(32)]);
    assert.deepEqual(resolveAssetSmartCollection(Object
        .freeze({ ...collection(), query: query({ builtInScope: "unused" }) }), records, 9).assetIds, ["4".repeat(32)]);
    assert.equal(Object.isFrozen(result.assetIds), true);
});
test("AX-AST-113–115 canonically round-trip and replace editor-only query definitions", () => {
    const authority = createAssetSmartCollectionAuthority();
    requestAssetSmartCollectionCommand(authority, Object.freeze({ action: "create", collection: collection() }));
    const snapshot = copyAssetSmartCollectionSnapshot(authority), bytes = encodeAssetSmartCollections(snapshot), decoded = decodeAssetSmartCollections(bytes);
    assert.deepEqual(decoded, snapshot);
    const replacement = createAssetSmartCollectionAuthority();
    replaceAssetSmartCollections(replacement, decoded);
    assert.deepEqual(copyAssetSmartCollectionSnapshot(replacement), snapshot);
    const mutated = bytes.slice();
    mutated[0] = 0;
    assert.throws(() => decodeAssetSmartCollections(mutated));
    destroyAssetSmartCollectionAuthority(authority);
    destroyAssetSmartCollectionAuthority(replacement);
});
test("AX-PRJ-115/116 and AX-APP-479/480 wire saved searches through project Save/Open only", async () => {
    const workspace = await readFile("src/project/project-workspace.ts",
    "utf8"), main = await readFile("src/app/main.ts", "utf8"), runtime = await readFile("src/app/runtime-document-launch.ts", "utf8");
    assert.match(workspace, /export async function commitWorkspaceAssetSmartCollections/u);
    assert.match(workspace, /export function copyWorkspaceAssetSmartCollections/u);
    assert.match(main, /commitWorkspaceAssetSmartCollections/u);
    assert.match(main, /replaceAssetLibrarySmartCollections/u);
    assert.equal(/AssetSmartCollection/u.test(runtime), false);
});
test("AX-PRJ-115/116 journal and restore exact editor-only saved-query truth", async () => {
    const digest = async (bytes: Uint8Array) =>
    crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer), workspace = await createProjectWorkspace(null, null, "aa".repeat(16),
    1000, 5000, digest, createProjectIdGenerator(), bytes => bytes.fill(5), "Smart Collections"), authority = createAssetSmartCollectionAuthority();
    requestAssetSmartCollectionCommand(authority, Object.freeze({ action: "create", collection: collection() }));
    const snapshot = copyAssetSmartCollectionSnapshot(authority);
    await commitWorkspaceAssetSmartCollections(workspace, snapshot, "01890f91-7b2c-7cc8-98c4-dc0c0c07398f", "01890f92-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceAssetSmartCollections(workspace)?.snapshot, snapshot);
    destroyAssetSmartCollectionAuthority(authority);
    closeProjectWorkspace(workspace);
});
