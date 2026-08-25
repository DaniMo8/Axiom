import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { authorizeExplicitEvidenceRecovery, createExplicitEvidenceAuthorizationCeremony }
from "../src/tooling/explicit-evidence-local-authorization.ts";

const csrf = "csrf-token-with-at-least-thirty-two-characters";
const ids = Object.freeze(["AX-ADB-068", "AX-AST-135"]);
const references = Object.freeze(Object.fromEntries(["template", "generator", "assertionMap", "recommendation", "recoveryAudit",
    "searchManifest", "searchReceipt"].map((name, index) => [name, Object.freeze({ path: `${name}.json`, sha256: String(index + 1).repeat(64) })])));
const excludedActors = Object.freeze({ formatter: "axiom-rewrite-agent", preparer: "local:recovery-preparer",
    gateActors: Object.freeze(["local:gate-runner"]), publisher: "local:publisher" });
const context = Object.freeze({ format: "AXCAPEVIDAUTHCTX1", affectedContractIds: ids, references, excludedActors });
function session(actorId, role, id) {
    return Object.freeze({ format: "AXCAPSESSION1", sessionId: id, actorId, roles: Object.freeze([role]),
        issuedAt: "2026-08-24T06:00:00Z", expiresAt: "2026-08-24T07:00:00Z", reauthenticatedAt: "2026-08-24T06:25:00Z",
        csrfHash: createHash("sha256").update(csrf).digest("hex") });
}
function attempt(kind) { return Object.freeze({ format: "AXCAPEVIDAUTHATTEMPT1", kind, csrfToken: csrf,
    rationale: "Independent inspection binds every exact authority and grants only the explicitly scoped local decision." }); }

test("local evidence ceremony issues separate non-portable assertion and accessibility receipts", () => {
    const ceremony = createExplicitEvidenceAuthorizationCeremony();
    const review = authorizeExplicitEvidenceRecovery(ceremony,
    session("local:map-reviewer", "engine-reviewer", "019c5d94-8661-7c34-8b45-5508b52c67ec"), context,
    attempt("assertion-review"), "2026-08-24T06:27:00Z");
    const waiver = authorizeExplicitEvidenceRecovery(ceremony,
    session("local:a11y-reviewer", "admin", "019c5d94-8662-7c34-8b45-5508b52c67ec"), context,
    attempt("accessibility-waiver"), "2026-08-24T06:28:00Z");
    assert.equal(review.format, "AXCAPASSERTREVIEW1");
    assert.equal(review.accessibilityWaiverGranted, false);
    assert.equal(waiver.format, "AXCAPA11YWAIVER1");
    assert.equal(waiver.applicability, "not-applicable-headless-no-user-interface");
    assert.equal(review.reviewer.assurance, "local-development");
    assert.equal(review.reviewer.authentication, "authenticated-local-session");
    assert.equal(waiver.reviewer.portable, false);
    assert.notEqual(review.reviewer.actorId, waiver.reviewer.actorId);
});

test("local evidence ceremony rejects replay, stale sessions, wrong roles, and conflicted actors", () => {
    const ceremony = createExplicitEvidenceAuthorizationCeremony(), reviewer =
    session("local:map-reviewer", "engine-reviewer", "019c5d94-8661-7c34-8b45-5508b52c67ec");
    authorizeExplicitEvidenceRecovery(ceremony, reviewer, context, attempt("assertion-review"), "2026-08-24T06:27:00Z");
    assert.throws(() => authorizeExplicitEvidenceRecovery(ceremony, reviewer, context, attempt("assertion-review"),
    "2026-08-24T06:28:00Z"), /consumed/u);
    assert.throws(() => authorizeExplicitEvidenceRecovery(createExplicitEvidenceAuthorizationCeremony(),
    session("local:late", "engine-reviewer", "019c5d94-8663-7c34-8b45-5508b52c67ec"), context,
    attempt("assertion-review"), "2026-08-24T07:00:00Z"), /expired/u);
    assert.throws(() => authorizeExplicitEvidenceRecovery(createExplicitEvidenceAuthorizationCeremony(),
    session("local:wrong", "admin", "019c5d94-8664-7c34-8b45-5508b52c67ec"), context,
    attempt("assertion-review"), "2026-08-24T06:27:00Z"), /role/u);
    assert.throws(() => authorizeExplicitEvidenceRecovery(createExplicitEvidenceAuthorizationCeremony(),
    session("local:csrf", "engine-reviewer", "019c5d94-8667-7c34-8b45-5508b52c67ec"), context,
    Object.freeze({ ...attempt("assertion-review"), csrfToken: "wrong-token-with-at-least-thirty-two-characters" }),
    "2026-08-24T06:27:00Z"), /session/u);
    assert.throws(() => authorizeExplicitEvidenceRecovery(createExplicitEvidenceAuthorizationCeremony(),
    session("local:publisher", "engine-reviewer", "019c5d94-8665-7c34-8b45-5508b52c67ec"), context,
    attempt("assertion-review"), "2026-08-24T06:27:00Z"), /distinct/u);
});

test("local evidence ceremony requires different actors and exact reference/identity fences", () => {
    const ceremony = createExplicitEvidenceAuthorizationCeremony(), actor = "local:reviewer";
    authorizeExplicitEvidenceRecovery(ceremony,
    session(actor, "engine-reviewer", "019c5d94-8661-7c34-8b45-5508b52c67ec"), context,
    attempt("assertion-review"), "2026-08-24T06:27:00Z");
    assert.throws(() => authorizeExplicitEvidenceRecovery(ceremony,
    session(actor, "admin", "019c5d94-8662-7c34-8b45-5508b52c67ec"), context,
    attempt("accessibility-waiver"), "2026-08-24T06:28:00Z"), /separate actors/u);
    const stale = Object.freeze({ ...context, references: Object.freeze({ ...references,
        assertionMap: Object.freeze({ path: "assertionMap.json", sha256: "not-a-hash" }) }) });
    assert.throws(() => authorizeExplicitEvidenceRecovery(createExplicitEvidenceAuthorizationCeremony(),
    session("local:fresh", "engine-reviewer", "019c5d94-8666-7c34-8b45-5508b52c67ec"), stale,
    attempt("assertion-review"), "2026-08-24T06:27:00Z"), /reference/u);
});
