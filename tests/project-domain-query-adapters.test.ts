import assert from "node:assert/strict";
import test from "node:test";
import { createAssetCatalog, destroyAssetCatalog, publishAssetCatalogRecord } from "../src/assets/asset-catalog.ts";
import { commitDataTableRow, createDataTable, destroyDataTable } from "../src/game-data/data-table.ts";
import { createNewProjectEnvelope } from "../src/project/project-document.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { queryProjectAssets,
queryProjectDataTable, queryProjectGameDocuments, queryProjectSceneHierarchy } from "../src/project/project-domain-query-adapters.ts";
const hash
= async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer)),
projectId = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", sceneId = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", gameId = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f";
test("AX-PRJ-178–181 adapt real Game, Scene, Asset, and Data query owners", async () => {
    const base = createNewProjectEnvelope(projectId, sceneId, "Adapters"), project = validateProjectEnvelope({ ...base, revision: 3,
        gameplay: [{ id: gameId, name:
        "Rules", kind: "axiom.game", payload: {} }] }), game = await queryProjectGameDocuments(project, Object.freeze({ kind: "axiom.game" }), hash);
    assert.deepEqual(game.resultIds, [Object.freeze({ kind: "game-document", value: gameId })]);
    assert.equal(game.revision, 3);
    const entityId = "01890f73-7b2c-7cc8-98c4-dc0c0c07398f", sceneDocument = Object.freeze({ sceneId, revision: 4,
        entities: Object.freeze([Object.freeze({ id: entityId, name: "Hero", parentId: null, siblingOrder: 0,
                enabled:
                true, visible: true, locked: false, components: Object.freeze([]) })]) }), scene = await queryProjectSceneHierarchy(sceneDocument,
                Object.freeze({ filter: "", expandedEntityIds: Object.freeze([]), start: 0, count: 20 }), hash);
    assert.deepEqual(scene.resultIds, [Object.freeze({ kind: "entity", value: entityId })]);
    assert.equal(scene.revision, 4);
    const catalog = createAssetCatalog(4, 4), assetId = "a".repeat(32);
    publishAssetCatalogRecord(catalog, 0, Object.freeze({ assetId, displayName: "Hero Mesh", kind: "model",
        sourceHash: "1".repeat(64), recipeHash: "2".repeat(64), artifactKey: "3".repeat(64), dependencyIds: Object.freeze([]) }));
    const asset = await queryProjectAssets(catalog, Object.freeze({ text: "hero", kind: "model" }), hash);
    assert.deepEqual(asset.resultIds, [Object.freeze({ kind: "asset", value: assetId })]);
    assert.equal(asset.revision, 1);
    const table = createDataTable(Object.freeze([Object.freeze({ id: "name", type: "string" as const, required: true })]), 8);
    commitDataTableRow(table, 0, Object.freeze({ id: "sword", values: Object.freeze({ name: "Sword" }) }));
    const data = await queryProjectDataTable(table, "items", 0, 20, hash);
    assert.deepEqual(data.resultIds, [Object.freeze({ kind: "data-record", value: "items.sword" })]);
    assert.equal(data.revision, 1);
    assert.ok([game, scene, asset, data].every(Object.isFrozen));
    destroyDataTable(table);
    destroyAssetCatalog(catalog);
});
