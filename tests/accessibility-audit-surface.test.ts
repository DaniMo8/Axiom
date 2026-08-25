import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { destroyAccessibilityAuditBridge, installAccessibilityAuditBridge } from "../src/app/accessibility-audit.ts";
test("browser automation receives a callable structured accessibility audit", async () => {
    const [source, main] = await Promise.all([readFile("src/app/accessibility-audit.ts", "utf8"), readFile("src/app/main.ts", "utf8")]);
    for (const field of ["keyboardControlCount", "unlabeledControlIds", "undersizedTouchTargetIds", "statusCount",
        "touchActionAvailable", "gamepadApiAvailable", "reducedMotionRequested", "complete"])
        assert.match(source, new RegExp(field, "u"));
    assert.match(main, /axiomAccessibilityAudit/u);
    assert.match(main, /auditAccessibilitySurface\(document, navigator/u);
});
test("isolated browser worlds receive correlated accessibility audit receipts", () => {
    const root = new EventTarget() as unknown as Document;
    Object.assign(root, { querySelectorAll: () => [], querySelector: () => null, getElementById: () => null });
    let received: unknown;
    root.addEventListener("axiom:accessibility-audit-result", event => {
        received = (event as CustomEvent).detail;
    });
    const bridge = installAccessibilityAuditBridge(root, { getGamepads: () => [], maxTouchPoints: 0 }, () => true);
    root.dispatchEvent(new CustomEvent("axiom:accessibility-audit-request", { detail: { requestId: "browser-run-17" } }));
    assert.equal((received as {
        requestId: string;
    }).requestId, "browser-run-17");
    assert.equal((received as {
        report: {
            reducedMotionRequested: boolean;
        };
    }).report.reducedMotionRequested, true);
    assert.ok(Object.isFrozen(received));
    assert.ok(Object.isFrozen((received as {
        report: object;
    }).report));
    destroyAccessibilityAuditBridge(bridge);
    received = undefined;
    root.dispatchEvent(new CustomEvent("axiom:accessibility-audit-request", { detail: { requestId: "after-destroy" } }));
    assert.equal(received, undefined);
});
