import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { authorizeExplicitEvidenceRecovery, createExplicitEvidenceAuthorizationCeremony,
    recoverExplicitEvidenceAuthorization } from "../src/tooling/explicit-evidence-local-authorization.ts";
const op = "019c5d94-8661-7c34-8b45-5508b52c67ec", csrf = "csrf-token-with-at-least-thirty-two-characters",
    cookie = "cookie-token-with-at-least-thirty-two-characters";
const refs = Object.freeze(Object.fromEntries(["template", "generator", "assertionMap", "recommendation",
    "recoveryAudit", "searchManifest", "searchReceipt"].map((n, i) => [n,
    Object.freeze({ path: `${n}.json`, sha256: String(i + 1).repeat(64) })])));
const ctx = Object.freeze({ format: "AXCAPEVIDAUTHCTX2", requestId: "AX-REQ-20260824-EVIDAUTH1",
    affectedContractIds: Object.freeze(["AX-ADB-068", "AX-AST-135"]), references: refs });
const attempt = (operationId = op) => Object.freeze({ format: "AXCAPEVIDAUTHATTEMPT2", kind: "assertion-review",
    operationId, cookie, csrfToken: csrf,
    rationale: "Independent durable authorization binds exact trusted authority without granting publication "
        + "or audit eligibility." });
function adapter(overrides = {}) { const state = { revoked: false, policy: "a".repeat(64), fault: null,
    conflict: false, ...overrides }; return Object.freeze({ state, now: async () => "2026-08-24T06:27:00Z",
    authenticate: async (c, x) => { if (c !== cookie || x !== csrf)
        throw new Error("csrf"); return { session: { format: "AXCAPSESSION1", sessionId: op,
            actorId: "local:reviewer", expiresAt: "2026-08-24T07:00:00Z",
            reauthenticatedAt: "2026-08-24T06:25:00Z" }, csrf: "verified" }; },
            resolvePrincipal: async () => ({ actorId: "local:reviewer", roles: ["engine-reviewer"],
            directoryGenerationSha256: "b".repeat(64) }), readRevocation: async () => ({ status: state.revoked
            ? "revoked" : "active", generation: state.revoked ? 2 : 1 }),
            readPolicy: async () => ({ version: "AXCAP-POLICY-2", sha256: state.policy }),
            discoverExcludedActors: async () => ({ formatter: state.conflict ? "local:reviewer" : "formatter",
            preparer: "preparer", gateActors: ["gate"], publisher: "publisher",
            provenanceSha256: "c".repeat(64) }), fault: async (stage) => { if (state.fault === stage)
        throw Object.assign(new Error("interrupted"), { stage }); } }); }
async function fixture(a = adapter()) { const root = await mkdtemp(join(tmpdir(), "axiom-auth-")),
    host = await createExplicitEvidenceAuthorizationCeremony(root, a); return { root, host, a }; }
test("durably consumes one subject, returns exact idempotent receipt, and rejects changed-operation replay",
    async () => { const f = await fixture(); try {
    const one = await authorizeExplicitEvidenceRecovery(f.host, ctx, attempt()),
        two = await authorizeExplicitEvidenceRecovery(f.host, ctx, attempt());
    assert.deepEqual(two, one);
    assert.equal(one.reviewer.assurance, "local-development");
    assert.equal(one.limitations.publicationAuthorized, false);
    await assert.rejects(authorizeExplicitEvidenceRecovery(f.host, ctx,
        attempt("019c5d94-8662-7c34-8b45-5508b52c67ec")), /different operation/u);
}
finally {
    await rm(f.root, { recursive: true, force: true });
} });
test("concurrent reservation issues one exact authority and fail-closed recovery completes pending bytes",
    async () => { const f = await fixture(); try {
    const both = await Promise.all([authorizeExplicitEvidenceRecovery(f.host, ctx, attempt()),
        authorizeExplicitEvidenceRecovery(f.host, ctx, attempt())]);
    assert.deepEqual(both[0], both[1]);
}
finally {
    await rm(f.root, { recursive: true, force: true });
} const a = adapter({ fault: "after-receipt" }), g = await fixture(a); try {
    await assert.rejects(authorizeExplicitEvidenceRecovery(g.host, ctx, attempt()), /interrupted/u);
    a.state.fault = null;
    const receipt = await recoverExplicitEvidenceAuthorization(g.host, ctx, attempt());
    assert.equal(receipt.format, "AXCAPASSERTREVIEW1");
}
finally {
    await rm(g.root, { recursive: true, force: true });
} });
test("trusted discovery rejects revocation, policy drift, CSRF, actor conflicts and interrupted authority drift",
    async () => { for (const a of [adapter({ revoked: true }), adapter({ policy: "bad" }),
    adapter({ conflict: true })]) {
    const f = await fixture(a);
    try {
        await assert.rejects(authorizeExplicitEvidenceRecovery(f.host, ctx, attempt()), /trusted authority/u);
    }
    finally {
        await rm(f.root, { recursive: true, force: true });
    }
} const f = await fixture(); try {
    await assert.rejects(authorizeExplicitEvidenceRecovery(f.host, ctx, Object.freeze({ ...attempt(),
        csrfToken: "x".repeat(32) })), /csrf/u);
}
finally {
    await rm(f.root, { recursive: true, force: true });
} const a = adapter({ fault: "after-intent" }), g = await fixture(a); try {
    await assert.rejects(authorizeExplicitEvidenceRecovery(g.host, ctx, attempt()), /interrupted/u);
    a.state.fault = null;
    await assert.rejects(recoverExplicitEvidenceAuthorization(g.host, ctx, attempt()), /ENOENT/u);
    a.state.policy = "d".repeat(64);
    await assert.rejects(recoverExplicitEvidenceAuthorization(g.host, ctx, attempt()), /ENOENT|stale/u);
}
finally {
    await rm(g.root, { recursive: true, force: true });
} });
test("store rejects symbolic-link authority", async (t) => { const root = await mkdtemp(join(tmpdir(),
    "axiom-auth-link-")), outside = await mkdtemp(join(tmpdir(), "axiom-auth-out-")); try {
    await symlink(outside, join(root, "local-authorizations"), "junction").catch(e => { if (e.code === "EPERM")
        t.skip("symlink unavailable");
    else
        throw e; });
    if (!t.signal.aborted)
        await assert.rejects(createExplicitEvidenceAuthorizationCeremony(root,
            adapter()).then(h => authorizeExplicitEvidenceRecovery(h, ctx, attempt())), /symbolic link/u);
}
finally {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
} });
test("terminal receipt is exact across pre-rename recovery, post-rename interruption, and tamper",
    async () => { const pendingAdapter = adapter({ fault: "after-receipt" }), pending = await fixture(pendingAdapter);
try {
    await assert.rejects(authorizeExplicitEvidenceRecovery(pending.host, ctx, attempt()), /interrupted/u);
    pendingAdapter.state.fault = null;
    const recovered = await recoverExplicitEvidenceAuthorization(pending.host, ctx, attempt());
    assert.deepEqual(await authorizeExplicitEvidenceRecovery(pending.host, ctx, attempt()), recovered);
}
finally { await rm(pending.root, { recursive: true, force: true }); }
const terminalAdapter = adapter({ fault: "after-terminal-receipt" }), terminal = await fixture(terminalAdapter);
try {
    await assert.rejects(authorizeExplicitEvidenceRecovery(terminal.host, ctx, attempt()), /interrupted/u);
    terminalAdapter.state.fault = null;
    assert.equal((await authorizeExplicitEvidenceRecovery(terminal.host, ctx, attempt())).operationId, op);
}
finally { await rm(terminal.root, { recursive: true, force: true }); }
const hostileAdapter = adapter({ fault: "after-receipt" }), hostile = await fixture(hostileAdapter);
try {
    await assert.rejects(authorizeExplicitEvidenceRecovery(hostile.host, ctx, attempt()), /interrupted/u);
    const nonceRoot = join(hostile.root, "local-authorizations", ctx.requestId, "nonces");
    const [nonce] = await import("node:fs/promises").then(({ readdir }) => readdir(nonceRoot));
    const path = join(nonceRoot, nonce, "receipt.pending.json"), value = JSON.parse(await readFile(path, "utf8"));
    value.operationId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
    await writeFile(path, JSON.stringify(value), "utf8"); hostileAdapter.state.fault = null;
    await assert.rejects(recoverExplicitEvidenceAuthorization(hostile.host, ctx, attempt()), /stale/u);
}
finally { await rm(hostile.root, { recursive: true, force: true }); } });
