import assert from "node:assert/strict";
import test from "node:test";
import { createPrefabUnitPlayOwner, destroyPrefabUnitPlayOwner } from "../src/gameplay/prefab-unit-play-owner.ts";
test("AX-PLY-022/023 own and instantiate generic unit prefabs", () => {
    const owner = createPrefabUnitPlayOwner(Object
        .freeze(["prefab.instance"])), entityId = "019b86c7-4100-7000-8000-000000000004", receipt = owner.instantiate(entityId);
    assert.deepEqual(receipt, Object.freeze({ entityCount: 1, entityId }));
    destroyPrefabUnitPlayOwner(owner);
    assert.equal(owner.closed, true);
});
