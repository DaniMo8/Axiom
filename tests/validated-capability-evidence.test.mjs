import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadValidatedCapabilityEvidence, resolveApprovedProjectCapabilityLock } from "../tools/validated-capability-evidence.mjs";
async function fixture() {
    const root = await mkdtemp(join(tmpdir(), "axiom-capability-evidence-")), directory = join(root, "validated/game/test/AX-TST-001");
    await mkdir(directory, { recursive: true });
    await mkdir(join(root, "src"));
    await mkdir(join(root, "tests"));
    const manifest = "manifest\n", implementation = "implementation\n", testBytes = "tests\n";
    await writeFile(join(directory, "capability.json"), manifest);
    await writeFile(join(root, "src/example.ts"), implementation);
    await writeFile(join(root, "tests/example.test.ts"), testBytes);
    const hash = value => createHash("sha256").update(value).digest("hex"), evidence = {
        schema: "axiom.validated-capability-evidence/v1", contractId: "AX-TST-001", exportName: "example", version: "1.0.0",
        capabilityManifest: { path: "validated/game/test/AX-TST-001/capability.json", sha256: hash(manifest) },
        artifacts: [{ kind: "implementation", path: "src/example.ts", sha256: hash(implementation) },
            { kind: "test", path: "tests/example.test.ts", sha256: hash(testBytes) }],
        gates: { governance: "passed", contract: "passed", failureRollback: "passed", determinism: "passed", playIsolation: "passed",
            standalone: "passed", compatibility: "passed", accessibility: "not-applicable", securityLicense: "passed" },
        benchmark: { classification: "not-sensitive", baselineHash: null, resultHash: null, regressionPercent: 0, tolerancePercent: 0 },
        provenance: { kind: "registry-migration", requestId: null, policyVersion: "AXCAP-POLICY-1", approvalReceiptHash: hash(manifest) }
    };
    await writeFile(join(directory, "evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`);
    const capabilities = Object.freeze([{ contractId: "AX-TST-001", exportName: "example", version: "1.0.0",
            manifestPath: "validated/game/test/AX-TST-001/capability.json" }]);
    return { root, evidence, capabilities };
}
async function candidateV2Fixture() {
    const root = await mkdtemp(join(tmpdir(), "axiom-capability-evidence-v2-")),
    directory = join(root, "validated/game/test/AX-TST-002"), evidenceRoot = join(root, "capability-requests", "AX-REQ-20260824-V2TEST");
    await mkdir(directory, { recursive: true });
    await mkdir(join(root, "src"));
    await mkdir(join(root, "tests"));
    await mkdir(join(evidenceRoot, "gates"), { recursive: true });
    const hash = value => createHash("sha256").update(value)
        .digest("hex"), manifest = Buffer.from("manifest-v2\n"), implementation = Buffer.from("implementation-v2\n"), testBytes = Buffer.from("tests-v2\n");
    await writeFile(join(directory, "capability.json"), manifest);
    await writeFile(join(root, "src/example-v2.ts"), implementation);
    await writeFile(join(root, "tests/example-v2.test.ts"), testBytes);
    const gateNames = ["accessibility", "compatibility", "contract", "determinism", "failureRollback", "governance",
        "playIsolation", "securityLicense", "standalone"], gates = [];
    for (const gate of gateNames) {
        const value = gate === "accessibility" ? { format: "AXCAPGATEWAIVER1", gate, status: "not-applicable",
            subject: { kind: "capability-request", subjectId: "AX-REQ-20260824-V2TEST", contractIds: ["AX-TST-002"] } }
            : { format: "AXCAPGATEEXEC1", gate, subject: { kind: "capability-request",
                    subjectId: "AX-REQ-20260824-V2TEST", contractIds: ["AX-TST-002"] }, result: { status: "passed", exitCode: 0 } };
        const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`), path = `capability-requests/AX-REQ-20260824-V2TEST/gates/${gate}.json`;
        await writeFile(join(root, path), bytes);
        gates.push({ gate, status: gate === "accessibility" ? "not-applicable" : "passed",
            receipt: { path, sha256: hash(bytes) } });
    }
    const baseline = Buffer.from("10\n"), result = Buffer.from("10.2\n"), stdout = Buffer.from("benchmark passed\n");
    await writeFile(join(evidenceRoot, "baseline.txt"), baseline);
    await writeFile(join(evidenceRoot, "result.txt"), result);
    await writeFile(join(evidenceRoot, "benchmark.stdout.txt"), stdout);
    const benchmark = { format: "AXCAPBENCH1", subject: { kind: "capability-request", requestId: "AX-REQ-20260824-V2TEST",
            contractId: "AX-TST-002", publicationSha256: "a".repeat(64) }, metric: { name: "latency", unit: "us",
            warmupCount: 10, sampleCount: 30 }, execution: { runner: "node-benchmark", argv: ["candidate-benchmark.mjs"],
            environment: { runtime: "node" }, stdout: { path: "capability-requests/AX-REQ-20260824-V2TEST/benchmark.stdout.txt",
                sha256: hash(stdout) } }, baseline: { path: "capability-requests/AX-REQ-20260824-V2TEST/baseline.txt", sha256: hash(baseline) },
        result: { path: "capability-requests/AX-REQ-20260824-V2TEST/result.txt", sha256: hash(result) },
        decision: { regressionPercent: 2, tolerancePercent: 5, status: "passed" }, authorization: null };
    const benchmarkBytes = Buffer.from(`${JSON.stringify(benchmark, null, 2)}\n`), benchmarkPath = "capability-requests/AX-REQ-20260824-V2TEST/benchmark.json";
    await writeFile(join(root, benchmarkPath), benchmarkBytes);
    const authorization = { format: "AXCAPCANDAUTH1", decision: "approved", reviewerIndependence: "passed",
        reviewer: { actorId: "reviewer" }, producerActorId: "producer" }, authorizationBytes = Buffer
        .from(`${JSON.stringify(authorization, null, 2)}\n`), authorizationPath = "capability-requests/AX-REQ-20260824-V2TEST/authorization.json";
    await writeFile(join(root, authorizationPath), authorizationBytes);
    const bundle = { format: "AXCAPCANDBUNDLE1", requestId: "AX-REQ-20260824-V2TEST",
        manifests: [{ contractId: "AX-TST-002", sha256: hash(manifest) }],
        gateReceipts: gates.map(value => ({ gate: value.gate, sha256: value.receipt.sha256 })) },
        bundleBytes = Buffer.from(`${JSON.stringify(bundle, null, 2)}\n`), bundlePath = "capability-requests/AX-REQ-20260824-V2TEST/bundle.json";
    await writeFile(join(root, bundlePath), bundleBytes);
    const review = { format: "AXCAPCANDREVIEW1", batchId: "AX-REQ-20260824-V2TEST", contractIds: ["AX-TST-002"],
        bundle: { path: bundlePath, sha256: hash(bundleBytes) }, reviewer: { actorId: "reviewer" }, producerActorId: "producer",
        decision: "approved", rationale: "Independent candidate review passed.", reviewedAt: "2026-08-24T00:00:00Z",
        policyVersion: "AXCAP-POLICY-2", authorization: { path: authorizationPath, sha256: hash(authorizationBytes) } },
        reviewBytes = Buffer.from(`${JSON.stringify(review, null, 2)}\n`), reviewPath = "capability-requests/AX-REQ-20260824-V2TEST/review.json";
    await writeFile(join(root, reviewPath), reviewBytes);
    const evidence = { schema: "axiom.validated-capability-evidence/v2", contractId: "AX-TST-002", exportName: "exampleV2",
        version: "1.0.0", capabilityManifest: { path: "validated/game/test/AX-TST-002/capability.json", sha256: hash(manifest) },
        artifacts: [{ kind: "implementation", path: "src/example-v2.ts", sha256: hash(implementation) },
            { kind: "test", path: "tests/example-v2.test.ts", sha256: hash(testBytes) }], gates,
        benchmark: { classification: "hot", receipt: { path: benchmarkPath, sha256: hash(benchmarkBytes) } },
        review: { kind: "candidate-approval", requestId: "AX-REQ-20260824-V2TEST", policyVersion: "AXCAP-POLICY-2",
            bundleHash: hash(bundleBytes), receipt: { path: reviewPath, sha256: hash(reviewBytes) } } };
    await writeFile(join(directory, "evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`);
    return { root, evidence, capabilities: Object.freeze([{ contractId: "AX-TST-002", exportName: "exampleV2", version: "1.0.0",
                manifestPath: "validated/game/test/AX-TST-002/capability.json" }]), benchmarkPath };
}
test("AX-TOOL-CAP-015 verifies and freezes one complete capability evidence authority", async () => {
    const item = await fixture();
    try {
        const values = await loadValidatedCapabilityEvidence(item.root, item.capabilities);
        assert.equal(values.length, 1);
        assert.match(values[0].evidenceHash, /^[a-f0-9]{64}$/u);
        assert.ok(Object.isFrozen(values[0].artifacts));
    }
    finally {
        await rm(item.root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-015 rejects stale artifacts, failed gates, and benchmark regression", async () => {
    const item = await fixture(), path = join(item.root, "validated/game/test/AX-TST-001/evidence.json");
    try {
        await writeFile(join(item.root, "src/example.ts"), "changed\n");
        await assert.rejects(() => loadValidatedCapabilityEvidence(item.root, item.capabilities), /stale/);
        await writeFile(join(item.root, "src/example.ts"), "implementation\n");
        item.evidence.gates.securityLicense = "failed";
        await writeFile(path, `${JSON.stringify(item.evidence, null, 2)}\n`);
        await assert.rejects(() => loadValidatedCapabilityEvidence(item.root, item.capabilities), /has not passed/);
        item.evidence.gates.securityLicense = "passed";
        item.evidence.benchmark = { classification: "hot", baselineHash: "a".repeat(64),
            resultHash: "b".repeat(64), regressionPercent: 3, tolerancePercent: 2 };
        await writeFile(path, `${JSON.stringify(item.evidence, null, 2)}\n`);
        await assert.rejects(() => loadValidatedCapabilityEvidence(item.root, item.capabilities), /regressed/);
    }
    finally {
        await rm(item.root, { recursive: true, force: true });
    }
});
test("AX-TOOL-CAP-020 resolves an exact portable lock only through approved explicit evidence", async () => {
    const workspace = decodeURIComponent(new URL("../", import.meta.url).pathname.replace(/^\//u, "")), descriptor = Object.freeze([Object.freeze({
            contractId: "AX-SEL-001", exportName: "applyStableSceneSelectionHit", version: "1.0.0",
            manifestPath: "validated/scene/selection/AX-SEL-001/capability.json"
        })]), evidence = await loadValidatedCapabilityEvidence(workspace,
        descriptor), lock = Object.freeze([Object.freeze({ contractId: "AX-SEL-001", version: "1.0.0",
            evidenceHash: evidence[0].evidenceHash })]), resolved = await resolveApprovedProjectCapabilityLock(workspace, lock);
    assert.deepEqual(resolved, [{ contractId: "AX-SEL-001", version: "1.0.0",
            evidenceHash: evidence[0].evidenceHash, approvalStatus: "APPROVED" }]);
    await assert.rejects(resolveApprovedProjectCapabilityLock(workspace, Object.freeze([Object.freeze({ ...lock[0],
            evidenceHash: "0".repeat(64) })])), /stale|mismatched/u);
});
test("AX-TOOL-CAP-015 verifies candidate-review evidence-v2 and a fresh hot benchmark receipt", async () => {
    const item = await candidateV2Fixture();
    try {
        const [value] = await loadValidatedCapabilityEvidence(item.root, item.capabilities);
        assert.equal(value.schema, "axiom.validated-capability-evidence/v2");
        assert.equal(value.provenance.kind, "candidate-approval");
        assert.equal(value.benchmark.classification, "hot");
        assert.equal(value.benchmark.regressionPercent, 2);
        const benchmark = JSON.parse(await import("node:fs/promises").then(module => module.readFile(join(item.root, item.benchmarkPath), "utf8")));
        benchmark.decision.status = "failed";
        await writeFile(join(item.root, item.benchmarkPath), `${JSON.stringify(benchmark, null, 2)}\n`);
        await assert.rejects(loadValidatedCapabilityEvidence(item.root, item.capabilities), /stale|invalid/u);
    }
    finally {
        await rm(item.root, { recursive: true, force: true });
    }
});
