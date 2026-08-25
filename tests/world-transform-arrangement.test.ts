import assert from "node:assert/strict";
import test from "node:test";
import { arrangeWorldSelectionTranslations } from "../src/world/world-transform-authoring.ts";
import type { WorldSceneDocument, WorldSceneEntity } from "../src/world/world-scene-document.ts";
const id = (value: number): string => `${value.toString().padStart(8, "0")}-0000-4000-8000-000000000000`;
const entity = (value: number, x: number): WorldSceneEntity => Object.freeze({ id: id(value), name: String(value), parentId: null,
    siblingOrder: value, enabled: true, visible: true, locked: false, components: Object.freeze([Object.freeze({
            kind: "world.transform", version: 1, known: true, payload: Object.freeze({ positionX: x, positionY: 0, positionZ: 0,
                rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 })
        })]) });
test("AX-WLD-048 aligns and evenly distributes in stable order", () => {
    const entities = Object.freeze([entity(1, 0), entity(2, 9), entity(3, 2)]), documentValue = Object.freeze({ sceneId: id(9),
        revision: 0, entities }) as WorldSceneDocument, ids = Object.freeze(entities.map(value => value.id));
    assert.deepEqual(arrangeWorldSelectionTranslations(documentValue, ids, 0, "local", "center")
        .map(value => value.positionX), [11 / 3, 11 / 3, 11 / 3]);
    assert.deepEqual(arrangeWorldSelectionTranslations(documentValue, ids, 0, "local", "distribute")
        .map(value => value.positionX), [0, 4.5, 9]);
});
