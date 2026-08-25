import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
const execute = promisify(execFile), digest = value => createHash("sha256").update(value).digest("hex"),
tool = join(import.meta.dirname, "..", "tools", "prepare-explicit-evidence-release-set.mjs");
const verifier = join(import.meta.dirname, "..", "tools", "verify-explicit-evidence-release-set.mjs");
async function put(root, path, value) {
    const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`); await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), bytes); return { path, sha256: digest(bytes) };
}
async function fixture() {
    const root = await mkdtemp(join(tmpdir(), "axiom-release-set-")), review = await put(root, "review.json", {
        format: "AXCAPASSERTREVIEW1", assertionMapTemplateSha256: "9".repeat(64),
        bundleTemplateSha256: "5".repeat(64),
        reviewer: { actorId: "reviewer", role: "independent-capability-reviewer", assurance: "authenticated" },
        producerActorIds: ["preparer"], decision: "approved", reviewedAt: "2026-08-24T00:00:00Z",
        expiresAt: "2099-01-01T00:00:00Z", nonce: "assertion-review-nonce-1" }),
    compatibility = await put(root, "compatibility.json", { format: "AXCAPREVALIDATEREVIEW1", setId: "SET-1",
        bundleTemplateSha256: "7".repeat(64), assertionReceiptSha256: review.sha256,
        actor: { actorId: "compatibility-reviewer", role: "compatibility-reviewer",
            assurance: "authenticated" }, decision: "approved", expiresAt: "2099-01-01T00:00:00Z", nonce: "compatibility-nonce-1" }),
    outputReview = await put(root, "output-review.json", { format: "AXCAPOUTPUTREVIEW1", setId: "SET-1",
        publicationTemplateSha256: "3".repeat(64), actor: { actorId: "output-reviewer", role: "output-template-reviewer",
            assurance: "authenticated" }, decision: "approved", expiresAt: "2099-01-01T00:00:00Z", nonce: "output-review-nonce-1" }),
    publisher = await put(root, "publisher.json", { format: "AXCAPREVALIDATEAUTH1", setId: "SET-1",
        publicationTemplateSha256: "8".repeat(64), actor: { actorId: "publisher", role: "capability-publisher",
            assurance: "authenticated" }, decision: "approved", expiresAt: "2099-01-01T00:00:00Z", nonce: "publisher-nonce-0001" }),
    incident = await put(root, "audit.json", { format: "AXCAPEVIDRECOVERY1", incidentId: "AX-RECOVERY-20260824-SYNTHETIC01" }),
    recoveryTool = await put(root, "tools/synthetic-recovery-verifier.mjs", { synthetic: true }),
    recoveryVerification = await put(root, "audit-verified.json", { format: "AXCAPEVIDRECOVERYVERIFY1",
        auditSha256: incident.sha256, tool: recoveryTool, status: "verified" }),
    sharedArtifact = await put(root, "src/shared.ts", { source: "synthetic" }),
    artifact = { path: "src/shared.ts", priorEvidenceSha256: "a".repeat(64),
        afterSha256: sharedArtifact.sha256, recovery: "unrecoverable" }, base = async id => {
        const manifest = await put(root, `${id}.manifest.json`, { contractId: id, version: "1.0.0" }),
        evidence = await put(root, `${id}.evidence.json`, { contractId: id, version: "1.0.0", status: "approved" });
        return { format: "AXCAPREVALIDATECAND1",
        status: "evidence-unverifiable", requiredDecision: "semantic-patch-release", recoveryAudit: incident,
        artifacts: [artifact], capabilities: [{ contractId: id, priorVersion: "1.0.0", proposedVersion: "1.0.1",
            manifest, evidence, artifacts: [artifact], dependencyReleaseGraph: [] }] };
    }, first = await base("AX-TST-001"), second = await base("AX-TST-002");
    second.capabilities[0].dependencyReleaseGraph = [{ contractId: "AX-TST-001", version: "1.0.0", evidenceHash: "f".repeat(64) }];
    const candidates = [await put(root, "one.json", first), await put(root, "two.json", second)],
    lock = await put(root, "games/demo/axiom.capabilities.lock.v2.json", {
        format: "AXCAPLOCK2", projectId: "019b86c7-4100-7000-8000-000000000001", revision: 2,
        axiomApiVersion: "AXIOM_API_1", capabilities: [{ contractId: "AX-TST-001", version: "1.0.0",
            publicationHash: "2".repeat(64), artifactHash: "3".repeat(64), evidenceHash: "1".repeat(64), files: [] }] }),
    portable = await put(root, "games/demo/project-manifest.json", { projectId: "019b86c7-4100-7000-8000-000000000001",
        revision: 4, buildSettings: { capabilityLock: [{ contractId: "AX-TST-002", version: "1.0.0",
            evidenceHash: "4".repeat(64) }] } }),
    catalog = await put(root, "Documentation/VALIDATED_FUNCTION_CATALOG.json", {
        schema: "axiom.validated-functions/v1", generatedFrom: ["synthetic"], explicitManifestCount: 2,
        workflowOrder: ["game", "scene", "asset", "data"], counts: { game: 0, scene: 2, asset: 0, data: 0 },
        workflows: { game: [], scene: [{ id: "AX-TST-001", version: "1.0.0", stable: "one" },
            { id: "AX-TST-002", version: "1.0.0", stable: "two" }], asset: [], data: [] } }),
    importMap = await put(root, "validated/import-map.json", { format: "AXCAPIMPORT1", imports: {
        "AX-TST-001": { version: "1.0.0" }, "AX-TST-002": { version: "1.0.0" } } }),
    allowlist = await put(root, "production-modules.json", { registry_version: "1.0.0", entry: "src/main.ts",
        modules: ["src/shared.ts"], tested_foundations_not_in_production: [], tooling_modules: [] }), input = {
        format: "AXCAPRELEASESETINPUT1", setId: "SET-1", candidates, assertionReview: review,
        compatibilityReview: compatibility, outputTemplateReview: outputReview, publisherAuthorization: publisher,
        recoveryVerifications: [recoveryVerification], projectLocks: [lock.path],
        portableProjectManifests: [portable.path], externalDependencies: [], sharedAuthorities: { catalog, importMap, allowlist },
        fallback: { strategy: "retain-prior-release-disabled",
            owner: "capability-governance", verificationSha256: "6".repeat(64) } };
    let inputReference = await put(root, "input.json", input), draft = JSON.parse((await execute(process.execPath,
        [tool, "--input", inputReference.path, "--workspace", root, "--emit-authority-templates"])).stdout),
    reviewValue = JSON.parse(await readFile(join(root, review.path))); reviewValue.bundleTemplateSha256 = draft.bundleTemplateSha256;
    input.assertionReview = await put(root, "review-bound.json", reviewValue);
    const compatibilityValue = JSON.parse(await readFile(join(root, compatibility.path)));
    compatibilityValue.bundleTemplateSha256 = draft.bundleTemplateSha256;
    compatibilityValue.assertionReceiptSha256 = input.assertionReview.sha256;
    input.compatibilityReview = await put(root, "compatibility-bound.json", compatibilityValue);
    inputReference = await put(root, "input-bound.json", input);
    draft = JSON.parse((await execute(process.execPath,
        [tool, "--input", inputReference.path, "--workspace", root, "--emit-authority-templates"])).stdout);
    const outputReviewValue = JSON.parse(await readFile(join(root, outputReview.path)));
    outputReviewValue.publicationTemplateSha256 = draft.publicationTemplateSha256;
    input.outputTemplateReview = await put(root, "output-review-bound.json", outputReviewValue);
    inputReference = await put(root, "input-output-bound.json", input);
    draft = JSON.parse((await execute(process.execPath,
        [tool, "--input", inputReference.path, "--workspace", root, "--emit-authority-templates"])).stdout);
    const publisherValue = JSON.parse(await readFile(join(root, publisher.path)));
    publisherValue.publicationTemplateSha256 = draft.publicationAuthorizationTemplateSha256;
    input.publisherAuthorization = await put(root, "publisher-bound.json", publisherValue);
    return { root, input, inputReference: await put(root, "input-final.json", input) };
}
async function plan(value) {
    const result = await execute(process.execPath, [tool, "--input", value.inputReference.path, "--workspace", value.root]);
    return JSON.parse(result.stdout);
}
test("aggregate release-set plan deterministically builds T/B/A/R/E/P DAG and read-only Project inventory", async () => {
    const value = await fixture(), first = await plan(value), second = await plan(value);
    assert.deepEqual(first, second); assert.equal(first.format, "AXCAPRELEASESETPLAN1");
    assert.deepEqual([...new Set(first.constructionDag.map(item => item.type))].sort(),
        ["A1", "A2", "B", "E", "P-final", "P-template", "R", "T"]);
    assert.equal(first.mutationAuthority, "none"); assert.equal(first.affectedProjects.external[0].revision, 2);
    assert.equal(first.affectedProjects.portable[0].affected[0].contractId, "AX-TST-002");
    assert.equal(first.dependencyGraph[1].dependencies[0].version, "1.0.1");
    assert.match(first.dependencyGraph[1].dependencies[0].releaseIdentitySha256, /^[a-f0-9]{64}$/u);
    assert.equal(first.constructionDag.find(item => item.id === "A2").scope, "one-use-publication");
    assert.deepEqual(first.constructionDag.find(item => item.id === "A2").dependsOn, ["P-template"]);
    assert.ok(first.constructionDag.find(item => item.id === "P-final").dependsOn.includes("A2"));
    const firstEvidence = first.finalEvidence.find(item => item.contractId === "AX-TST-001"),
    secondEvidence = first.finalEvidence.find(item => item.contractId === "AX-TST-002");
    assert.equal(secondEvidence.body.dependencies[0].evidenceSha256, firstEvidence.sha256);
    assert.ok(first.outputInventory.every(item => /^[a-f0-9]{64}$/u.test(item.sha256)));
    assert.equal(first.sharedOutputs.find(item => item.kind === "catalog").body.workflows.scene[0].version, "1.0.1");
    assert.equal(first.sharedOutputs.find(item => item.kind === "catalog").body.workflows.scene[0].stable, "one");
    assert.equal(first.sharedOutputs.find(item => item.kind === "import-map").body.imports["AX-TST-002"].version, "1.0.1");
    assert.ok(first.preconditions.some(item => item.kind === "current-artifact"));
    assert.equal(first.evidenceLoadPolicy, "aggregate-only");
    assert.ok(first.outputInventory.some(item => item.kind === "incident-ledger"));
    assert.equal(first.publicationJournalPlan.mutationAuthority, "none");
    assert.equal(first.publicationJournalPlan.files.length, first.outputInventory.length);
    assert.equal(first.publicationJournalPlan.recovery.foreignHash, "stop-and-retain-lock");
    const planPath = "plan.json"; await writeFile(join(value.root, planPath), `${JSON.stringify(first, null, 2)}\n`);
    const verified = await execute(process.execPath, [verifier, "--workspace", value.root, "--input", value.inputReference.path,
        "--plan", planPath]);
    assert.equal(JSON.parse(verified.stdout).status, "verified");
});
test("release-set planning rejects patch drift, stale references, dependency drift, and escaping Project paths", async () => {
    const patch = await fixture(), candidatePath = join(patch.root, patch.input.candidates[0].path), candidate = JSON.parse(await readFile(candidatePath));
    candidate.capabilities[0].proposedVersion = "1.1.0"; patch.input.candidates[0] = await put(patch.root, "bad-patch.json", candidate);
    patch.inputReference = await put(patch.root, "bad-input.json", patch.input); await assert.rejects(() => plan(patch), /patch arithmetic/u);
    const stale = await fixture(); stale.input.candidates[0].sha256 = "0".repeat(64);
    stale.inputReference = await put(stale.root, "stale-input.json", stale.input); await assert.rejects(() => plan(stale), /stale/u);
    const escaping = await fixture(); escaping.input.projectLocks = ["../foreign.json"];
    escaping.inputReference = await put(escaping.root, "escape-input.json", escaping.input); await assert.rejects(() => plan(escaping), /invalid/u);
    const collision = await fixture(), initial = await plan(collision), target = join(collision.root, initial.historicalRecords[0].target);
    await mkdir(dirname(target), { recursive: true }); await writeFile(target, "foreign");
    await assert.rejects(() => plan(collision), /write-once target collides/u);
});
test("release-set planning rejects in-set dependency, authorization, external, and portable inventory hostility", async () => {
    const dependency = await fixture(), secondPath = join(dependency.root, dependency.input.candidates[1].path),
    second = JSON.parse(await readFile(secondPath)); second.capabilities[0].dependencyReleaseGraph[0].version = "0.9.0";
    dependency.input.candidates[1] = await put(dependency.root, "bad-dependency.json", second);
    dependency.inputReference = await put(dependency.root, "bad-dependency-input.json", dependency.input);
    await assert.rejects(() => plan(dependency), /dependency graph is stale/u);
    const unresolved = await fixture(), unresolvedPath = join(unresolved.root, unresolved.input.candidates[0].path),
    unresolvedCandidate = JSON.parse(await readFile(unresolvedPath));
    unresolvedCandidate.capabilities[0].dependencyReleaseGraph.push({ contractId: "AX-EXT-999", version: "1.2.3",
        evidenceHash: "d".repeat(64) });
    unresolved.input.candidates[0] = await put(unresolved.root, "unresolved.json", unresolvedCandidate);
    unresolved.inputReference = await put(unresolved.root, "unresolved-input.json", unresolved.input);
    await assert.rejects(() => plan(unresolved), /external dependency evidence is unresolved/u);
    const cycle = await fixture(), firstPath = join(cycle.root, cycle.input.candidates[0].path),
    first = JSON.parse(await readFile(firstPath)); first.capabilities[0].dependencyReleaseGraph = [
        { contractId: "AX-TST-002", version: "1.0.0", evidenceHash: "e".repeat(64) }];
    cycle.input.candidates[0] = await put(cycle.root, "cycle.json", first);
    cycle.inputReference = await put(cycle.root, "cycle-input.json", cycle.input);
    await assert.rejects(() => plan(cycle), /contains a cycle/u);
    const authorization = await fixture(), reviewPath = join(authorization.root, authorization.input.assertionReview.path),
    review = JSON.parse(await readFile(reviewPath)); review.producerActorIds = [review.reviewer.actorId];
    authorization.input.assertionReview = await put(authorization.root, "bad-review.json", review);
    authorization.inputReference = await put(authorization.root, "bad-review-input.json", authorization.input);
    await assert.rejects(() => plan(authorization), /independent approval/u);
    const portable = await fixture(), portablePath = join(portable.root, portable.input.portableProjectManifests[0]),
    portableValue = JSON.parse(await readFile(portablePath)); portableValue.buildSettings.capabilityLock[0].evidenceHash = "bad";
    await writeFile(portablePath, `${JSON.stringify(portableValue, null, 2)}\n`);
    await assert.rejects(() => plan(portable), /portable Project inventory/u);
});
test("release-set planning equality-binds A1, R, and A2 receipts to staged templates", async () => {
    for (const [field, mutate] of [
        ["assertionReview", value => { value.bundleTemplateSha256 = "0".repeat(64); }],
        ["compatibilityReview", value => { value.assertionReceiptSha256 = "1".repeat(64); }],
        ["outputTemplateReview", value => { value.publicationTemplateSha256 = "4".repeat(64); }],
        ["publisherAuthorization", value => { value.publicationTemplateSha256 = "2".repeat(64); }]
    ]) {
        const value = await fixture(), reference = value.input[field], receipt = JSON.parse(await readFile(join(value.root, reference.path)));
        mutate(receipt); value.input[field] = await put(value.root, `mutated-${field}.json`, receipt);
        value.inputReference = await put(value.root, `mutated-${field}-input.json`, value.input);
        await assert.rejects(() => plan(value), /does not bind the exact construction template/u);
    }
});
test("verifier reconstructs and rejects every mutated final output target and hash", async () => {
    const value = await fixture(), original = await plan(value);
    for (let index = 0; index < original.outputInventory.length; index += 1) for (const field of ["target", "sha256"]) {
        const mutated = structuredClone(original);
        mutated.outputInventory[index][field] = field === "target" ? `${mutated.outputInventory[index][field]}.foreign` : "0".repeat(64);
        const path = `mutated-plan-${index}-${field}.json`;
        await writeFile(join(value.root, path), `${JSON.stringify(mutated, null, 2)}\n`);
        await assert.rejects(() => execute(process.execPath, [verifier, "--workspace", value.root, "--input",
            value.inputReference.path, "--plan", path]), /stale or non-deterministic/u);
    }
});
test("verifier rejects transitive authority mutation during reconstruction", async () => {
    const value = await fixture(), original = await plan(value), planPath = "toctou-plan.json",
    artifactPath = join(value.root, "src/shared.ts");
    await writeFile(join(value.root, planPath), `${JSON.stringify(original, null, 2)}\n`);
    let alternate = false;
    const timer = setInterval(() => {
        alternate = !alternate;
        void writeFile(artifactPath, alternate ? "hostile-a" : "hostile-b");
    }, 1);
    try {
        await assert.rejects(() => execute(process.execPath, [verifier, "--workspace", value.root, "--input",
            value.inputReference.path, "--plan", planPath]), /stale|changed|Command failed/u);
    } finally {
        clearInterval(timer);
    }
});
test("planner rejects noncanonical shared authorities and preserves unrelated rows", async () => {
    const value = await fixture(), importPath = join(value.root, value.input.sharedAuthorities.importMap.path),
    importValue = JSON.parse(await readFile(importPath)); importValue.unexpected = true;
    value.input.sharedAuthorities.importMap = await put(value.root, "bad-import-map.json", importValue);
    value.inputReference = await put(value.root, "bad-shared-input.json", value.input);
    await assert.rejects(() => plan(value), /validated import map is not canonical/u);
    const duplicate = await fixture(), catalogPath = join(duplicate.root, duplicate.input.sharedAuthorities.catalog.path),
    catalogValue = JSON.parse(await readFile(catalogPath)); catalogValue.workflows.game.push({ id: "AX-TST-001", version: "1.0.0" });
    catalogValue.counts.game = 1;
    duplicate.input.sharedAuthorities.catalog = await put(duplicate.root, "duplicate-catalog.json", catalogValue);
    duplicate.inputReference = await put(duplicate.root, "duplicate-catalog-input.json", duplicate.input);
    await assert.rejects(() => plan(duplicate), /does not resolve release-set identity exactly once/u);
    const incidentCollision = await fixture(), collisionPlan = await plan(incidentCollision), incidentTarget = collisionPlan.outputInventory
        .find(item => item.kind === "incident-ledger").target;
    await mkdir(dirname(join(incidentCollision.root, incidentTarget)), { recursive: true });
    await writeFile(join(incidentCollision.root, incidentTarget), "foreign");
    await assert.rejects(() => plan(incidentCollision), /incident ledger identity collides/u);
});
