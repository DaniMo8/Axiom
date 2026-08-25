import { createHash } from "node:crypto";
import { lstat, mkdir, open, readFile, realpath, rename } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { performance } from "node:perf_hooks";
const H = /^[a-f0-9]{64}$/u, U = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
    R = /^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u, C = /^AX-[A-Z]{3}-\d{3}$/u,
    K: any = { "assertion-review": { role: "engine-reviewer", format: "AXCAPASSERTREVIEW1" },
    "accessibility-waiver": { role: "admin", format: "AXCAPA11YWAIVER1" } }, N = ["template", "generator",
    "assertionMap", "recommendation", "recoveryAudit", "searchManifest", "searchReceipt"],
    states = new WeakMap<object, any>();
const can = (v: any) => Buffer.from(`${JSON.stringify(v, null,
    2)}\n`), hash = (v: any) => createHash("sha256").update(v).digest("hex");
function exact(v: any, k: string[], l: string, f = true) { if (v === null || typeof v !== "object"
    || Array.isArray(v) || f && !Object.isFrozen(v) || Object.keys(v).sort().join("|") !== [...k].sort().join("|"))
    throw new TypeError(`${l} is invalid`); }
async function once(p: string, b: Uint8Array<ArrayBuffer>) { const h = await open(p, "wx"); try {
    await h.writeFile(b);
    await h.sync();
}
finally {
    await h.close();
} if (hash(await readFile(p)) !== hash(b))
    throw new Error("durable write failed"); }
async function rootOf(root: string, id: string) { if (!R.test(id))
    throw new RangeError("request identity is invalid"); const base = await realpath(root),
        target = resolve(base, "local-authorizations", id, "nonces"), rel = relative(base,
        target); if (rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel))
    throw new RangeError("store escapes root"); let at = base; for (const part of ["local-authorizations", id,
        "nonces"]) {
    at = resolve(at, part);
    try {
        if ((await lstat(at)).isSymbolicLink())
            throw new Error("store contains symbolic link");
    }
    catch (e: any) {
        if (e.code !== "ENOENT")
            throw e;
    }
    await mkdir(at).catch((e: any) => { if (e.code !== "EEXIST")
        throw e; });
} return target; }
function context(v: any) { exact(v, ["format", "requestId", "affectedContractIds", "references"],
    "context"); exact(v.references, N, "references"); for (const n of N) {
    const x = v.references[n];
    exact(x, ["path", "sha256"], `${n} reference`);
    if (typeof x.path !== "string" || x.path.includes("\\") || isAbsolute(x.path)
        || x.path.split("/").includes("..") || !H.test(x.sha256))
        throw new RangeError("reference invalid");
} if (v.format !== "AXCAPEVIDAUTHCTX2" || !R.test(v.requestId) || !Array.isArray(v.affectedContractIds)
    || !Object.isFrozen(v.affectedContractIds) || v.affectedContractIds.length < 1
    || v.affectedContractIds.length > 256 || v.affectedContractIds.some((x: any,
    i: number) => typeof x !== "string" || !C.test(x) || i && v.affectedContractIds[i - 1].localeCompare(x,
    "en") >= 0))
    throw new RangeError("context invalid"); return v; }
function attempt(v: any) { exact(v, ["format", "kind", "operationId", "cookie", "csrfToken", "rationale"],
    "attempt"); if (v.format !== "AXCAPEVIDAUTHATTEMPT2" || !K[v.kind] || !U.test(v.operationId)
    || typeof v.cookie !== "string" || v.cookie.length < 32 || typeof v.csrfToken !== "string"
    || v.csrfToken.length < 32 || typeof v.rationale !== "string" || v.rationale.trim() !== v.rationale
    || v.rationale.length < 40 || v.rationale.length > 2000)
    throw new RangeError("attempt invalid"); return v; }
async function discover(a: any, t: any) { const now = await a.now(), [auth, pol, ex] = await Promise.all([
    a.authenticate(t.cookie, t.csrfToken, now), a.readPolicy(), a.discoverExcludedActors()
]), p = await a.resolvePrincipal(auth.session.sessionId),
    rev = await a.readRevocation(auth.session.sessionId, p.actorId); exact(auth, ["session", "csrf"],
    "authentication", false); exact(p,
    ["actorId", "roles", "directoryGenerationSha256"], "principal", false); exact(rev, ["status", "generation"],
    "revocation", false); exact(pol, ["version", "sha256"], "policy", false); exact(ex, ["formatter", "preparer",
    "gateActors", "publisher", "provenanceSha256"], "provenance", false); const s = auth.session,
    excluded = [ex.formatter, ex.preparer, ex.publisher, ...ex.gateActors]; if (auth.csrf !== "verified"
    || s.format !== "AXCAPSESSION1" || !U.test(s.sessionId) || s.actorId !== p.actorId
    || !Array.isArray(p.roles) || !p.roles.includes(K[t.kind].role) || rev.status !== "active"
    || !Number.isSafeInteger(rev.generation) || !H.test(p.directoryGenerationSha256) || !H.test(pol.sha256)
    || !H.test(ex.provenanceSha256) || Date.parse(s.expiresAt) <= Date.parse(now)
    || Date.parse(now) - Date.parse(s.reauthenticatedAt) > 300000 || excluded.includes(p.actorId))
    throw new Error("trusted authority invalid, expired, revoked, or not independent"); return { now, s, p, rev,
        pol, ex }; }
const identity = (x: any) => ({ sessionId: x.s.sessionId, expiresAt: x.s.expiresAt, actorId: x.p.actorId,
    roles: [...x.p.roles].sort(), directoryGenerationSha256: x.p.directoryGenerationSha256,
    revocationGeneration: x.rev.generation, policy: x.pol, csrf: "verified",
    excludedActorProvenanceSha256: x.ex.provenanceSha256 });
/** AX-TOOL-CAP-031 */
export async function createExplicitEvidenceAuthorizationCeremony(root: string, adapter: Readonly<Record<string,
    Function>>) { if (typeof root !== "string" || !Object.isFrozen(adapter) || ["now", "authenticate",
    "resolvePrincipal", "readRevocation", "readPolicy",
    "discoverExcludedActors"].some(n => typeof adapter[n] !== "function"))
    throw new TypeError("trusted host invalid"); const host = Object.freeze({ assurance: "local-development",
        portable: false }); states.set(host, { root: await realpath(root), adapter }); return host; }
function subjectOf(c: any, t: any, d: any) { const subject = { format: "AXCAPEVIDAUTHSUBJECT1", kind: t.kind,
    affectedContractIds: c.affectedContractIds, references: c.references,
    authority: identity(d) }; return { subject, sha: hash(can(subject)) }; }
async function waitJson(path: string) { for (let i = 0; i < 1000; i++) {
    try {
        return JSON.parse(await readFile(path, "utf8"));
    }
    catch (e: any) {
        if (e.code !== "ENOENT" && !(e instanceof SyntaxError))
            throw e;
        await new Promise<void>(resolve => queueMicrotask(resolve));
    }
} throw new Error("reserved authorization did not complete"); }
async function existing(dir: string, t: any) { const intent = await waitJson(resolve(dir,
    "intent.json")); if (intent.operationId !== t.operationId)
    throw new Error("subject replay used different operation"); const terminal = await waitJson(resolve(dir,
        "receipt.json")); if (terminal.operationId !== t.operationId || terminal.subjectSha256 !== intent.subjectSha256
        || terminal.receiptSha256 !== hash(can(terminal.receipt)))
    throw new Error("terminal receipt is stale"); return Object.freeze(terminal.receipt); }
export async function authorizeExplicitEvidenceRecovery(host: object, cv: any,
    tv: any) { const st = states.get(host); if (!st)
    throw new TypeError("foreign ceremony"); const c = context(cv), t = attempt(tv), profile = async (name: string,
        start: number) => st.adapter.profile?.(name, performance.now() - start); let started = performance.now();
const first = await discover(st.adapter, t); await profile("first-authority-discovery", started);
const q = subjectOf(c, t, first); started = performance.now(); const store = await rootOf(st.root,
    c.requestId); await profile("store-validation", started); const dir = resolve(store, q.sha); try {
    await mkdir(dir);
}
catch (e: any) {
    if (e.code !== "EEXIST")
        throw e;
    return existing(dir, t);
} const intent = { format: "AXCAPEVIDNONCEINTENT1", requestId: c.requestId, operationId: t.operationId,
    subject: q.subject, subjectSha256: q.sha, receiptFormat: K[t.kind].format }; started = performance.now();
await once(resolve(dir, "intent.json"), can(intent)); await profile("intent-fsync", started);
await st.adapter.fault?.("after-intent");
started = performance.now(); const second = await discover(st.adapter, t);
await profile("second-authority-discovery", started);
if (hash(can(identity(first))) !== hash(can(identity(second))))
    throw new Error("authority changed during reservation");
const common: any = { format: K[t.kind].format,
        decision: "approved", scope: t.kind === "assertion-review"
        ? "supporting-assertion-attribution-only" : "headless-accessibility-not-applicable-only",
        requestId: c.requestId, operationId: t.operationId, subjectSha256: q.sha,
        affectedContractIds: c.affectedContractIds, references: c.references,
        reviewer: { actorId: second.p.actorId, roles: [...second.p.roles].sort(), sessionId: second.s.sessionId,
        assurance: "local-development", authentication: "authenticated-local-session", portable: false,
        directoryGenerationSha256: second.p.directoryGenerationSha256 }, policy: second.pol,
        revocationGeneration: second.rev.generation, authorizedAt: second.now, expiresAt: second.s.expiresAt,
        rationale: t.rationale, limitations: { auditEligibilityGranted: false, capabilityApprovalGranted: false,
        publicationAuthorized: false } }; const receipt = t.kind === "assertion-review" ? { ...common,
        accessibilityWaiverGranted: false } : { ...common,
        applicability: "not-applicable-headless-no-user-interface", assertionReviewGranted: false },
        bytes = can(receipt), terminal = { format: "AXCAPEVIDNONCETERMINAL1", operationId: t.operationId,
        subjectSha256: q.sha, receipt, receiptSha256: hash(bytes) }; started = performance.now();
await once(resolve(dir, "receipt.pending.json"), can(terminal)); await profile("receipt-fsync", started);
await st.adapter.fault?.("after-receipt");
await rename(resolve(dir, "receipt.pending.json"), resolve(dir, "receipt.json"));
await st.adapter.fault?.("after-terminal-receipt");
return Object.freeze(receipt); }
export async function recoverExplicitEvidenceAuthorization(host: object, cv: any,
    tv: any) { const st = states.get(host); if (!st)
    throw new TypeError("foreign ceremony"); const c = context(cv), t = attempt(tv),
        d = await discover(st.adapter, t), q = subjectOf(c, t, d), dir = resolve(await rootOf(st.root,
        c.requestId), q.sha), intent = JSON.parse(await readFile(resolve(dir, "intent.json"),
        "utf8")); if (intent.operationId !== t.operationId || intent.subjectSha256 !== q.sha
        || hash(can(intent.subject)) !== hash(can(q.subject)))
    throw new Error("interrupted authority is stale"); try {
    const terminal = JSON.parse(await readFile(resolve(dir, "receipt.json"), "utf8"));
    if (terminal.operationId !== t.operationId || terminal.subjectSha256 !== q.sha
        || terminal.receiptSha256 !== hash(can(terminal.receipt)))
        throw new Error("terminal receipt is stale");
    return Object.freeze(terminal.receipt);
}
catch (e: any) {
    if (e.code !== "ENOENT")
        throw e;
} const text = await readFile(resolve(dir, "receipt.pending.json"), "utf8"), terminal = JSON.parse(text);
if (terminal.operationId !== t.operationId || terminal.subjectSha256 !== q.sha
    || terminal.receiptSha256 !== hash(can(terminal.receipt)))
    throw new Error("pending receipt is stale");
await rename(resolve(dir, "receipt.pending.json"), resolve(dir, "receipt.json"));
return Object.freeze(terminal.receipt); }
