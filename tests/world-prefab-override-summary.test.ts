import test from "node:test";
import assert from "node:assert/strict";
import { summarizeWorldPrefabOverrides } from "../src/world/world-prefab-authoring.ts";
import type { WorldSceneDocument } from "../src/world/world-scene-document.ts";
const id = "01890f40-7b2c-7cc8-98c4-dc0c0c07398f";
const documentValue = Object.freeze({ sceneId: "01890f41-7b2c-7cc8-98c4-dc0c0c07398f", revision: 0,
    entities: Object.freeze([Object.freeze({ id, name: "Instance", parentId: null, siblingOrder: 0,
            enabled: true, visible: true, locked: false, components: Object.freeze([Object.freeze({
                    kind: "world.prefab-instance", version: 1, known: true, payload: Object.freeze({ assetId: "asset.prefab",
                        hasPositionXOverride: true, hasPositionYOverride: false, hasPositionZOverride: true })
                })]) })]) }) as WorldSceneDocument;
test("AX-WLD-051 reports inherited and overridden prefab fields without mutation", () => {
    const result = summarizeWorldPrefabOverrides(documentValue, Object.freeze([id]));
    assert.deepEqual(result[0], { entityId: id, assetId: "asset.prefab",
        overriddenFields: ["translation.x", "translation.z"] });
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result[0]!.overriddenFields));
    assert.throws(() => summarizeWorldPrefabOverrides(documentValue, Object.freeze([id, id])), /selection/u);
});
