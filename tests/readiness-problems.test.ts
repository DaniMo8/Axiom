import assert from "node:assert/strict";
import test from "node:test";
import { composeCapabilityReadinessProblems } from "../src/app/readiness-problems.ts";
test("AX-APP-284 converts typed capability findings into deep-linked Problems", () => {
    const report = Object.freeze({ ready: false, resolvedProviderCount: 0, findings: Object.freeze([Object.freeze({
                code: "unknown-authority" as const, providerId: "provider.player", authority: "missing.authority",
                capability: "controller", message: "Authority is unavailable",
            })]) });
    assert.equal(composeCapabilityReadinessProblems(report, "fps")[0]!.fixActionId, "workspace.assets");
});
