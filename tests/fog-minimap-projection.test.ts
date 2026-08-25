import assert from "node:assert/strict";
import test from "node:test";
import { projectFogVisibilityGrid, projectMinimapContacts } from "../src/render/fog-minimap-projection.ts";
const bounds = Object.freeze({ minimumX: 0, minimumZ: 0, maximumX: 4,
    maximumZ: 4 }), empty = Object.freeze([0, 0, 0, 0]), observer = Object.freeze({ entityId: "10000000000000000000000000000001", x: 1, z: 1, radius: 2 });
test("AX-FOG-001 reveals inclusive cell centres and persists explored decay", () => {
    const visible = projectFogVisibilityGrid(2, 2, bounds, empty, Object.freeze([observer]));
    assert.deepEqual(visible.cells, [2, 2, 2, 0]);
    assert.equal(visible.visibleCount, 3);
    assert.equal(visible.exploredCount, 3);
    const decayed = projectFogVisibilityGrid(2, 2, bounds, visible.cells, Object.freeze([]));
    assert.deepEqual(decayed.cells, [1, 1, 1, 0]);
    assert.equal(decayed.visibleCount, 0);
    assert.equal(decayed.exploredCount, 3);
});
test("AX-FOG-002 omits unseen contacts and projects visible/always-visible contacts", () => {
    const grid = projectFogVisibilityGrid(2, 2, bounds, empty, Object.freeze([observer])), contacts = Object.freeze([
        Object.freeze({ entityId: "20000000000000000000000000000001", x: 0, z: 0, kind: "unit.friend", alwaysVisible: false }),
        Object.freeze({ entityId: "20000000000000000000000000000002", x: 4, z: 4, kind: "unit.enemy", alwaysVisible: false }),
        Object.freeze({ entityId: "20000000000000000000000000000003", x: 4, z: 4, kind: "objective.primary", alwaysVisible: true }),
    ]), projected = projectMinimapContacts(grid, contacts);
    assert.deepEqual(projected.map(value => [value.entityId, value.u, value.v, value.visibility]), [
        [contacts[0]!.entityId, 0, 0, "visible"], [contacts[2]!.entityId, 1, 1, "explored"],
    ]);
    assert.ok(Object.isFrozen(projected) && projected.every(Object.isFrozen));
});
test("AX-FOG-001/002 are deterministic and retain no caller arrays", () => {
    const first = projectFogVisibilityGrid(2,
    2, bounds, empty, Object.freeze([observer])), second = projectFogVisibilityGrid(2, 2, bounds, empty, Object.freeze([observer]));
    assert.deepEqual(first, second);
    assert.notEqual(first.cells, empty);
    assert.ok(Object.isFrozen(first) && Object.isFrozen(first.cells) && Object.isFrozen(first.bounds));
    assert.deepEqual(empty, [0, 0, 0, 0]);
});
test("AX-FOG-001 rejects malformed states, ownership and observer order", () => {
    assert.throws(() => projectFogVisibilityGrid(2, 2, bounds, [0, 0, 0, 0], Object.freeze([])), RangeError);
    assert.throws(() => projectFogVisibilityGrid(2, 2, bounds, Object.freeze([0, 0, 3, 0]), Object.freeze([])), RangeError);
    const observers = Object.freeze([Object.freeze({ ...observer, entityId: "20000000000000000000000000000001" }), observer]);
    assert.throws(() => projectFogVisibilityGrid(2, 2, bounds, empty, observers), RangeError);
    assert.throws(() => projectFogVisibilityGrid(2, 2, Object.freeze({ ...bounds, maximumX: 0 }), empty, Object.freeze([])), RangeError);
});
test("AX-FOG-002 validates projection counts and contact order", () => {
    const grid = projectFogVisibilityGrid(2, 2, bounds, empty, Object.freeze([])), bad = Object.freeze({ ...grid, exploredCount: 1 });
    assert.throws(() => projectMinimapContacts(bad, Object.freeze([])), /counts/u);
    const contacts = Object.freeze([
        Object.freeze({ entityId: "20000000000000000000000000000002", x: 1, z: 1, kind: "unit.a", alwaysVisible: true }),
        Object.freeze({ entityId: "20000000000000000000000000000001", x: 1, z: 1, kind: "unit.b", alwaysVisible: true }),
    ]);
    assert.throws(() => projectMinimapContacts(grid, contacts), RangeError);
});
