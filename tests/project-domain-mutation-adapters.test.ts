import assert from "node:assert/strict";
import test from "node:test";
import { createAssetCatalog, destroyAssetCatalog } from "../src/assets/asset-catalog.ts";
import { createDataTable, destroyDataTable, readDataTableWindow } from "../src/game-data/data-table.ts";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { createWorldSceneSession, destroyWorldSceneSession, readWorldSceneSessionDocument } from "../src/world/world-scene-session.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
import { createProjectDomainMutationCommand } from "../src/project/project-domain-command.ts";
import { publishProjectAssetCatalogRecord, renameProjectSceneEntity, upsertProjectDataTableRow } from "../src/project/project-domain-mutation-adapters.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { encodeProjectFile } from "../src/project/project-document.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { closeProjectWorkspace, configureWorkspaceProjectV2Persistence,
createProjectWorkspace, openWorkspaceProject, renameWorkspaceGameDocumentV2 } from "../src/project/project-workspace.ts";
const hash = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256",
bytes.slice().buffer as ArrayBuffer)), stable = (kind: "entity" | "asset" | "data-record" | "receipt", value: string) => Object.freeze({ kind,
    value }), commandId = stable("receipt", "01890f70-7b2c-7cc8-98c4-dc0c0c07398f"), receiptId = stable("receipt", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f");
test("AX-PRJ-182–184 route Scene, Asset, and Data through shared commands and receipts", async () => {
    const sceneId = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", entityId = "01890f73-7b2c-7cc8-98c4-dc0c0c07398f",
    registry = createComponentSchemaRegistry(Object.freeze([Object.freeze({ kind: "world.identity", version: 1,
            displayName: "Identity", fields: Object.freeze([Object.freeze({ name: "enabled", type: "boolean" as const,
                    required: true, defaultValue: true })]) }), Object.freeze({ kind: "world.transform", version: 1,
            displayName: "Transform", fields: Object.freeze([Object.freeze({ name: "positionX", type: "number" as const,
                    required: true, defaultValue: 0 })]) })])), document = validateWorldSceneDocument(registry,
                    Object.freeze({ sceneId, revision: 0, entities: Object.freeze([Object.freeze({ id: entityId, name: "Before",
                parentId: null, siblingOrder: 0, enabled: true, visible: true, locked: false, components: Object.freeze([
                    Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
                    Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0 }) })
                ]) })]) })),
                session = createWorldSceneSession(registry, document, 8), scenePayload = Object.freeze({ entityId, name: "After" }), sceneCommand
                = await createProjectDomainMutationCommand("scene", commandId, 0, "scene.entity.rename", Object.freeze([stable("entity", entityId)]),
                scenePayload, hash), sceneReceipt = await renameProjectSceneEntity(session, sceneCommand, receiptId, entityId, "After", hash);
    assert.equal(readWorldSceneSessionDocument(session).entities[0]!.name, "After");
    assert.equal(sceneReceipt.resultingRevision, 1);
    const catalog = createAssetCatalog(4, 4), assetId = "a".repeat(32), record = Object.freeze({ assetId,
        displayName: "Hero", kind: "model" as const, sourceHash: "1".repeat(64), recipeHash: "2".repeat(64),
        artifactKey: "3".repeat(64), dependencyIds: Object.freeze([]) }),
        assetCommand = await createProjectDomainMutationCommand("asset", commandId, 0, "asset.catalog.publish", Object.freeze([stable("asset",
        assetId)]), record, hash), assetReceipt = await publishProjectAssetCatalogRecord(catalog, assetCommand, receiptId, record, hash);
    assert.equal(catalog.entryCount, 1);
    assert.equal(assetReceipt.resultingRevision, 1);
    const table = createDataTable(Object.freeze([Object.freeze({ id: "name", type: "string" as const, required:
    true })]), 4), row = Object.freeze({ id: "sword", values: Object.freeze({ name: "Sword" }) }), dataPayload = Object.freeze({ schemaId: "items",
        row }),
        dataCommand = await createProjectDomainMutationCommand("data", commandId, 0, "data.table.upsert", Object.freeze([stable("data-record",
        "items.sword")]), dataPayload, hash), dataReceipt = await upsertProjectDataTableRow(table, "items", dataCommand, receiptId, row, hash);
    assert.equal(readDataTableWindow(table, 0, 4)[0]!.id, "sword");
    assert.equal(dataReceipt.resultingRevision, 1);
    assert.ok([sceneReceipt, assetReceipt, dataReceipt].every(Object.isFrozen));
    destroyDataTable(table);
    destroyAssetCatalog(catalog);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-PRJ-182–184 reject stale and mismatched commands before owner mutation", async () => {
    const catalog = createAssetCatalog(2, 2), assetId = "a".repeat(32), record = Object.freeze({ assetId,
        displayName: "Hero", kind: "model" as const, sourceHash: "1".repeat(64), recipeHash: "2".repeat(64),
        artifactKey: "3".repeat(64), dependencyIds: Object.freeze([]) }), command = await createProjectDomainMutationCommand("asset",
        commandId, 1, "asset.catalog.publish", Object.freeze([stable("asset", assetId)]), record, hash);
    await assert.rejects(publishProjectAssetCatalogRecord(catalog, command, receiptId, record, hash), /stale/u);
    assert.equal(catalog.entryCount, 0);
    destroyAssetCatalog(catalog);
});
test("AX-PRJ-185 binds the shared Game receipt to the v2 ProjectWorkspace owner", async () => {
    const entropy = (bytes: Uint8Array) => bytes.fill(7),
    workspace = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, hash, createProjectIdGenerator(), entropy, "Game Owner"), gameId
    = "01890f74-7b2c-7cc8-98c4-dc0c0c07398f", sceneId = workspace.project.scenes[0]!.id, project = validateProjectEnvelope({ ...workspace.project,
        gameplay: [{ id: gameId, name: "Before", kind: "axiom.game", payload: { startSceneId: sceneId } }] });
    await openWorkspaceProject(workspace, encodeProjectFile(project), 1001);
    const plan = await createProjectV1MigrationPlan(workspace.project, hash);
    const bySection = new Map(plan.documents.map(document => [document.sourceSection,
        document.id])), edge = Object.freeze({ source: bySection.get("gameplay")!, target: bySection.get("scenes")!, fieldPath: "/startSceneId" });
    await configureWorkspaceProjectV2Persistence(workspace, Object.freeze(plan
        .documents.map(document => document.id)), Object.freeze([edge]), Object.freeze({ target: "web", entryGameId: gameId, startSceneId: sceneId,
        capabilityLock: Object.freeze([]), quality: "balanced", offline: true }));
    const payload = Object.freeze({ gameDocumentId: gameId, name:
    "After" }), command = await createProjectDomainMutationCommand("game", commandId, 0, "game.document.rename", Object.freeze([Object.freeze({ kind:
    "game-document", value: gameId })]), payload, hash), receipt = await renameWorkspaceGameDocumentV2(workspace, command, receiptId, gameId, "After");
    assert.equal(workspace.project.gameplay[0]!.name, "After");
    assert.equal(workspace.project.revision, 1);
    assert.equal(workspace.v2PersistenceReady, true);
    assert.equal(receipt.resultingRevision, 1);
    closeProjectWorkspace(workspace);
});
