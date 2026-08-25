import assert from "node:assert/strict";
import test from "node:test";
import { createComponentSchemaRegistry, destroyComponentSchemaRegistry } from "../src/world/component-schema-registry.ts";
import { queryWorldHierarchyWindow, summarizeWorldSelection } from "../src/world/world-authoring-query.ts";
import { validateWorldSceneDocument, type WorldSceneDocument } from "../src/world/world-scene-document.ts";
const sceneId = "019b86c7-4100-7000-8000-000000000001";
const schemas = () => createComponentSchemaRegistry(Object.freeze([
    Object.freeze({ kind: "world.identity", version: 1, displayName: "Identity", fields: Object.freeze([
            Object.freeze({ name: "enabled", type: "boolean" as const, required: true, defaultValue: true })
        ]) }),
    Object.freeze({ kind: "world.transform", version: 1, displayName: "Transform", fields: Object.freeze([
            Object.freeze({ name: "positionX", type: "number" as const, required: true, defaultValue: 0, unit: "m" })
        ]) }),
    Object.freeze({ kind: "world.organization", version: 1, displayName: "Organization", fields: Object.freeze([
            Object.freeze({ name: "layer", type: "string" as const, required: true, defaultValue: "Default" }),
            Object.freeze({ name: "collection", type: "string" as const, required: true, defaultValue: "Scene" })
        ]) })
]));
function entity(index: number, parentId: string | null, name: string, positionX: number, locked = false, layer = "Default", collection = "Scene") {
    return Object.freeze({ id: `019b86c7-4100-7000-8000-${String(index).padStart(12, "0")}`, name, parentId,
        siblingOrder: index - 2, enabled: true, visible: true, locked, components: Object.freeze([
            Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.organization", version: 1, payload: Object.freeze({ layer, collection }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX }) })
        ]) });
}
test("AX-WLD-019 returns bounded expansion and ancestor-preserving filter windows", () => {
    const registry = schemas(), root = entity(2, null, "Arena", 0), child = entity(3, root.id, "Player Camera", 1);
    const documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId, revision: 0,
        entities: Object.freeze([root, child]) }));
    const collapsed = queryWorldHierarchyWindow(documentValue, Object.freeze({ filter: "", expandedEntityIds: Object.freeze([]), start: 0, count: 20 }));
    assert.equal(collapsed.total, 1);
    const filtered = queryWorldHierarchyWindow(documentValue, Object.freeze({ filter: "camera", expandedEntityIds: Object.freeze([]), start: 0, count: 20 }));
    assert.deepEqual(filtered.rows.map(row => row.name), ["Arena", "Player Camera"]);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-019 filters layer and collection while retaining ancestors", () => {
    const registry = schemas(), root = entity(2, null, "Arena", 0), child = entity(3, root.id, "Camera", 1, false, "Gameplay", "Cameras");
    const documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId, revision: 0,
        entities: Object.freeze([root, child]) }));
    const result = queryWorldHierarchyWindow(documentValue, Object.freeze({ filter: "", layer: "gameplay",
        collection: "cameras", expandedEntityIds: Object.freeze([]), start: 0, count: 20 }));
    assert.deepEqual(result.rows.map(row => row.name), ["Arena", "Camera"]);
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-020 reports common schema fields, mixed values and locking", () => {
    const registry = schemas(), first = entity(2, null, "First", 0), second = entity(3, null, "Second", 2, true);
    const documentValue = validateWorldSceneDocument(registry, Object.freeze({ sceneId, revision: 0,
        entities: Object.freeze([first, second]) }));
    const summary = summarizeWorldSelection(registry, documentValue, Object.freeze([first.id, second.id]));
    assert.equal(summary.lockedCount, 1);
    const position = summary.components.find(component => component.kind === "world.transform")!.fields[0]!;
    assert.deepEqual(position, { name: "positionX", type: "number", unit: "m", editable: false, mixed: true, value: null });
    destroyComponentSchemaRegistry(registry);
});
test("AX-WLD-019 bounds the returned window across 10,000 visible roots", () => {
    const values = Object.freeze(Array.from({ length: 10000 }, (_, index) => entity(index + 2, null, `Entity ${index}`, index)));
    const documentValue = Object.freeze({ sceneId, revision: 0, entities: values }) as unknown as WorldSceneDocument;
    const window = queryWorldHierarchyWindow(documentValue, Object.freeze({ filter: "", expandedEntityIds: Object.freeze([]), start: 9500, count: 128 }));
    assert.equal(window.total, 10000);
    assert.equal(window.rowStart, 9500);
    assert.equal(window.rows.length, 128);
    assert.equal(window.rows[0]!.name, "Entity 9500");
});
