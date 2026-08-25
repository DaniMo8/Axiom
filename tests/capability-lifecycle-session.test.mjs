import assert from "node:assert/strict";
import test from "node:test";
import { authenticateCapabilityLifecycleSession, createCapabilityLifecycleSessionHost,
destroyCapabilityLifecycleSessionHost, exchangeCapabilityLifecycleBootstrap } from "../tools/capability-lifecycle-session.mjs";
const principal = Object.freeze({ actorId: "local:independent-reviewer", displayName: "Independent reviewer",
    roles: Object.freeze(["engine-reviewer", "project-owner"]) }), bootstrap = "bootstrap-token-with-at-least-thirty-two-characters";
test("AX-TOOL-CAP-022–025 exchange one local bootstrap and authenticate bounded session", () => {
    const host = createCapabilityLifecycleSessionHost(principal, bootstrap), exchange = exchangeCapabilityLifecycleBootstrap(host, bootstrap,
    "2026-08-24T00:00:00Z"), session = authenticateCapabilityLifecycleSession(host, exchange.cookie, exchange.csrfToken, "2026-08-24T00:10:00Z");
    assert.equal(exchange.session.assurance, "local-development");
    assert.equal(session.actorId, principal.actorId);
    assert.throws(() => exchangeCapabilityLifecycleBootstrap(host, bootstrap, "2026-08-24T00:11:00Z"), /consumed/u);
    assert.throws(() => authenticateCapabilityLifecycleSession(host, exchange.cookie, "wrong-token-with-at-least-thirty-two", "2026-08-24T00:12:00Z"), /CSRF/u);
    destroyCapabilityLifecycleSessionHost(host);
    assert.equal(host.closed, true);
});
test("AX-TOOL-CAP-024 expires idle sessions and rejects invalid principals", () => {
    assert.throws(() => createCapabilityLifecycleSessionHost(Object.freeze({ ...principal, actorId: "browser-selected" }), bootstrap));
    const host = createCapabilityLifecycleSessionHost(principal,
    bootstrap), exchange = exchangeCapabilityLifecycleBootstrap(host, bootstrap, "2026-08-24T00:00:00Z");
    assert.throws(() => authenticateCapabilityLifecycleSession(host, exchange.cookie, exchange.csrfToken, "2026-08-24T00:31:00Z"), /expired/u);
    destroyCapabilityLifecycleSessionHost(host);
});
