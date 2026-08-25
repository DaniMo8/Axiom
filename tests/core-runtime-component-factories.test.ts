import assert from "node:assert/strict";
import test from "node:test";
import { createCoreRuntimeComponentFactories } from "../src/gameplay/core-runtime-component-factories.ts";
import { materializeTemplateComponents } from "../src/project/template-component-materializer.ts";
test("AX-TPL-004 provides canonical generic controller/navigation/combat component factories", () => {
    const factories = createCoreRuntimeComponentFactories(), types = factories.map(value => value.componentType);
    assert.deepEqual(types, [...types].sort());
    assert.equal(new Set(types).size, types.length);
    const report = materializeTemplateComponents("a".repeat(32), Object.freeze(["camera.first-person", "combat.damageable",
        "combat.weapon", "input.semantic-controller", "physics.character-controller"]), factories);
    assert.equal(report.ready, true);
    assert.deepEqual(report.components.map(value =>
    value.kind), ["camera.first-person", "combat.damageable", "combat.weapon", "input.semantic-controller", "physics.character-controller"]);
});
