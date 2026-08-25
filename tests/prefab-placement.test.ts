import assert from "node:assert/strict";
import test from "node:test";
import { composeWorldPrefabPlacement, composeWorldPrefabPlacementArray } from "../src/world/prefab-placement.ts";
const id = (value: number) => `${value.toString(16).padStart(8, "0")}-0000-4000-8000-000000000000`;
test("AX-WLD-031 composes a durable component-based prefab entity", () => {
    const asset = "a".repeat(32), entity = composeWorldPrefabPlacement(id(1), asset, " Crate ", null, 3, 1, 2, 3);
    assert.equal(entity.name, "Crate");
    assert.equal(entity.components[1]!.kind, "world.prefab-instance");
    assert.deepEqual(entity.components[1]!.payload, { assetId: asset, basePositionX: 1, basePositionY: 2,
        basePositionZ: 3, hasPositionXOverride: false, hasPositionYOverride: false, hasPositionZOverride: false });
    assert.equal(Object.isFrozen(entity.components), true);
});
test("AX-WLD-036 composes an atomic deterministic prefab array", () => {
    const entities = composeWorldPrefabPlacementArray(Object.freeze([id(1), id(2), id(3)]), id(9), "Fence", 4, 1, 2, 3, 2, 0, -1);
    assert.deepEqual(entities.map(entity => [entity.name, entity.siblingOrder,
        (entity.components[2]!.payload as {
            positionX: number;
            positionZ: number;
        }).positionX,
        (entity.components[2]!.payload as {
            positionX: number;
            positionZ: number;
        }).positionZ]), [["Fence 1", 4, 1, 3], ["Fence 2", 5, 3, 2], ["Fence 3", 6, 5, 1]]);
    assert.throws(() => composeWorldPrefabPlacementArray(Object.freeze([id(1), id(1)]), id(9), "Fence", 0, 0, 0, 0, 1, 0, 0), /invalid/u);
});
test("AX-WLD-031 rejects invalid identity and transform", () => {
    assert.throws(() => composeWorldPrefabPlacement("bad", id(2), "Crate", null, 0, 0, 0, 0), /invalid/u);
    assert.throws(() => composeWorldPrefabPlacement(id(1), id(2), "", null, 0, 0, 0, 0), /invalid/u);
    assert.throws(() => composeWorldPrefabPlacement(id(1), id(2), "Crate", null, 0, Infinity, 0, 0), /invalid/u);
});
