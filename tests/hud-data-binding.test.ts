import assert from "node:assert/strict";
import test from "node:test";
import { compileHudDataBindings, destroyHudDataBindings, evaluateHudDataBindings } from "../src/ui/hud-data-binding.ts";
const binding = "10000000000000000000000000000000", owner = "20000000000000000000000000000000";
const definition = "30000000000000000000000000000000", widget = "40000000000000000000000000000000";
test("AX-UI-001–003 compile and evaluate typed HUD progress", () => {
    const bindings = compileHudDataBindings(Object.freeze([Object.freeze({ id: binding, ownerId: owner, definitionId: definition,
            widgetId: widget, presentation: "progress" as const, minimum: 0, maximum: 100 })]));
    const result = evaluateHudDataBindings(bindings, Object.freeze({ [owner]: Object.freeze({ [definition]: 25 }) }));
    assert.deepEqual(result.updates, [{ widgetId: widget, presentation: "progress", value: .25 }]);
    destroyHudDataBindings(bindings);
    destroyHudDataBindings(bindings);
    assert.equal(bindings.closed, true);
});
test("AX-UI-002 returns typed problems instead of guessing", () => {
    const bindings = compileHudDataBindings(Object.freeze([Object.freeze({ id: binding, ownerId: owner, definitionId: definition,
            widgetId: widget, presentation: "visible" as const, minimum: null, maximum: null })]));
    const result = evaluateHudDataBindings(bindings, Object.freeze({ [owner]: Object.freeze({ [definition]: 1 }) }));
    assert.equal(result.updates.length, 0);
    assert.equal(result.problems.length, 1);
    destroyHudDataBindings(bindings);
});
