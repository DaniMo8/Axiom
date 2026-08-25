import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("accessibility certification passes only its named browser and emulation profile", async () => {
    const report = JSON.parse(await readFile("Documentation/ACCESSIBILITY_CERTIFICATION.json", "utf8")) as {
        complete: boolean;
        certifiedProfile: {
            status: string;
            inputScope: string;
            bodyScrollWidthCssPx: number;
            documentScrollWidthCssPx: number;
            visibleUnlabeledControlCount: number;
            visibleUndersizedTouchTargetCount: number;
            limitations: readonly string[];
        };
        externalTargets: Record<string, string>;
        implementation: Record<string, string>;
    };
    assert.equal(report.complete, true);
    assert.equal(report.certifiedProfile.status, "pass");
    assert.match(report.certifiedProfile.inputScope, /emulated pointer\/touch and synthetic Gamepad API/u);
    assert.equal(report.certifiedProfile.bodyScrollWidthCssPx, 320);
    assert.equal(report.certifiedProfile.documentScrollWidthCssPx, 320);
    assert.equal(report.certifiedProfile.visibleUnlabeledControlCount, 0);
    assert.equal(report.certifiedProfile.visibleUndersizedTouchTargetCount, 0);
    assert.equal(report.certifiedProfile.limitations.length, 2);
    assert.ok(Object.values(report.externalTargets).every(value => value === "pending-external-target"));
    for (const key of ["keyboardRouting", "reducedMotion", "touchSemanticAction", "gamepadSemanticCapture", "reflow200Percent"])
        assert.match(report.implementation[key]!, /^pass/u);
});
test("reduced motion and coarse pointers receive global bounded interaction CSS", async () => {
    const css = await readFile("styles.css", "utf8");
    assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\s*\*,\*::before,\*::after/u);
    assert.match(css, /animation-duration:\.01ms!important/u);
    assert.match(css, /transition-duration:\.01ms!important/u);
    assert.match(css, /@media\(pointer:coarse\)/u);
    assert.match(css, /\.viewport-transform-gizmo button\{width:44px;height:44px\}/u);
});
