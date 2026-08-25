import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { issueAggregateReleaseOwnerV3 }
  from "../0003/aggregate-evidence-release-owner-v3.ts";
import { activateAggregateReleaseOwnerV11, bindAggregateReleaseOwnerV11,
  inspectAggregateReleaseOwnerV11, inspectVerifiedReleaseBatchOwnerV11,
  issueVerifiedReleaseBatchOwnerV11 }
  from "./aggregate-evidence-release-owner-v11.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const projectId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
const encoder = new TextEncoder();
const hash = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const file = (path: string, content = path) => {
  const bytes = encoder.encode(content);
  return Object.freeze({ path, sha256: hash(bytes), bytes });
};
const metadata = (value: ReturnType<typeof file>) =>
  ({ path: value.path, sha256: value.sha256 });
function row(contractId: string, outputPaths: readonly string[]) {
  const pFinal = file(`${contractId}/final`);
  const pTemplate = file(`${contractId}/template`);
  const outputInventory = Object.freeze(outputPaths.map(path => file(path)));
  const evidenceBytes = encoder.encode(`${JSON.stringify({
    pFinal: metadata(pFinal), pTemplate: metadata(pTemplate),
    outputInventory: outputInventory.map(metadata)
  }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId, pFinal, pTemplate,
    outputInventory, evidenceSha256: hash(evidenceBytes), evidenceBytes });
}
const fixture = () => Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
  releases: Object.freeze([
    row("AX-AST-135", ["dist/a", "dist/shared"]),
    row("AX-AST-136", ["dist/b", "dist/shared"])
  ]) });

test("v11 is byte-identical to the reviewed v3 aggregate oracle", () => {
  const input = fixture();
  const v3 = issueAggregateReleaseOwnerV3(input);
  const batch = issueVerifiedReleaseBatchOwnerV11(input);
  const v11 = activateAggregateReleaseOwnerV11(batch);
  assert.equal(v11.aggregatePublicationSha256,
    v3.aggregatePublicationSha256);
  assert.equal(v11.outputRowCount, v3.outputRowCount);
  assert.equal(v11.uniqueOutputCount, v3.uniqueOutputCount);
  assert.deepEqual(inspectAggregateReleaseOwnerV11(v11).rows.length, 2);
});

test("inactive aggregate authority cannot escape before activation", () => {
  const batch = issueVerifiedReleaseBatchOwnerV11(fixture());
  assert.equal("aggregatePublicationSha256" in batch, false);
  assert.equal(inspectVerifiedReleaseBatchOwnerV11(batch).consumed, false);
  assert.throws(() => inspectAggregateReleaseOwnerV11(
    { ...batch } as never), /inactive|foreign/u);
  assert.throws(() => bindAggregateReleaseOwnerV11(
    { ...batch } as never, projectId, 0), /inactive|foreign/u);
});

test("activation consumes the whole batch exactly once", () => {
  const batch = issueVerifiedReleaseBatchOwnerV11(fixture());
  const owner = activateAggregateReleaseOwnerV11(batch);
  assert.equal(inspectVerifiedReleaseBatchOwnerV11(batch).consumed, true);
  assert.throws(() => activateAggregateReleaseOwnerV11(batch), /consumed/u);
  assert.equal(bindAggregateReleaseOwnerV11(owner, projectId, 4).nextRevision,
    5);
});

test("forged batch, substitution, and conflicting output fail closed", () => {
  const batch = issueVerifiedReleaseBatchOwnerV11(fixture());
  assert.throws(() => activateAggregateReleaseOwnerV11({ ...batch }), /foreign/u);
  const substituted = row("AX-AST-135", ["dist/a"]);
  substituted.pFinal.bytes[0] ^= 1;
  assert.throws(() => issueVerifiedReleaseBatchOwnerV11(Object.freeze({
    format: "AXCAPAGGLOAD1", releaseId,
    releases: Object.freeze([substituted])
  })), /disagree/u);
  const conflict = row("AX-AST-136", ["dist/shared"]);
  conflict.outputInventory[0]!.bytes[0] ^= 1;
  assert.throws(() => issueVerifiedReleaseBatchOwnerV11(Object.freeze({
    format: "AXCAPAGGLOAD1", releaseId,
    releases: Object.freeze([row("AX-AST-135", ["dist/shared"]), conflict])
  })), /disagree|conflict/u);
});

test("getter-bearing frozen input invokes no getter", () => {
  let calls = 0;
  const hostile = {} as Record<string, unknown>;
  Object.defineProperty(hostile, "format", {
    get() { calls += 1; return "AXCAPAGGLOAD1"; }
  });
  Object.defineProperty(hostile, "releaseId", { value: releaseId });
  Object.defineProperty(hostile, "releases", {
    value: Object.freeze([row("AX-AST-135", ["dist/a"])])
  });
  Object.freeze(hostile);
  assert.throws(() => issueVerifiedReleaseBatchOwnerV11(hostile), /accessor/u);
  assert.equal(calls, 0);
});

test("canonical evidence length rejects before any source-byte copy or hash", () => {
  const original = row("AX-AST-135", ["dist/a"]);
  original.pFinal.bytes[0] ^= 1;
  const shortened = original.evidenceBytes.slice(0, -1);
  const hostile = Object.freeze({ ...original,
    evidenceBytes: shortened, evidenceSha256: hash(shortened) });
  assert.throws(() => issueVerifiedReleaseBatchOwnerV11(Object.freeze({
    format: "AXCAPAGGLOAD1", releaseId,
    releases: Object.freeze([hostile])
  })), /canonical length/u);
});







