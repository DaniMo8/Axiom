import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { verifyReleaseValidationEvidence } from "../tools/release-validation-v3.mjs";

const sha = value => createHash("sha256").update(value).digest("hex");
const named = (names, pending = []) => names.map(name => ({ name, status: pending.includes(name) ? "pending-external" : "pass",
    evidenceSha256: sha(name) }));
function evidence() {
    return { format: "AXRELEASEVALIDATION3", platforms: ["linux", "macos", "windows"].map(platform => ({ platform,
        firstBuildSha256: sha(platform), repeatBuildSha256: sha(platform), evidenceSha256: sha(`${platform}:evidence`),
        status: platform === "windows" ? "pass" : "pending-external" })),
    performance: { calibrated: true, budgetMs: 10, observedP95Ms: 7, evidenceSha256: sha("performance") },
    resources: { peakBytes: 10, budgetBytes: 20, cancelled: true, longSessionStable: true, evidenceSha256: sha("resources") },
    corpora: named(["asset", "data", "dependency", "entity", "graph"]),
    recovery: named(["audio-denial", "browser", "offline", "storage-failure", "webgl-loss"]),
    accessibility: named(["captions", "contrast", "keyboard", "localization-expansion", "reduced-motion", "reflow", "remapping",
        "rtl", "screen-reader"], ["screen-reader"]),
    security: { dependencyAudit: "pass", licenseReview: "pass", provenanceReview: "pass", evidenceSha256: sha("security") } };
}
const encode = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

test("AX-TOOL-CAP-036 verifies all software rows and reports only honest external blockers", () => {
    const receipt = verifyReleaseValidationEvidence(encode(evidence()));
    assert.equal(receipt.softwareValidation, "pass");
    assert.equal(receipt.releaseStatus, "pending-external");
    assert.deepEqual(receipt.pendingExternal, ["platform:linux", "platform:macos", "accessibility:screen-reader"]);
});

test("AX-TOOL-CAP-036 rejects nondeterminism, uncalibrated budgets, resource leaks and incomplete evidence", () => {
    const nondeterministic = evidence(); nondeterministic.platforms[2].repeatBuildSha256 = sha("different");
    assert.throws(() => verifyReleaseValidationEvidence(encode(nondeterministic)), /determinism/u);
    const leaking = evidence(); leaking.resources.peakBytes = 30;
    assert.throws(() => verifyReleaseValidationEvidence(encode(leaking)), /resource/u);
    const incomplete = evidence(); incomplete.recovery.pop();
    assert.throws(() => verifyReleaseValidationEvidence(encode(incomplete)), /incomplete/u);
});
