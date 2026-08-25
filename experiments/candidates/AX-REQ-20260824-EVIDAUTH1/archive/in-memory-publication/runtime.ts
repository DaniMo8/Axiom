import { createHash, timingSafeEqual } from "node:crypto";

const HASH = /^[a-f0-9]{64}$/u;
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const CONTRACT = /^AX-[A-Z]{3}-\d{3}$/u;
const ACTOR = /^local:[a-z0-9][a-z0-9._-]{0,63}$/u;
const KINDS = Object.freeze({
    "assertion-review": Object.freeze({ role: "engine-reviewer", format: "AXCAPASSERTREVIEW1" }),
    "accessibility-waiver": Object.freeze({ role: "admin", format: "AXCAPA11YWAIVER1" })
});
const REFERENCE_KEYS = Object.freeze(["template", "generator", "assertionMap", "recommendation", "recoveryAudit",
    "searchManifest", "searchReceipt"]);
const ceremonies = new WeakMap();

function exact(value, keys, label, frozen = true) {
    if (value === null || typeof value !== "object" || Array.isArray(value) || frozen && !Object.isFrozen(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new TypeError(`${label} is invalid`);
}
function iso(value, label) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(value)
        || !Number.isFinite(Date.parse(value))) throw new TypeError(`${label} is invalid`);
    return value;
}
function canonical(value) { return Buffer.from(`${JSON.stringify(value, null, 2)}\n`); }
function digest(value) { return createHash("sha256").update(value).digest("hex"); }
function sameHash(left, right) {
    const a = Buffer.from(left, "hex"), b = Buffer.from(right, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
}
function validateReference(value, label) {
    exact(value, ["path", "sha256"], label);
    if (typeof value.path !== "string" || value.path.length < 1 || value.path.includes("\\") || value.path.startsWith("/")
        || value.path.split("/").includes("..") || !HASH.test(value.sha256)) throw new RangeError(`${label} is invalid`);
}
function validateSession(session, csrfToken, nowValue, requiredRole) {
    exact(session, ["format", "sessionId", "actorId", "roles", "issuedAt", "expiresAt", "reauthenticatedAt", "csrfHash"], "session");
    const now = Date.parse(iso(nowValue, "authorization time")), issued = Date.parse(iso(session.issuedAt, "session issue time")),
    expires = Date.parse(iso(session.expiresAt, "session expiry")), reauthenticated = Date.parse(iso(session.reauthenticatedAt,
        "session reauthentication time"));
    if (session.format !== "AXCAPSESSION1" || !UUID7.test(session.sessionId) || !ACTOR.test(session.actorId)
        || !Array.isArray(session.roles) || !Object.isFrozen(session.roles) || session.roles.length < 1
        || session.roles.some((role, index) => typeof role !== "string" || index > 0 && session.roles[index - 1].localeCompare(role, "en") >= 0)
        || !session.roles.includes(requiredRole) || !HASH.test(session.csrfHash) || issued > now || expires <= now
        || reauthenticated > now || reauthenticated < issued || now - reauthenticated > 300000
        || typeof csrfToken !== "string" || csrfToken.length < 32 || csrfToken.length > 256
        || !sameHash(digest(csrfToken), session.csrfHash))
        throw new Error("authenticated local authorization session is invalid, expired, or lacks its dedicated role");
}

/** AX-TOOL-CAP-031 */
export function createExplicitEvidenceAuthorizationCeremony() {
    const ceremony = Object.freeze({ assurance: "local-development", portable: false });
    ceremonies.set(ceremony, { consumedSessions: new Set(), consumedSubjects: new Set(), actors: new Map() });
    return ceremony;
}

/** Authorizes exactly one assertion attribution review or one headless accessibility N/A waiver. */
export function authorizeExplicitEvidenceRecovery(ceremony, session, context, attempt, nowValue) {
    const state = ceremonies.get(ceremony);
    if (state === undefined) throw new TypeError("authorization ceremony is foreign");
    exact(context, ["format", "affectedContractIds", "references", "excludedActors"], "authorization context");
    exact(attempt, ["format", "kind", "csrfToken", "rationale"], "authorization attempt");
    const policy = KINDS[attempt.kind];
    if (context.format !== "AXCAPEVIDAUTHCTX1" || attempt.format !== "AXCAPEVIDAUTHATTEMPT1" || policy === undefined)
        throw new RangeError("authorization kind or context is invalid");
    validateSession(session, attempt.csrfToken, nowValue, policy.role);
    exact(context.references, REFERENCE_KEYS, "authorization references");
    for (const key of REFERENCE_KEYS) validateReference(context.references[key], `${key} reference`);
    if (!Array.isArray(context.affectedContractIds) || !Object.isFrozen(context.affectedContractIds)
        || context.affectedContractIds.length < 1 || context.affectedContractIds.length > 256
        || context.affectedContractIds.some((id, index) => !CONTRACT.test(id)
            || index > 0 && context.affectedContractIds[index - 1].localeCompare(id, "en") >= 0))
        throw new RangeError("affected capability identity is invalid");
    exact(context.excludedActors, ["formatter", "preparer", "gateActors", "publisher"], "excluded actors");
    const excluded = [context.excludedActors.formatter, context.excludedActors.preparer, context.excludedActors.publisher,
        ...context.excludedActors.gateActors];
    if (!Array.isArray(context.excludedActors.gateActors) || !Object.isFrozen(context.excludedActors.gateActors)
        || context.excludedActors.gateActors.length > 256
        || excluded.some(actor => typeof actor !== "string" || actor.length < 1 || actor.length > 128)
        || excluded.includes(session.actorId))
        throw new Error("reviewer must be distinct from formatter, preparer, gate, and publisher actors");
    if (typeof attempt.rationale !== "string" || attempt.rationale.trim() !== attempt.rationale || attempt.rationale.length < 40
        || attempt.rationale.length > 2000) throw new RangeError("authorization rationale is invalid");
    if (state.consumedSessions.has(session.sessionId)) throw new Error("authorization session was already consumed");
    const subject = digest(canonical({ kind: attempt.kind, affectedContractIds: context.affectedContractIds,
        references: context.references }));
    if (state.consumedSubjects.has(subject)) throw new Error("authorization subject was already decided");
    for (const [kind, actorId] of state.actors)
        if (kind !== attempt.kind && actorId === session.actorId) throw new Error("assertion review and accessibility waiver require separate actors");
    state.consumedSessions.add(session.sessionId);
    state.consumedSubjects.add(subject);
    state.actors.set(attempt.kind, session.actorId);
    const common = { format: policy.format, decision: "approved", scope: attempt.kind === "assertion-review"
        ? "supporting-assertion-attribution-only" : "headless-accessibility-not-applicable-only",
    affectedContractIds: context.affectedContractIds, references: context.references,
    reviewer: Object.freeze({ actorId: session.actorId, role: policy.role, sessionId: session.sessionId,
        assurance: "local-development", authentication: "authenticated-local-session", portable: false }),
    authorizedAt: nowValue, expiresAt: session.expiresAt,
    oneUseSubjectSha256: subject, rationale: attempt.rationale,
    limitations: Object.freeze({ auditEligibilityGranted: false, capabilityApprovalGranted: false, publicationAuthorized: false }) };
    if (attempt.kind === "assertion-review") return Object.freeze({ ...common, accessibilityWaiverGranted: false });
    return Object.freeze({ ...common, applicability: "not-applicable-headless-no-user-interface", assertionReviewGranted: false });
}
