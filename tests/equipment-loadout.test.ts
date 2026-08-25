import assert from "node:assert/strict";
import test from "node:test";
import { createEquipmentLoadout, destroyEquipmentLoadout, readEquipmentLoadoutSnapshot, setEquipmentSlot } from "../src/game-data/equipment-loadout.ts";
const sword = "a0000000000000000000000000000001", shield = "b0000000000000000000000000000002";
test("AX-DAT-017–020 equip inventory items and atomically clear symmetric conflicts", () => {
    const owner = createEquipmentLoadout(Object.freeze([
        Object.freeze({ id: "hand.left", accepts: Object.freeze([shield]), conflicts: Object.freeze(["hand.two"]) }),
        Object.freeze({ id: "hand.right", accepts: Object.freeze([sword]), conflicts: Object.freeze(["hand.two"]) }),
        Object.freeze({ id: "hand.two", accepts: Object.freeze([sword]), conflicts: Object.freeze(["hand.left", "hand.right"]) }),
    ]));
    setEquipmentSlot(owner, "hand.left", shield, 1);
    setEquipmentSlot(owner, "hand.right", sword, 1);
    setEquipmentSlot(owner, "hand.two", sword, 1);
    assert.deepEqual(readEquipmentLoadoutSnapshot(owner).slots, { "hand.left": null, "hand.right": null, "hand.two": sword });
    assert.throws(() => setEquipmentSlot(owner, "hand.left", shield, 0), /assignment/u);
    destroyEquipmentLoadout(owner);
    assert.equal(owner.closed, true);
});
