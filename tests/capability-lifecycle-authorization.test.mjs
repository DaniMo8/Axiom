import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { authorizeCapabilityLifecycleAction } from "../tools/capability-lifecycle-authorization.mjs";
const token = "csrf-token-with-at-least-thirty-two-characters", requestId = "AX-REQ-20260824-AUTH1", projectId = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f";
function session(actorId = "reviewer", roles = ["engine-reviewer"], reauthenticatedAt = "2026-08-24T00:09:00Z") {
    return Object.freeze({ format: "AXCAPSESSION1", sessionId: "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", actorId,
        roles: Object.freeze(roles), issuedAt: "2026-08-24T00:00:00Z", expiresAt: "2026-08-24T01:00:00Z", reauthenticatedAt,
        csrfHash: createHash("sha256").update(token).digest("hex") });
}
function context(overrides = {}) {
    return Object.freeze({ format: "AXCAPAUTHCTX1", requestId, state: "verified",
        requestedByActorId: "agent-author", sequence: 4, evidenceHash: "a".repeat(64), risk: "medium", published: false,
        publicationInterrupted: false,
        projectId: null, projectWritable: false, ...overrides });
}
function attempt(action, overrides = {}) {
    const value = context();
    return Object.freeze({ format: "AXCAPATTEMPT1", action,
        requestId, expectedSequence: value.sequence, expectedEvidenceHash: value.evidenceHash, projectId: value.projectId,
        csrfToken: token, ...overrides });
}
test("AX-TOOL-CAP-021 authorizes independent exact evidence-fenced approval", () => {
    const result = authorizeCapabilityLifecycleAction(session(), context(), attempt("approve"), "2026-08-24T00:10:00Z");
    assert.equal(result.allowed, true);
    assert.equal(result.actorId, "reviewer");
    assert.equal(result.evidenceHash, "a".repeat(64));
});
test("AX-TOOL-CAP-021 rejects self approval, stale evidence, CSRF, role and expired sessions", () => {
    assert.equal(authorizeCapabilityLifecycleAction(session("agent-author"), context(), attempt("approve"), "2026-08-24T00:10:00Z").allowed, false);
    assert.throws(() => authorizeCapabilityLifecycleAction(session(),
    context(), attempt("approve", { expectedSequence: 3 }), "2026-08-24T00:10:00Z"), /stale|mismatched/u);
    assert.throws(() =>
    authorizeCapabilityLifecycleAction(session(), context(), attempt("approve", { csrfToken: "x".repeat(32) }), "2026-08-24T00:10:00Z"), /CSRF/u);
    assert.equal(authorizeCapabilityLifecycleAction(session("creator", ["creator"]), context(), attempt("approve"), "2026-08-24T00:10:00Z").allowed, false);
    assert.throws(() => authorizeCapabilityLifecycleAction(session(), context(), attempt("approve"), "2026-08-24T02:00:00Z"), /expired/u);
});
test("AX-TOOL-CAP-021 requires publication, writable project and fresh auth for adoption", () => {
    const adoptedContext = context({ state: "approved", published: true, projectId, projectWritable:
    true, risk: "high" }), adoptedAttempt = attempt("adopt", { expectedSequence: 4, expectedEvidenceHash: "a".repeat(64), projectId });
    assert.equal(authorizeCapabilityLifecycleAction(session("owner",
    ["project-owner"], "2026-08-24T00:00:00Z"), adoptedContext, adoptedAttempt, "2026-08-24T00:10:00Z").requiresReauth, true);
    assert.equal(authorizeCapabilityLifecycleAction(session("owner", ["project-owner"]), adoptedContext, adoptedAttempt, "2026-08-24T00:10:00Z").allowed, true);
    assert.equal(authorizeCapabilityLifecycleAction(session("owner", ["project-owner"]),
    context({ state: "approved", published: false, projectId, projectWritable: true }), adoptedAttempt, "2026-08-24T00:10:00Z").allowed, false);
    const recoveryContext = context({ state:
    "approved", publicationInterrupted: true }), recoveryAttempt = attempt("recover", { expectedSequence: 4, expectedEvidenceHash: "a".repeat(64) });
    assert.equal(authorizeCapabilityLifecycleAction(session("publisher",
    ["publisher"]), recoveryContext, recoveryAttempt, "2026-08-24T00:10:00Z").allowed, true);
});
