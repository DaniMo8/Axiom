import assert from "node:assert/strict";
import test from "node:test";
import { createPlayControllerOwner,
destroyPlayControllerOwner, readPlayControllerSnapshot, stepPlayControllerOwner } from "../src/editor/play-controller-owner.ts";
import { createSemanticInputResolver, captureSemanticPhysical, destroySemanticInputResolver } from "../src/input/semantic-input-resolver.ts";
import { createPhysicsCharacterController, destroyPhysicsCharacterController } from "../src/physics/character-controller.ts";
const ids = ["10000000000000000000000000000001", "10000000000000000000000000000002",
    "10000000000000000000000000000003", "10000000000000000000000000000004"];
function fixture() {
    const resolver = createSemanticInputResolver(Object.freeze([
        Object.freeze({ id: ids[0]!, kind: "vec2" as const }), Object.freeze({ id: ids[1]!, kind: "vec2" as const }),
        Object.freeze({ id: ids[2]!, kind: "boolean" as const }), Object.freeze({ id: ids[3]!, kind: "boolean" as const }),
    ]), Object.freeze([
        Object.freeze({ actionId: ids[0]!, component: 0, physical: "move-x", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[0]!, component: 1, physical: "move-z", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[1]!, component: 0, physical: "look-x", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[1]!, component: 1, physical: "look-y", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[2]!, component: 0, physical: "jump", scale: 1, contextRank: 0 }),
        Object.freeze({ actionId: ids[3]!, component: 0, physical: "interact", scale: 1, contextRank: 0 }),
    ])), controller = createPhysicsCharacterController(0, 2, 0, .4, .8, .02, .7, .3, .2, 4), mapping = Object.freeze({
        moveOffset: 0, lookOffset: 2, jumpOffset: 4, interactOffset: 5, moveSpeed: 4, lookSensitivity: 2,
    }), owner = createPlayControllerOwner(resolver, controller, mapping, 0, 0, 10, 5, 1.4);
    return { resolver, controller, owner };
}
test("AX-PLY-001–003 resolve semantic movement/look into borrowed physics owner", () => {
    const value = fixture();
    captureSemanticPhysical(value.resolver, "move-x", 1);
    captureSemanticPhysical(value.resolver, "look-x", .5);
    const result = stepPlayControllerOwner(value.owner, 0, .25, new Float64Array(0), 0, false);
    assert.equal(result.x, 1);
    assert.equal(result.yaw, .25);
    assert.equal(result.generation, 1);
    assert.deepEqual(readPlayControllerSnapshot(value.owner), result);
    destroyPlayControllerOwner(value.owner);
    destroySemanticInputResolver(value.resolver);
    destroyPhysicsCharacterController(value.controller);
});
test("AX-PLY-002 pause is non-mutating and AX-PLY-004 preserves borrowed owners", () => {
    const value
    = fixture(), before = readPlayControllerSnapshot(value.owner), paused = stepPlayControllerOwner(value.owner, 0, .1, new Float64Array(0), 0, true);
    assert.deepEqual(paused, before);
    destroyPlayControllerOwner(value.owner);
    destroyPlayControllerOwner(value.owner);
    assert.equal(value.resolver.closed, false);
    assert.equal(value.controller.closed, false);
    assert.throws(() => readPlayControllerSnapshot(value.owner), TypeError);
    destroySemanticInputResolver(value.resolver);
    destroyPhysicsCharacterController(value.controller);
});
test("AX-PLY-002 rejects tick, delta and obstacles before mutation", () => {
    const value = fixture();
    assert.throws(() => stepPlayControllerOwner(value.owner, -1, .1, new Float64Array(0), 0, false), RangeError);
    assert.throws(() => stepPlayControllerOwner(value.owner, 0, .3, new Float64Array(0), 0, false), RangeError);
    assert.equal(value.owner.generation, 0);
    destroyPlayControllerOwner(value.owner);
    destroySemanticInputResolver(value.resolver);
    destroyPhysicsCharacterController(value.controller);
});
