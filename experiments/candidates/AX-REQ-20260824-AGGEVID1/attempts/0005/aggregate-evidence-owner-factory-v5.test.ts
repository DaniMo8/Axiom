import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createAggregateEvidenceOwnerFactoryV5 }
  from "./aggregate-evidence-owner-factory-v5.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const encoder = new TextEncoder();
const hash = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const file = (path: string, content = path) => {
  const bytes = encoder.encode(content);
  return Object.freeze({ path, sha256: hash(bytes), bytes });
};
const metadata = (value: ReturnType<typeof file>) =>
  ({ path: value.path, sha256: value.sha256 });
function row(contractId = "AX-AST-135", outputPath = "dist/a",
  content = outputPath) {
  const pFinal = file(`publication/${contractId}/final`);
  const pTemplate = file(`publication/${contractId}/template`);
  const outputInventory = Object.freeze([file(outputPath, content)]);
  const evidenceBytes = encoder.encode(`${JSON.stringify({
    pFinal: metadata(pFinal), pTemplate: metadata(pTemplate),
    outputInventory: outputInventory.map(metadata)
  }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId, pFinal, pTemplate,
    outputInventory, evidenceSha256: hash(evidenceBytes), evidenceBytes });
}

test("batch verifies and composes authentic owners", () => {
  const factory = createAggregateEvidenceOwnerFactoryV5();
  const chains = factory.issuePublicationReleaseChains(Object.freeze([row()]));
  const owner = factory.composeAggregateRelease(chains);
  assert.equal(owner.outputRowCount, 1);
  assert.ok(factory.inspectPublicationReleaseChain(chains[0]!)
    .verifiedInputBytes > 0);
});

test("descriptor scans invoke no frozen-array getters", () => {
  const factory = createAggregateEvidenceOwnerFactoryV5();
  const chains = factory.issuePublicationReleaseChains(Object.freeze([row()]));
  let calls = 0;
  const hostile = [chains[0]];
  Object.defineProperty(hostile, "0", {
    get() { calls += 1; return chains[0]; }
  });
  Object.freeze(hostile);
  assert.throws(() => factory.composeAggregateRelease(hostile as never),
    /accessor/u);
  assert.equal(calls, 0);
});

test("wrong factory, failed composition, and replay stay isolated", () => {
  const first = createAggregateEvidenceOwnerFactoryV5();
  const second = createAggregateEvidenceOwnerFactoryV5();
  const chains = first.issuePublicationReleaseChains(Object.freeze([
    row("AX-AST-135", "dist/a"), row("AX-AST-136", "dist/b")
  ]));
  assert.throws(() => second.composeAggregateRelease(
    Object.freeze([chains[0]!])), /foreign/u);
  assert.throws(() => first.composeAggregateRelease(Object.freeze([
    chains[1]!, chains[0]!
  ])), /unsorted/u);
  assert.equal(first.inspectPublicationReleaseChain(chains[0]!).consumed,
    false);
  first.composeAggregateRelease(chains);
  assert.throws(() => first.composeAggregateRelease(chains), /replayed/u);
});

test("rejects sparse, symbol-adorned, and mutable owner arrays", () => {
  const factory = createAggregateEvidenceOwnerFactoryV5();
  const chain = factory.issuePublicationReleaseChains(
    Object.freeze([row()]))[0]!;
  const sparse: unknown[] = [];
  sparse.length = 1;
  Object.freeze(sparse);
  assert.throws(() => factory.composeAggregateRelease(sparse), /sparse/u);
  const symbols = [chain];
  Object.defineProperty(symbols, Symbol("hidden"), { value: true });
  Object.freeze(symbols);
  assert.throws(() => factory.composeAggregateRelease(symbols), /array/u);
  assert.throws(() => factory.composeAggregateRelease([chain]), /array/u);
});

test("byte preflight rejects subclasses and shared storage", () => {
  class ForeignBytes extends Uint8Array {}
  const base = row();
  const subclassFinal = Object.freeze({ ...base.pFinal,
    bytes: new ForeignBytes(base.pFinal.bytes) });
  const subclassRow = Object.freeze({ ...base, pFinal: subclassFinal });
  const factory = createAggregateEvidenceOwnerFactoryV5();
  assert.throws(() => factory.issuePublicationReleaseChains(
    Object.freeze([subclassRow])), /bytes/u);
  if (typeof SharedArrayBuffer === "function") {
    const shared = new Uint8Array(new SharedArrayBuffer(1));
    const sharedFinal = Object.freeze({ path: base.pFinal.path,
      sha256: hash(shared), bytes: shared });
    const sharedRow = Object.freeze({ ...base, pFinal: sharedFinal });
    assert.throws(() => factory.issuePublicationReleaseChains(
      Object.freeze([sharedRow])), /bytes/u);
  }
});
