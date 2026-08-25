import assert from "node:assert/strict";
import test from "node:test";
import { createCoreRuntimeComponentFactories } from "../src/gameplay/core-runtime-component-factories.ts";
import { createNavigationPlayOwner, destroyNavigationPlayOwner } from "../src/gameplay/navigation-play-owner.ts";
import { materializeTemplateComponents } from "../src/project/template-component-materializer.ts";
test("AX-PLY-007/008 own validated component-authored navigation topology", () => {
    const report = materializeTemplateComponents("a".repeat(32), Object.freeze(["ai.navigation-agent",
        "navigation.surface"]), createCoreRuntimeComponentFactories()), owner = createNavigationPlayOwner(report.components);
    assert.deepEqual(owner.capabilities, ["navigation.patrol", "navigation.terrain"]);
    destroyNavigationPlayOwner(owner);
    assert.equal(owner.closed, true);
    assert.deepEqual(owner.capabilities, []);
});
