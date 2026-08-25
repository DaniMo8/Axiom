import assert from "node:assert/strict";
import test from "node:test";
import { composeIndoorRoomTranslationEdit } from "../src/generation/indoor-result-edit.ts";
const snapshot = Object.freeze({ planHash: 7, rooms: Object.freeze([
        Object.freeze({ provenance: "room.0", archetypeId: "room.standard", prefabId: "a",
            translation: Object.freeze([0, 0, 0] as const), orientation: 0, room: 0, capabilities: 0 }),
        Object.freeze({ provenance: "room.1", archetypeId: "room.standard", prefabId: "a",
            translation: Object.freeze([8, 0, 0] as const), orientation: 0, room: 1, capabilities: 0 })
    ]), portals: Object.freeze([
        Object.freeze({ from: 0, to: 1, open: true, vertices: Object.freeze([Object.freeze([4, 0, -1] as const)]) }),
        Object.freeze({ from: 1, to: 0, open: true, vertices: Object.freeze([Object.freeze([4, 0, -1] as const)]) })
    ]), navigation: Object.freeze([Object.freeze({ from: 0, to: 1, requiredKey: -1, cost: 8 })]),
    roomBounds: new Float64Array([-4, -2, -4, 4, 2, 4, 4, -2, -4, 12, 2, 4]), conflicts: Object.freeze([]) });
test("AX-GEN-031 moves a room, bounds and paired portal midpoint atomically", () => {
    const edited = composeIndoorRoomTranslationEdit(snapshot, 1, Object.freeze([2, 4, -2]));
    assert.deepEqual(edited.rooms[1]!.translation, [10, 4, -2]);
    assert.deepEqual([...edited.roomBounds.slice(6)], [6, 2, -6, 14, 6, 2]);
    assert.deepEqual(edited.portals[0]!.vertices[0], [5, 2, -2]);
    assert.deepEqual(edited.portals[1]!.vertices[0], [5, 2, -2]);
    assert.deepEqual(snapshot.rooms[1]!.translation, [8, 0, 0]);
});
test("AX-GEN-031 rejects invalid room and excessive translation", () => {
    assert.throws(() => composeIndoorRoomTranslationEdit(snapshot, 2, Object.freeze([0, 0, 0])));
    assert.throws(() => composeIndoorRoomTranslationEdit(snapshot, 0, Object.freeze([100001, 0, 0])));
});
