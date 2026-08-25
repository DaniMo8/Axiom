import assert from "node:assert/strict";
import test from "node:test";
import { createComponentPlayOwner, destroyComponentPlayOwner } from "../src/gameplay/component-play-owner.ts";
import { createCoreRuntimeComponentFactories } from "../src/gameplay/core-runtime-component-factories.ts";
import { materializeTemplateComponents } from "../src/project/template-component-materializer.ts";
test("AX-PLY-005/006 consume records into live controller capabilities", () => {
    const report = materializeTemplateComponents("a".repeat(32), Object.freeze(["camera.first-person", "input.semantic-controller",
        "physics.character-controller"]), createCoreRuntimeComponentFactories()), owner = createComponentPlayOwner(report.components);
    assert.deepEqual(owner.capabilities, ["camera.first-person", "input.player", "physics.character"]);
    const receipt = owner.step(0, 1 / 60);
    assert.equal(receipt.tick, 0);
    assert.equal(receipt.generation, 1);
    destroyComponentPlayOwner(owner);
    assert.equal(owner.closed, true);
    assert.deepEqual(owner.capabilities, []);
});
test("AX-PLY-005 decouples semantic character ownership from first-person camera", () => {
    const report = materializeTemplateComponents("b".repeat(32), Object.freeze(["input.semantic-controller",
        "physics.character-controller"]), createCoreRuntimeComponentFactories()), owner = createComponentPlayOwner(report.components);
    assert.deepEqual(owner.capabilities, ["input.player", "physics.character"]);
    destroyComponentPlayOwner(owner);
});
