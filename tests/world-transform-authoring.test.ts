import assert from "node:assert/strict";
import test from "node:test";
import { composeWorldSelectionTranslations } from "../src/world/world-transform-authoring.ts";
import type { WorldSceneDocument, WorldSceneEntity } from "../src/world/world-scene-document.ts";
const id = (digit: string): string => `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(12)}`;
const entity = (digit: string, parentId: string | null, x: number, y: number, rz = 0): WorldSceneEntity => Object.freeze({
    id: id(digit), name: digit, parentId, siblingOrder: Number(digit), enabled: true, visible: true, locked: false,
    components: Object.freeze([Object.freeze({ kind: "world.transform", version: 1, known: true, payload: Object.freeze({
                positionX: x, positionY: y, positionZ: 0, rotationX: 0, rotationY: 0, rotationZ: rz,
                scaleX: 1, scaleY: 1, scaleZ: 1,
            }) })]),
});
test("AX-WLD-045 converts world targets through rotated parent TRS", () => {
    const parent = entity("1", null, 10, 0, 90), child = entity("2", parent.id, 1, 0);
    const documentValue = Object.freeze({ sceneId: id("9"), revision: 0,
        entities: Object.freeze([parent, child]) }) as WorldSceneDocument;
    const [patch] = composeWorldSelectionTranslations(documentValue, Object.freeze([child.id]), 0, 12, "world", "individual");
    assert.ok(Math.abs(patch!.positionX - 1) < 1e-5);
    assert.ok(Math.abs(patch!.positionY + 2) < 1e-5);
});
test("AX-WLD-045 median pivot preserves spacing", () => {
    const first = entity("1", null, 0, 0), second = entity("2", null, 2, 0), documentValue = Object.freeze({ sceneId: id("9"),
        revision: 0, entities: Object.freeze([first, second]) }) as WorldSceneDocument;
    const patches = composeWorldSelectionTranslations(documentValue, Object.freeze([first.id, second.id]), 0, 5, "local", "median");
    assert.deepEqual(patches.map(value => value.positionX), [4, 6]);
});
