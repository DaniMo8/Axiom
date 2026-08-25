import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { publishCapabilityRequest, publishCapabilityTransition, scaffoldCapabilityCandidate } from "../tools/capability-request.mjs";
const execute = promisify(execFile), gateRunner = fileURLToPath(new URL("../tools/run-capability-candidate-gates.mjs",
import.meta.url)), reviewTool = fileURLToPath(new URL("../tools/capability-candidate-review.mjs", import.meta.url));
test("candidate review prepares an exact bundle and requires a different authorizing reviewer", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-candidate-review-")), requestId = "AX-REQ-20260824-REVIEW";
    try {
        await mkdir(join(root, "Documentation"), { recursive: true });
        await writeFile(join(root, "package-lock.json"), "{}\n");
        await writeFile(join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), JSON.stringify({ workflows: {
                game: [], scene: [], asset: [], data: []
            } }));
        const request = { format: "AXCAPREQ1", requestId, status: "requested", domain: "game", capability: "review-test",
            requestedBy: { agent: "producer", projectId: "project:test", gameId: "game:test" }, problem: "Need reviewed capability.",
            gameEvidence: ["fixture need"], catalogSearches: ["review test"], compositionAttempts: [{ capabilityIds: [],
                    blockingConstraints: ["no-approved-match"], rationale: "No approved match exists for the isolated fixture." }],
            contract: { signature: "reviewed(): number", failurePolicy: "Reject invalid input.", determinism: "Returns seven." },
            effects: ["read:game"], performance: { hotPath: false, budget: "cold", allocationPolicy: "bounded" },
            compatibility: ["AXIOM_API_1"], fallback: "Keep request pending.", dependencies: [], plannedEvidence: ["contract"],
            provenance: { author: "producer", license: "project-owned" } };
        await publishCapabilityRequest(root, request, "2026-08-24T00:00:00Z");
        await scaffoldCapabilityCandidate(root, requestId, "2026-08-24T00:00:01Z");
        for (const [index, to] of ["researched", "contracted", "experimental", "verified"].entries())
            await publishCapabilityTransition(root, requestId, { sequence: index + 1, to, actor: "producer",
                timestamp: `2026-08-24T00:0${index + 1}:00Z`, rationale: `${to} evidence complete.`, artifactHash: `${index + 1}`.repeat(64),
                evidenceHashes: ["e".repeat(64)], policyVersion: "AXCAP-POLICY-2" });
        const candidate = join(root, "experiments", "candidates", requestId);
        await mkdir(join(candidate, "candidate"), { recursive: true });
        await writeFile(join(candidate, "candidate", "runtime.ts"), "export const reviewed = () => 7;\n");
        await writeFile(join(candidate, "candidate", "reviewed.test.mjs"), "import test from 'node:test'; test('candidate', () => {});\n");
        await writeFile(join(candidate, "candidate", "manifest.json"), "{}\n");
        await writeFile(join(candidate, "publication.json"), `${JSON.stringify({ format: "AXCAPPUB1", requestId,
            contractId: "AX-TST-005", files: [{ kind: "runtime", source: "candidate/runtime.ts" },
                { kind: "test", source: "candidate/reviewed.test.mjs" }, { kind: "manifest", source: "candidate/manifest.json" }] }, null, 2)}\n`);
        const gates = ["governance", "contract", "failureRollback", "determinism", "playIsolation", "standalone", "compatibility",
            "securityLicense"].map(gate => ({ gate, runner: "candidate-test", args: ["candidate/reviewed.test.mjs"],
            rationale: `${gate} is verified against isolated candidate bytes for review.` }));
        await writeFile(join(candidate, "evidence", "gate-plan.json"), `${JSON.stringify({ format: "AXCAPCANDGATEPLAN1",
            requestId, contractId: "AX-TST-005", gates }, null, 2)}\n`);
        await execute(process.execPath, [gateRunner, requestId, root]);
        const prepared = JSON
            .parse((await execute(process.execPath, [reviewTool, "prepare", requestId, root])).stdout), prefix = `experiments/candidates/${requestId}/`;
        await writeFile(join(candidate, "evidence", "review-authorization.json"), `${JSON.stringify({ format: "AXCAPCANDAUTH1",
            requestId, bundle: prepared.bundle, reviewer: { actorId: "reviewer", roles: ["capability-approver"] }, producerActorId: "producer",
            decision: "approved", reviewerIndependence: "passed", rationale: "The exact isolated bundle and receipts pass review.",
            authorizedAt: "2026-08-24T00:06:00Z", policyVersion: "AXCAP-POLICY-2" }, null, 2)}\n`);
        const finalized = JSON.parse((await execute(process.execPath, [reviewTool, "finalize",
            requestId, root])).stdout), verified = JSON.parse((await execute(process.execPath, [reviewTool, "verify", requestId, root])).stdout);
        assert.equal(finalized.review.path, `${prefix}evidence/review.json`);
        assert.equal(verified.decision, "approved");
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
