import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createAggregateEvidenceBatchFactoryV6 }
  from "./aggregate-evidence-batch-owner-v6.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const encoder = new TextEncoder();
const hash = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const file = (path: string) => {
  const bytes = encoder.encode(path);
  return Object.freeze({ path, sha256: hash(bytes), bytes });
};
const metadata = (value: ReturnType<typeof file>) =>
  ({ path: value.path, sha256: value.sha256 });
function row(contractId: string, outputPath: string) {
  const pFinal = file(`${contractId}/final`);
  const pTemplate = file(`${contractId}/template`);
  const outputInventory = Object.freeze([file(outputPath)]);
  const evidenceBytes = encoder.encode(`${JSON.stringify({
    pFinal: metadata(pFinal), pTemplate: metadata(pTemplate),
    outputInventory: outputInventory.map(metadata)
  }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId, pFinal, pTemplate,
    outputInventory, evidenceSha256: hash(evidenceBytes), evidenceBytes });
}
const input = () => Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
  releases: Object.freeze([
    row("AX-AST-135", "dist/a"), row("AX-AST-136", "dist/b")
  ]) });

test("one complete verified batch composes exactly once", () => {
  const factory = createAggregateEvidenceBatchFactoryV6();
  const batch = factory.issueVerifiedReleaseBatch(input());
  const aggregate = factory.composeAggregateRelease(batch);
  assert.equal(aggregate.releaseCount, 2);
  assert.equal(factory.inspectVerifiedReleaseBatch(batch).consumed, true);
  assert.throws(() => factory.composeAggregateRelease(batch), /consumed/u);
});

test("forged and wrong-factory batches cannot compose", () => {
  const first = createAggregateEvidenceBatchFactoryV6();
  const second = createAggregateEvidenceBatchFactoryV6();
  const batch = first.issueVerifiedReleaseBatch(input());
  assert.throws(() => first.composeAggregateRelease({ ...batch }), /foreign/u);
  assert.throws(() => second.composeAggregateRelease(batch), /foreign/u);
  assert.equal(first.inspectVerifiedReleaseBatch(batch).consumed, false);
});

test("subset and cross-batch composition have no public representation", () => {
  const factory = createAggregateEvidenceBatchFactoryV6();
  const batch = factory.issueVerifiedReleaseBatch(input());
  assert.equal("rows" in batch, false);
  assert.equal("releaseOwners" in batch, false);
  assert.throws(() => factory.composeAggregateRelease(
    Object.freeze([batch]) as never), /foreign/u);
  const another = factory.issueVerifiedReleaseBatch(input());
  assert.throws(() => factory.composeAggregateRelease(
    Object.freeze({ first: batch, second: another }) as never), /foreign/u);
});

test("failed verification issues no batch authority", () => {
  const factory = createAggregateEvidenceBatchFactoryV6();
  const bad = row("AX-AST-135", "dist/a");
  bad.pFinal.bytes[0] ^= 1;
  assert.throws(() => factory.issueVerifiedReleaseBatch(Object.freeze({
    format: "AXCAPAGGLOAD1", releaseId,
    releases: Object.freeze([bad])
  })), /disagree/u);
});
