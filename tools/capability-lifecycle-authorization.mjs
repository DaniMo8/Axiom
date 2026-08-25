import { createHash, timingSafeEqual } from "node:crypto";
const REQUEST = /^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
SHA = /^[a-f0-9]{64}$/u, ROLES = new Set(["creator", "engine-reviewer", "publisher", "project-editor", "project-owner",
    "admin"]), ACTION_ROLES = Object.freeze({ approve: Object.freeze(["engine-reviewer", "admin"]), decline: Object.freeze(["engine-reviewer", "admin"]),
    publish: Object.freeze(["publisher", "admin"]), recover: Object.freeze(["publisher", "admin"]),
    adopt: Object.freeze(["project-editor", "project-owner", "admin"]) });
function exact(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value) || !Object.isFrozen(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new TypeError(`${label} is invalid`);
}
function iso(value, label) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(value)
        || !Number.isFinite(Date.parse(value)))
        throw new TypeError(`${label} is invalid`);
    return value;
}
function sameHash(left, right) {
    const a = Buffer.from(left, "hex"), b = Buffer.from(right, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
}
/** AX-TOOL-CAP-021 */
export function authorizeCapabilityLifecycleAction(session, context, attempt, nowValue) {
    exact(session, ["format", "sessionId", "actorId", "roles", "issuedAt", "expiresAt", "reauthenticatedAt", "csrfHash"], "session");
    exact(context, ["format", "requestId", "state", "requestedByActorId", "sequence", "evidenceHash", "risk",
        "published", "publicationInterrupted", "projectId", "projectWritable"], "lifecycle context");
    exact(attempt, ["format", "action", "requestId", "expectedSequence", "expectedEvidenceHash", "projectId", "csrfToken"], "attempt");
    const now = Date.parse(iso(nowValue, "authorization time")), issued = Date.parse(iso(session.issuedAt, "session issue time")),
    expires = Date.parse(iso(session.expiresAt, "session expiry")), reauth = Date.parse(iso(session.reauthenticatedAt, "reauthentication time"));
    if (session.format !== "AXCAPSESSION1" || !UUID.test(session.sessionId) || typeof session.actorId !== "string"
        || session.actorId.trim() !== session.actorId || session.actorId.length < 1 || session.actorId.length > 128
        || !Array.isArray(session.roles) || !Object.isFrozen(session.roles) || session.roles.length < 1
        || session.roles.some((role, index) => !ROLES.has(role) || index > 0 && session.roles[index - 1].localeCompare(role, "en") >= 0)
        || !SHA.test(session.csrfHash) || issued > now || expires <= now || reauth > now || reauth < issued)
        throw new TypeError("authenticated lifecycle session is invalid or expired");
    if (context.format !== "AXCAPAUTHCTX1" || !REQUEST.test(context.requestId) || attempt.format !== "AXCAPATTEMPT1"
        || attempt.requestId !== context.requestId || !Object.hasOwn(ACTION_ROLES, attempt.action)
        || !Number.isSafeInteger(context.sequence) || context.sequence < 0 || attempt.expectedSequence !== context.sequence
        || context.evidenceHash !== null && !SHA.test(context.evidenceHash)
        || attempt.expectedEvidenceHash !== context.evidenceHash || !["low", "medium", "high", "critical"].includes(context.risk)
        || typeof context.published !== "boolean" || typeof context.publicationInterrupted !== "boolean"
        || context.published && context.publicationInterrupted || typeof context.projectWritable !== "boolean"
        || context.projectId !== null && !UUID.test(context.projectId) || attempt.projectId !== context.projectId
        || typeof attempt.csrfToken !== "string" || attempt.csrfToken.length < 32 || attempt.csrfToken.length > 256)
        throw new RangeError("lifecycle attempt is stale or mismatched");
    const presentedHash = createHash("sha256").update(attempt.csrfToken).digest("hex");
    if (!sameHash(presentedHash, session.csrfHash))
        throw new Error("lifecycle CSRF proof is invalid");
    const allowedRoles = ACTION_ROLES[attempt.action], roleAllowed = allowedRoles.some(role => session.roles.includes(role));
    let allowed = roleAllowed, reason = roleAllowed ? "Authorized" : `Requires ${allowedRoles.join(" or ")}`, requiresReauth = false;
    if (allowed && (attempt.action === "approve" || attempt.action === "decline") && session.actorId === context.requestedByActorId) {
        allowed = false;
        reason = "An independent engine reviewer is required";
    }
    const expectedState = { approve: "verified", decline: ["requested", "researched", "contracted", "experimental", "verified"],
        publish: "approved", recover: "approved", adopt: "approved" }[attempt.action], stateAllowed = Array.isArray(expectedState)
        ? expectedState.includes(context.state) : context.state === expectedState;
    if (allowed && !stateAllowed) {
        allowed = false;
        reason = `Action is unavailable while request is ${context.state}`;
    }
    if (allowed && ["approve", "publish", "adopt"].includes(attempt.action) && context.evidenceHash === null) {
        allowed = false;
        reason = "Verified evidence is required";
    }
    if (allowed && attempt.action === "publish" && context.published) {
        allowed = false;
        reason = "Capability is already published";
    }
    if (allowed && attempt.action === "recover" && !context.publicationInterrupted) {
        allowed = false;
        reason = "No interrupted publication requires recovery";
    }
    if (allowed && attempt.action === "adopt" && (!context.published || context.projectId === null || !context.projectWritable)) {
        allowed = false;
        reason = context.projectId === null ? "Choose a project" : !context.projectWritable
            ? "Choose a writable project" : "Engine update is not published yet";
    }
    if (allowed && ["high", "critical"].includes(context.risk) && now - reauth > 300000) {
        allowed = false;
        requiresReauth = true;
        reason = "Fresh sign-in is required for this risk level";
    }
    return Object.freeze({ format: "AXCAPAUTHZ1", requestId: context.requestId, action: attempt.action,
        actorId: session.actorId, allowed, reason, requiresReauth, expectedSequence: context.sequence,
        evidenceHash: context.evidenceHash, projectId: context.projectId, authorizedAt: nowValue });
}
