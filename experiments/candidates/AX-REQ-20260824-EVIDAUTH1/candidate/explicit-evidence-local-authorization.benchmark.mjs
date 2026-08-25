import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
const implementation = process.argv[4] ?? "./src/tooling/explicit-evidence-local-authorization.ts";
const { authorizeExplicitEvidenceRecovery, createExplicitEvidenceAuthorizationCeremony }
    = await import(implementation);
const warmup = Number(process.argv[2]), count = Number(process.argv[3]),
    cookie = "cookie-token-with-at-least-thirty-two-characters",
    csrfToken = "csrf-token-with-at-least-thirty-two-characters", state = { index: 0, profiles: new Map() },
    id = () => `019c5d94-8661-7c34-8b45-${state.index.toString(16).padStart(12, "0")}`;
const adapter = Object.freeze({ now: async () => "2026-08-24T06:27:00Z",
    authenticate: async () => ({ session: { format: "AXCAPSESSION1", sessionId: id(),
        actorId: `local:reviewer-${state.index}`, expiresAt: "2026-08-24T07:00:00Z",
        reauthenticatedAt: "2026-08-24T06:25:00Z" }, csrf: "verified" }),
    resolvePrincipal: async () => ({ actorId: `local:reviewer-${state.index}`, roles: ["engine-reviewer"],
        directoryGenerationSha256: "b".repeat(64) }),
    readRevocation: async () => ({ status: "active", generation: 1 }),
    readPolicy: async () => ({ version: "AXCAP-POLICY-2", sha256: "a".repeat(64) }),
    discoverExcludedActors: async () => ({ formatter: "formatter", preparer: "preparer",
        gateActors: Array.from({ length: 256 }, (_, i) => `gate-${i}`), publisher: "publisher",
        provenanceSha256: "c".repeat(64) }),
    profile: (name, duration) => {
        if (!state.profiles.has(name)) state.profiles.set(name, []);
        state.profiles.get(name).push(duration);
    } });
const ref = name => Object.freeze({ path: `${name}.json`, sha256: "a".repeat(64) });
const referenceNames = ["template", "generator", "assertionMap", "recommendation", "recoveryAudit",
    "searchManifest", "searchReceipt"];
const references = Object.freeze(Object.fromEntries(referenceNames.map(n => [n, ref(n)])));
const context = Object.freeze({ format: "AXCAPEVIDAUTHCTX2", requestId: "AX-REQ-20260824-EVIDAUTH1",
    affectedContractIds: Object.freeze(Array.from({ length: 256 }, (_, i) =>
        `AX-AST-${String(i).padStart(3, "0")}`)), references });
const root = await mkdtemp(join(tmpdir(), "axiom-auth-bench-")),
    host = await createExplicitEvidenceAuthorizationCeremony(root, adapter), samples = [];
async function measure(index) {
    state.index = index;
    const rationale = "Bounded benchmark authorization uses exact maximum identities and durable one-use storage "
        + "without production authority.";
    const attempt = Object.freeze({ format: "AXCAPEVIDAUTHATTEMPT2", kind: "assertion-review",
        operationId: id(), cookie, csrfToken, rationale }), start = performance.now();
    await authorizeExplicitEvidenceRecovery(host, context, attempt);
    return performance.now() - start;
}
try {
    for (let i = 0; i < warmup; i++)
        await measure(i);
    for (let i = 0; i < count; i++)
        samples.push(await measure(i + warmup));
}
finally {
    await rm(root, { recursive: true, force: true });
}
samples.sort((a, b) => a - b);
const p95 = values => [...values].sort((a, b) => a - b)[Math.ceil(values.length * .95) - 1];
console.log(JSON.stringify({ baselineValue: 10, resultValue: p95(samples),
    components: Object.fromEntries([...state.profiles].map(([name, values]) => [name, p95(values)])) }));
