import assert from "node:assert/strict";
import test from "node:test";
import { abortProjectDomainTransaction, commitProjectDomainTransaction, enumerateProjectSchemaReferences,
    prepareProjectDomainTransaction, applyProjectReferenceRepairPlan, assertLegacyProjectWriterRetired,
    createProjectSemanticRebaseline, createSchemaOwnedProjectV2PersistenceContext } from "../src/project/project-v2-hardening.ts";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
import { createProjectReferenceRepairPlan } from "../src/project/project-reference-repair-plan.ts";
import { createNewProjectEnvelope } from "../src/project/project-document.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";

const stable = (kind: "game-document" | "scene" | "asset" | "data-schema", value: string) => Object.freeze({ kind, value });
test("AX-PRJ-227 enumerates schema-declared typed references without payload inference", () => {
    const game = stable("game-document", "01890f72-7b2c-7cc8-98c4-dc0c0c07398f"), scene = stable("scene", "01890f73-7b2c-4cc8-98c4-dc0c0c07398f");
    const result = enumerateProjectSchemaReferences(Object.freeze([Object.freeze({ id: game, revision: 2, references: Object.freeze([
        Object.freeze({ fieldPath: "/startScene", target: scene })]) }), Object.freeze({ id: scene, revision: 1, references: Object.freeze([]) })]));
    assert.equal(result.resources.length, 2); assert.equal(result.edges.length, 1);
    assert.equal(result.edges[0]!.fieldPath, "/startScene"); assert.ok(Object.isFrozen(result.edges));
});
test("AX-PRJ-234 composes schema-owned enumeration into v2 persistence authority", async () => {
    const project = createNewProjectEnvelope("01890f70-7b2c-7cc8-98c4-dc0c0c07398f",
        "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", "Schema owned"), plan = await createProjectV1MigrationPlan(project, hash),
        game = plan.documents.find(value => value.id.kind === "game-document")!.id,
        scene = plan.documents.find(value => value.id.kind === "scene")!.id,
        documents = Object.freeze(plan.documents.map(value => Object.freeze({ id: value.id, revision: project.revision,
            references: value.id.kind === "game-document" ? Object.freeze([Object.freeze({ fieldPath: "/startSceneId", target: scene })])
                : Object.freeze([]) })));
    const settings = Object.freeze({ target: "web" as const, entryGameId: game.value, startSceneId: scene.value,
        capabilityLock: Object.freeze([]), quality: "balanced" as const, offline: true });
    const context = await createSchemaOwnedProjectV2PersistenceContext(project, 0, documents, settings, hash);
    assert.equal(context.referenceClosure.edges.length, 1);
});

const port = (domain: "data" | "asset" | "scene" | "game", trace: string[], failure: "none" | "prepare" | "commit" = "none",
reconcile: "committed" | "not-committed" | "unknown" = "not-committed") => Object.freeze({ domain,
    prepare: () => { trace.push(`prepare:${domain}`); if (failure === "prepare") throw new Error("prepare failed"); return domain; },
    commit: () => { trace.push(`commit:${domain}`); if (failure === "commit") throw new Error("commit failed"); },
    rollback: () => { trace.push(`rollback:${domain}`); }, reconcile: () => reconcile });
test("AX-PRJ-228–230 prepare all domains, commit in dependency order, and abort in reverse", () => {
    const trace: string[] = [], owner = prepareProjectDomainTransaction(Object.freeze([
        port("game", trace), port("data", trace), port("scene", trace), port("asset", trace)]));
    assert.equal(commitProjectDomainTransaction(owner).outcome, "committed");
    assert.deepEqual(trace, ["prepare:data", "prepare:asset", "prepare:scene", "prepare:game",
        "commit:data", "commit:asset", "commit:scene", "commit:game"]);
    const cancelled = prepareProjectDomainTransaction(Object.freeze([port("data", trace), port("asset", trace)]));
    abortProjectDomainTransaction(cancelled); assert.deepEqual(trace.slice(-2), ["rollback:asset", "rollback:data"]);
});
test("AX-PRJ-228–230 contain every prepare/commit disposition without partial success claims", () => {
    for (const failed of ["data", "asset", "scene", "game"] as const) {
        const trace: string[] = [], ports = Object.freeze((["data", "asset", "scene", "game"] as const)
            .map(domain => port(domain, trace, domain === failed ? "prepare" : "none")));
        assert.throws(() => prepareProjectDomainTransaction(ports), /prepare failed/u);
        assert.deepEqual(trace.filter(value => value.startsWith("rollback")), trace.filter(value => value.startsWith("prepare"))
            .slice(0, -1).reverse().map(value => value.replace("prepare", "rollback")));
    }
    for (const disposition of ["not-committed", "committed", "unknown"] as const) {
        const trace: string[] = [], owner = prepareProjectDomainTransaction(Object.freeze([
            port("data", trace), port("asset", trace, "commit", disposition), port("scene", trace)]));
        const receipt = commitProjectDomainTransaction(owner);
        assert.equal(receipt.outcome, disposition === "unknown" ? "unknown" : "rolled-back");
        assert.equal(receipt.uncertainDomain, disposition === "unknown" ? "asset" : null);
    }
});
const hash = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer));
test("AX-PRJ-231 verifies and atomically applies repair rewrites through owning domains", async () => {
    const game = stable("game-document", "01890f72-7b2c-7cc8-98c4-dc0c0c07398f"), assetA = stable("asset", "a".repeat(32)),
        assetB = stable("asset", "b".repeat(32)), revisions = Object.freeze({ game: 1, scene: 1, asset: 1, data: 1 });
    const closure = await createProjectReferenceClosure(revisions, Object.freeze([game, assetA, assetB]
        .map(id => Object.freeze({ id, revision: 1 }))), Object.freeze([Object.freeze({ source: game, target: assetA, fieldPath: "/icon" })]), hash);
    const plan = await createProjectReferenceRepairPlan(closure, "replace", assetA, assetB, hash), trace: string[] = [];
    const receipt = await applyProjectReferenceRepairPlan(plan, closure, Object.freeze([Object.freeze({ domain: "game" as const,
        apply: (rewrites: readonly unknown[]) => { trace.push(`apply:${rewrites.length}`); return () => trace.push("undo"); } })]), hash);
    assert.equal(receipt.outcome, "committed"); assert.deepEqual(trace, ["apply:1"]);
});
test("AX-PRJ-232/233 establish current semantic parity without historical byte claims", async () => {
    const value = Object.freeze({ format: "AXNORMALPROJECT1" as const, sourceSchemaVersion: 1 as const,
        projectId: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", projectRevision: 1, documents: Object.freeze([]),
        extensions: Object.freeze({}), blobs: Object.freeze([]), migrationSourceHash: "a".repeat(64), inputHash: "b".repeat(64) });
    const parity = await createProjectSemanticRebaseline(value, Object.freeze({ ...value, sourceSchemaVersion: 2 as const }), hash);
    assert.equal(parity.semanticallyEqual, true); assert.equal(parity.historicalByteEquality, "not-claimed");
    assertLegacyProjectWriterRetired(1, parity);
    assert.throws(() => assertLegacyProjectWriterRetired(2, parity), /retired/u);
});
