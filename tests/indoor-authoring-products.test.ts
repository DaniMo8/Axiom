import assert from "node:assert/strict";
import test from "node:test";
import { composeIndoorAuthoringProducts } from "../src/generation/indoor-authoring-products.ts";
test("AX-GEN-029 derives collision, portal, stair and navigation authoring products", () => {
    const snapshot = Object.freeze({ planHash: 7, rooms: Object.freeze([
            Object.freeze({ provenance: "room.0", archetypeId: "room.standard", prefabId: "a", translation: Object.freeze([0, 0, 0] as const),
                orientation: 0, room: 0, capabilities: 0 }),
            Object.freeze({ provenance: "room.1", archetypeId: "room.standard", prefabId: "a", translation: Object.freeze([8, 4, 0] as const),
                orientation: 0, room: 1, capabilities: 0 })
        ]), portals: Object.freeze([
            Object.freeze({ from: 0, to: 1, open: true, vertices: Object.freeze([]) }),
            Object.freeze({ from: 1, to: 0, open: true, vertices: Object.freeze([]) })
        ]), navigation: Object.freeze([Object.freeze({ from: 0, to: 1, requiredKey: -1, cost: 4 })]),
        roomBounds: new Float64Array([-4, -2, -4, 4, 2, 4, 4, 2, -4, 12, 6, 4]), conflicts: Object.freeze([]) });
    const products = composeIndoorAuthoringProducts(snapshot);
    assert.deepEqual({ rooms: products.roomCount, corridors: products.corridorCount, doors: products.doorCount,
        stairs: products.stairCount,
        floors: products.floorCount, nav: products.navigationLinkCount }, { rooms: 2, corridors: 1, doors: 1, stairs: 1, floors: 2, nav: 1 });
    assert.deepEqual([...products.collisionBoxes], [...snapshot.roomBounds]);
    snapshot.roomBounds[0] = 99;
    assert.equal(products.collisionBoxes[0], -4);
});
test("AX-GEN-029 rejects malformed product snapshots", () => {
    assert.throws(() => composeIndoorAuthoringProducts(Object.freeze({ rooms: Object.freeze([]), portals: Object.freeze([]),
        navigation: Object.freeze([]), roomBounds: new Float64Array(0) }) as never));
});
