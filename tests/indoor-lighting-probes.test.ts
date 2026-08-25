import assert from "node:assert/strict";
import test from "node:test";
import { composeIndoorLightingProbes } from "../src/generation/indoor-lighting-probes.ts";
const snapshot = Object.freeze({ planHash: 12, rooms: Object.freeze([
        Object.freeze({ provenance: "room.0", archetypeId: "room.standard", prefabId: "a",
            translation: Object.freeze([0, 0, 0] as const), orientation: 0, room: 0, capabilities: 0 }),
        Object.freeze({ provenance: "room.1", archetypeId: "room.standard", prefabId: "a",
            translation: Object.freeze([8, 4, 0] as const), orientation: 0, room: 1, capabilities: 0 })
    ]), portals: Object.freeze([
        Object.freeze({ from: 0, to: 1, open: true, vertices: Object.freeze([]) }),
        Object.freeze({ from: 1, to: 0, open: true, vertices: Object.freeze([]) })
    ]), navigation: Object.freeze([Object.freeze({ from: 0, to: 1, requiredKey: -1, cost: 4 })]),
    roomBounds: new Float64Array([-4, -2, -4, 4, 2, 4, 4, 2, -4, 12, 6, 4]), conflicts: Object.freeze([]) });
test("AX-GEN-030 places deterministic bounded room lighting probes", () => {
    const probes = composeIndoorLightingProbes(snapshot);
    assert.equal(probes.length, 2);
    assert.deepEqual(probes.map(probe => probe.id), ["probe.room.0", "probe.room.1"]);
    assert.deepEqual(probes[0]!.position, [0, 1, 0]);
    assert.equal(probes[0]!.portalDegree, 1);
    assert.deepEqual(probes[1]!.position, [8, 5, 0]);
    assert.equal(probes[1]!.floorMillimetres, 4000);
    snapshot.roomBounds[0] = 99;
    assert.deepEqual(probes[0]!.position, [0, 1, 0]);
});
