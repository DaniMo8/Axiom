import assert from "node:assert/strict";
import test from "node:test";
import { materializeTemplateComponents } from "../src/project/template-component-materializer.ts";
test("AX-TPL-003 materializes only real registered component factories", () => {
    const factory = Object.freeze(() => Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }));
    const report = materializeTemplateComponents("a"
        .repeat(32), Object.freeze(["world.identity", "combat.weapon"]), Object.freeze([Object.freeze({ componentType: "world.identity", factory })]));
    assert.equal(report.ready, false);
    assert.deepEqual(report.missingComponentTypes, ["combat.weapon"]);
    assert.equal(report.components[0]!.kind, "world.identity");
});
