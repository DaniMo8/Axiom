import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createAggregateEvidenceReleaseAuthority } from "../src/tooling/aggregate-evidence-release-authority.ts";
const digest = Object.freeze(value => createHash("sha256").update(value).digest("hex"));
const authority = createAggregateEvidenceReleaseAuthority(digest);
const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const ref = name => Object.freeze({ path: `${name}.json`, sha256: "a".repeat(64) });
function row(contractId = "AX-AST-135", id = releaseId) {
    const pFinal = ref("final"), pTemplate = ref("template"), outputInventory = Object.freeze([ref("output")]);
    const evidenceSha256 = digest(`${JSON.stringify({ pFinal, pTemplate, outputInventory }, null, 2)}\n`);
    return Object.freeze({ contractId, releaseId: id, pFinal, pTemplate, outputInventory, evidenceSha256 });
}
test("loads only complete aggregate chains and binds the aggregate into a Project handoff", () => {
    const release = authority.load(Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        releases: Object.freeze([row()]) }));
    const binding = authority.bindProjectLock(release, "019c5d94-8662-7c34-8b45-5508b52c67ec", 4);
    assert.equal(binding.aggregatePublicationSha256, release.aggregatePublicationSha256);
    assert.equal(binding.nextRevision, 5);
});
test("rejects direct, mixed, missing and substituted evidence", () => {
    assert.throws(() => authority.load(Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        evidenceSha256: "a".repeat(64) })));
    assert.throws(() => authority.load(Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        releases: Object.freeze([row("AX-AST-135", "019c5d94-8663-7c34-8b45-5508b52c67ec")]) })), /mixed/u);
    assert.throws(() => authority.load(Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        releases: Object.freeze([Object.freeze({ ...row(), evidenceSha256: "b".repeat(64) })]) })), /substitution/u);
});
test("rejects mutable, unsorted, duplicate, unsafe-path and invalid Project bindings", () => {
    assert.throws(() => authority.load({ format: "AXCAPAGGLOAD1", releaseId, releases: [row()] }), TypeError);
    assert.throws(() => authority.load(Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        releases: Object.freeze([row("AX-AST-136"), row("AX-AST-135")]) })), /unsorted/u);
    const unsafe = row();
    const bad = Object.freeze({ ...unsafe, pFinal: Object.freeze({ path: "../escape", sha256: "a".repeat(64) }) });
    assert.throws(() => authority.load(Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        releases: Object.freeze([bad]) })), /invalid/u);
    const release = authority.load(Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
        releases: Object.freeze([row()]) }));
    assert.throws(() => authority.bindProjectLock(release, "bad-project", 0), /invalid/u);
    assert.throws(() => authority.bindProjectLock(release, "019c5d94-8662-7c34-8b45-5508b52c67ec", -1), /invalid/u);
});
