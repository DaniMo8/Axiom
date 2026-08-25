import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
const ACTOR = /^local:[a-z0-9][a-z0-9._-]{0,63}$/u, ROLES = new Set(["creator", "engine-reviewer", "publisher",
    "project-editor", "project-owner", "admin"]), sessions = new WeakMap();
function tokenHash(value) { return createHash("sha256").update(value).digest(); }
function equalToken(value, expected) { const actual = tokenHash(value); return actual.length === expected.length && timingSafeEqual(actual, expected); }
function requireHost(host) {
    const state = sessions.get(host);
    if (state === undefined || state.closed || !Object.isFrozen(host))
        throw new TypeError("capability lifecycle session host is closed or foreign");
    return state;
}
function nowMs(value) {
    const result = Date.parse(value);
    if (typeof value !== "string" || !Number.isFinite(result)
        || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(value))
        throw new TypeError("session time is invalid");
    return result;
}
/** AX-TOOL-CAP-022 */
export function createCapabilityLifecycleSessionHost(principal, bootstrapToken = randomBytes(32).toString("base64url")) {
    if (principal === null || typeof principal !== "object" || Array.isArray(principal) || !Object.isFrozen(principal)
        || Object.keys(principal).sort().join("|") !== "actorId|displayName|roles" || !ACTOR.test(principal.actorId)
        || typeof principal.displayName !== "string" || principal.displayName.trim() !== principal.displayName
        || principal.displayName.length < 1 || principal.displayName.length > 128 || !Array.isArray(principal.roles)
        || !Object.isFrozen(principal.roles) || principal.roles.length < 1
        || principal.roles.some((role, index) => !ROLES.has(role) || index > 0 && principal.roles[index - 1].localeCompare(role, "en") >= 0)
        || typeof bootstrapToken !== "string" || bootstrapToken.length < 32 || bootstrapToken.length > 256)
        throw new TypeError("local lifecycle principal or bootstrap token is invalid");
    const state = { principal: Object.freeze({ ...principal }), bootstrapHash: tokenHash(bootstrapToken), bootstrapUsed: false,
        active: new Map(), closed: false }, host = Object.freeze(Object.defineProperties({}, {
        assurance: { enumerable: true, value: "local-development" }, actorId: { enumerable: true, value: principal.actorId },
        bootstrapToken: { enumerable: false, value: bootstrapToken }, closed: { enumerable: true, get: () => state.closed }
    }));
    sessions.set(host, state);
    return host;
}
/** AX-TOOL-CAP-023 */
export function exchangeCapabilityLifecycleBootstrap(host, bootstrapToken, nowValue) {
    const state = requireHost(host), now = nowMs(nowValue);
    if (state.bootstrapUsed || typeof bootstrapToken !== "string" || !equalToken(bootstrapToken, state.bootstrapHash))
        throw new Error("local lifecycle bootstrap is invalid or already consumed");
    state.bootstrapUsed = true;
    const cookie = randomBytes(32).toString("base64url"), csrfToken = randomBytes(32).toString("base64url"),
    sessionId = randomBytes(16).toString("hex"), issuedAt = new Date(now).toISOString(), expiresAt = new Date(now + 8 * 60 * 60 * 1000)
        .toISOString(), session = { cookieHash: tokenHash(cookie), csrfHash: createHash("sha256").update(csrfToken).digest("hex"), issuedAt, expiresAt,
        reauthenticatedAt: issuedAt, lastSeen: now, sessionId };
    state.active.set(sessionId, session);
    return Object.freeze({ format: "AXCAPSESSIONEXCHANGE1", cookie, csrfToken, session: Object.freeze({ status: "authenticated",
            assurance: "local-development", actorId: state.principal.actorId, displayName: state.principal.displayName,
            roles: state.principal.roles, expiresAt }) });
}
/** AX-TOOL-CAP-024 */
export function authenticateCapabilityLifecycleSession(host, cookie, csrfToken, nowValue) {
    const state = requireHost(host), now = nowMs(nowValue);
    if (typeof cookie !== "string" || typeof csrfToken !== "string")
        throw new TypeError("session credentials are invalid");
    let matched = null;
    for (const session of state.active.values())
        if (equalToken(cookie, session.cookieHash)) {
            matched = session;
            break;
        }
    if (matched === null || Date.parse(matched.expiresAt) <= now || now - matched.lastSeen > 30 * 60 * 1000)
        throw new Error("local lifecycle session is missing or expired");
    if (!equalToken(csrfToken, Buffer.from(matched.csrfHash, "hex")))
        throw new Error("local lifecycle CSRF proof is invalid");
    matched.lastSeen = now;
    const sessionId = `${matched.sessionId.slice(0, 8)}-${matched.sessionId.slice(8, 12)}`
        + `-7${matched.sessionId.slice(13, 16)}-8${matched.sessionId.slice(17, 20)}-${matched.sessionId.slice(20, 32)}`;
    return Object.freeze({ format: "AXCAPSESSION1", sessionId,
        actorId: state.principal.actorId, roles: state.principal.roles, issuedAt: matched.issuedAt, expiresAt: matched.expiresAt,
        reauthenticatedAt: matched.reauthenticatedAt, csrfHash: matched.csrfHash });
}
/** AX-TOOL-CAP-025 */
export function destroyCapabilityLifecycleSessionHost(host) {
    const state = sessions.get(host);
    if (state === undefined || !Object.isFrozen(host))
        throw new TypeError("session host is foreign");
    if (!state.closed) {
        state.active.clear();
        state.bootstrapHash.fill(0);
        state.closed = true;
    }
}
