import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { validateWorldSceneDocument } from "../src/world/world-scene-document.ts";
import { addWorldEntityComponent, commitWorldComponentField, commitWorldEntityState, commitWorldSelectionComponentFields,
createWorldEntity, createWorldSceneSession, deleteWorldEntity, destroyWorldSceneSession, previewDeleteWorldEntity, readWorldSceneSessionDocument,
renameWorldEntity, removeWorldEntityComponent, reparentWorldEntity, replaceWorldSceneSessionDocument, resetWorldEntityComponent,
redoWorldSceneSession, undoWorldSceneSession, duplicateWorldEntitySubtrees, groupWorldEntities } from "../src/world/world-scene-session.ts";
const id = "019b86c7-4100-7000-8000-000000000001", schemas = () => createComponentSchemaRegistry(Object.freeze([
    Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
            Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
        ]) }),
    Object.freeze({ kind: "world.marker", version: 1, displayName: "Marker", fields: Object.freeze([
            Object.freeze({ name: "label", type: "string" as const, required: true, defaultValue: "new" })
        ]) }),
    Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
            Object.freeze({ name: "positionX", type: "number" as const, required: true, defaultValue: 0, minimum: -10, maximum: 10 })
        ]) })
]));
function authority(registry: ReturnType<typeof schemas>) {
    return validateWorldSceneDocument(registry, Object.freeze({ sceneId: id, revision: 0,
        entities: Object.freeze([Object.freeze({ id: "019b86c7-4100-7000-8000-000000000002", name: "Entity", parentId: null, siblingOrder: 0,
                enabled: true, visible: true, locked: false, components: Object.freeze([
                    Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
                    Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0 }) })
                ]) })]) }));
}
test("AX-WLD-008–010 commit a revision-checked candidate and clear redo", () => {
    const registry
    = schemas(), session = createWorldSceneSession(registry, authority(registry), 2), entityId = readWorldSceneSessionDocument(session).entities[0]!.id;
    const changed = commitWorldComponentField(session, 0, entityId, "world.transform", "positionX", 4);
    assert.equal(session.revision, 1);
    assert.equal((changed.entities[0]!.components.find(value => value.kind === "world.transform")!.payload as any).positionX, 4);
    const retained = readWorldSceneSessionDocument(session);
    assert.throws(() => commitWorldComponentField(session, 0, entityId, "world.transform", "positionX", 50), RangeError);
    assert.equal(readWorldSceneSessionDocument(session), retained);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-011/012 undo and redo with monotonic revisions", () => {
    const registry
    = schemas(), session = createWorldSceneSession(registry, authority(registry), 2), entityId = readWorldSceneSessionDocument(session).entities[0]!.id;
    commitWorldComponentField(session, 0, entityId, "world.transform", "positionX", 3);
    assert.equal(undoWorldSceneSession(session), true);
    assert.equal(session.revision, 2);
    assert.equal(redoWorldSceneSession(session), true);
    assert.equal(session.revision, 3);
    assert.equal(redoWorldSceneSession(session), false);
    destroyWorldSceneSession(session);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-014–016 create, rename and reparent entities atomically", () => {
    const registry = schemas(), session = createWorldSceneSession(registry, authority(registry), 8);
    const rootId = id.replace(/1$/u, "2"), childId = id.replace(/1$/u, "3");
    const child = Object.freeze({ id: childId, name: "Child", parentId: null, siblingOrder: 1, enabled: true, visible: true, locked: false,
        components: Object.freeze([
            Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0 }) })
        ]) });
    createWorldEntity(session, 0, child);
    renameWorldEntity(session, 1, childId, "Player Camera");
    const moved = reparentWorldEntity(session, 2, childId, rootId, 0);
    assert.deepEqual(moved.entities.find(entity =>
    entity.id === childId), { ...moved.entities.find(entity => entity.id === childId), name: "Player Camera", parentId: rootId, siblingOrder: 0 });
    assert.throws(() => reparentWorldEntity(session, 3, rootId, childId, 0), RangeError);
    assert.equal(session.revision, 3);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-017/018 preview subtree deletion and reject dangling references", () => {
    const registry = schemas(), session = createWorldSceneSession(registry, authority(registry), 8);
    const rootId = id.replace(/1$/u, "2"), childId = id.replace(/1$/u, "3");
    createWorldEntity(session, 0, Object.freeze({ id: childId, name: "Child", parentId: rootId, siblingOrder: 0,
        enabled: true, visible: true, locked: false, components: Object.freeze([
            Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0 }) })
        ]) }));
    const preview = previewDeleteWorldEntity(session, rootId);
    assert.deepEqual(preview.deletedEntityIds, [rootId, childId].sort());
    assert.equal(preview.externalReferences.length, 0);
    const deleted = deleteWorldEntity(session, 1, preview);
    assert.equal(deleted.entities.length, 0);
    assert.throws(() => deleteWorldEntity(session, 2, preview), RangeError);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-021–024 assemble, reset, remove and lock entity state", () => {
    const registry = schemas(), session = createWorldSceneSession(registry, authority(registry), 8), entityId = id.replace(/1$/u, "2");
    addWorldEntityComponent(session, 0, entityId, Object.freeze({ kind: "world.marker", version: 1, payload: Object.freeze({ label: "spawn" }) }));
    commitWorldComponentField(session, 1, entityId, "world.marker", "label", "exit");
    const reset = resetWorldEntityComponent(session, 2, entityId, "world.marker");
    assert.equal((reset.entities[0]!.components.find(component => component.kind === "world.marker")!.payload as any).label, "new");
    removeWorldEntityComponent(session, 3, entityId, "world.marker");
    commitWorldEntityState(session, 4, entityId, Object.freeze({ enabled: true, visible: true, locked: true }));
    assert.throws(() => renameWorldEntity(session, 5, entityId, "Blocked"), RangeError);
    commitWorldEntityState(session, 5, entityId, Object.freeze({ enabled: true, visible: true, locked: false }));
    assert.equal(session.revision, 6);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-027 replaces authority candidate-first and clears history", () => {
    const registry = schemas(), initial = authority(registry), session = createWorldSceneSession(registry, initial, 8);
    commitWorldComponentField(session, 0, initial.entities[0]!.id, "world.transform", "positionX", 3);
    const replacement = validateWorldSceneDocument(registry, Object.freeze({ ...initial, revision: 19, entities: Object.freeze([]) }));
    const published = replaceWorldSceneSessionDocument(session, replacement);
    assert.deepEqual(published, replacement);
    assert.equal(session.revision, 19);
    assert.equal(session.undoCount, 0);
    assert.throws(() => replaceWorldSceneSessionDocument(session, Object.freeze({ ...replacement, sceneId: "invalid" })), RangeError);
    assert.equal(readWorldSceneSessionDocument(session), published);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-028 atomically edits a schema field across a selection", () => {
    const registry
    = schemas(), session = createWorldSceneSession(registry, authority(registry), 8), rootId = id.replace(/1$/u, "2"), childId = id.replace(/1$/u, "3");
    createWorldEntity(session, 0, Object.freeze({ id: childId, name: "Child", parentId: rootId, siblingOrder: 0,
        enabled: true, visible: true, locked: false, components: Object.freeze([
            Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 1 }) })
        ]) }));
    const changed = commitWorldSelectionComponentFields(session, 1, Object.freeze([rootId, childId]), "world.transform", Object.freeze({ positionX: 2.5 }));
    assert.deepEqual(changed.entities.map(entity => (entity.components[1]!.payload as any).positionX), [2.5, 2.5]);
    const retained = readWorldSceneSessionDocument(session);
    assert.throws(() => commitWorldSelectionComponentFields(session,
    2, Object.freeze([rootId, childId]), "world.transform", Object.freeze({ positionX: 50 })), RangeError);
    assert.equal(readWorldSceneSessionDocument(session), retained);
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-029/030 duplicate internal hierarchy and group peers atomically", () => {
    const registry = schemas(), session = createWorldSceneSession(registry, authority(registry), 8), rootId = id.replace(/1$/u,
    "2"), childId = id.replace(/1$/u, "3"), copyRoot = id.replace(/1$/u, "4"), copyChild = id.replace(/1$/u, "5"), groupId = id.replace(/1$/u, "6");
    createWorldEntity(session, 0, Object.freeze({ id: childId, name: "Child", parentId: rootId, siblingOrder: 0, enabled: true, visible: true,
        locked: false, components: Object.freeze([Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 1 }) })]) }));
    const duplicated = duplicateWorldEntitySubtrees(session, 1, Object.freeze([rootId]),
    Object.freeze([Object.freeze({ sourceId: rootId, newId: copyRoot }), Object.freeze({ sourceId: childId, newId: copyChild })]), " Copy");
    assert.equal(duplicated.entities.find(entity => entity.id === copyChild)!.parentId, copyRoot);
    const group = Object.freeze({ id: groupId, name: "Group", parentId: null, siblingOrder: 0, enabled: true, visible: true, locked: false,
        components: Object.freeze([Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: 0 }) })]) });
    const grouped = groupWorldEntities(session, 2, Object.freeze([rootId, copyRoot]), group);
    assert.deepEqual(grouped.entities.filter(entity => entity.parentId === groupId).map(entity => entity.id).sort(), [copyRoot, rootId].sort());
    destroyWorldSceneSession(session);
    destroyComponentSchemaRegistry(registry);
});
