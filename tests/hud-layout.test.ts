import assert from "node:assert/strict";
import test from "node:test";
import { compileHudLayout, copyHudLayout, destroyHudLayout, resolveHudDirectionalFocus } from "../src/ui/hud-layout.ts";
const widget = Object.freeze({ id: "1".repeat(32), anchorX: .05, anchorY: .1, width: .3, height: .08,
    focusOrder: 0, localizationKey: "hud.health", localizedLabel: "Health" });
test("AX-UI-004..006 own responsive, focus and localized HUD layout", () => {
    const owner = compileHudLayout(Object.freeze([widget])), copy = copyHudLayout(owner);
    assert.deepEqual(copy, [{ ...widget, role: "status" }]);
    assert.ok(Object.isFrozen(copy[0]));
    destroyHudLayout(owner);
    assert.equal(owner.closed, true);
    assert.throws(() => copyHudLayout(owner), /closed/u);
});
test("AX-UI-004 rejects duplicate focus and invalid responsive bounds", () => {
    assert.throws(() => compileHudLayout(Object.freeze([
        widget, Object.freeze({ ...widget, id: "2".repeat(32), localizationKey: "hud.mana" })
    ])), /invalid/u);
    assert.throws(() => compileHudLayout(Object.freeze([Object.freeze({ ...widget, width: 0 })])), /invalid/u);
});
test("AX-UI-007 resolves deterministic directional focus across accessible widget roles", () => {
    const owner = compileHudLayout(Object.freeze([
        Object.freeze({ ...widget, role: "menu" as const }), Object.freeze({ ...widget, id: "2".repeat(32), anchorX: .6,
            focusOrder: 1, localizationKey: "hud.inventory", localizedLabel: "Inventory", role: "inventory" as const })
    ]));
    assert.equal(resolveHudDirectionalFocus(owner, widget.id, "right"), "2".repeat(32));
    assert.equal(resolveHudDirectionalFocus(owner, "2".repeat(32), "right"), null);
    destroyHudLayout(owner);
});
