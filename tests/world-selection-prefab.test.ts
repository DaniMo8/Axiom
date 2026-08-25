import assert from "node:assert/strict";
import test from "node:test";
import { destroyPrefabTemplate, instantiatePrefab } from "../src/entity/prefab-template.ts";
import { createWorldSelectionPrefabTemplate } from "../src/world/world-prefab-authoring.ts";
import type { WorldSceneDocument, WorldSceneEntity } from "../src/world/world-scene-document.ts";
const id = (value: number): string => `${value.toString().padStart(8, "0")}-0000-4000-8000-000000000000`;
const entity = (value: number, parentId: string | null): WorldSceneEntity => Object.freeze({ id: id(value), name: String(value), parentId,
    siblingOrder: value, enabled: true, visible: true, locked: false, components: Object.freeze([Object.freeze({ kind: "world.transform",
            version: 1, known: true, payload: Object.freeze({ positionX: value, positionY: 0, positionZ: 0 }) })]) });
test("AX-WLD-050 preserves selected hierarchy and translations in an owned prefab", () => {
    const root = entity(1, null), child = entity(2, root.id), documentValue = Object.freeze({ sceneId: id(9), revision: 0,
        entities: Object.freeze([root, child]) }) as WorldSceneDocument;
    const template = createWorldSelectionPrefabTemplate(documentValue, Object.freeze([root.id, child.id]), "f".repeat(32));
    const instance = instantiatePrefab(template, Object.freeze([Object.freeze({ localId: root.id.replaceAll("-", ""), entityId: id(3) }),
        Object.freeze({ localId: child.id.replaceAll("-", ""), entityId: id(4) })]), null, Object.freeze([]));
    assert.equal(template.entityCount, 2);
    assert.equal(instance.descriptors[1]!.parentId, id(3));
    assert.deepEqual(instance.descriptors.map(value => [...value.translation]), [[1, 0, 0], [2, 0, 0]]);
    destroyPrefabTemplate(template);
});
