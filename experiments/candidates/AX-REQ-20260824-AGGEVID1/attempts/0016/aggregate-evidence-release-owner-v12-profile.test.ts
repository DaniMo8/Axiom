import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { issueAggregateReleaseOwnerV3 }
  from "../0003/aggregate-evidence-release-owner-v3.ts";
import { activateAggregateReleaseOwnerV12, bindAggregateReleaseOwnerV12,
  inspectAggregateReleaseOwnerV12, inspectVerifiedReleaseBatchOwnerV12,
  issueVerifiedReleaseBatchOwnerV12, profileVerifiedReleaseBatchOwnerV12 }
  from "./aggregate-evidence-release-owner-v12-profile.ts";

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

test("v12 is byte-identical to the reviewed v3 aggregate oracle", () => {
  const input = fixture();
  const v3 = issueAggregateReleaseOwnerV3(input);
  const batch = issueVerifiedReleaseBatchOwnerV12(input);
  const v12 = activateAggregateReleaseOwnerV12(batch);
  assert.equal(v12.aggregatePublicationSha256,
    v3.aggregatePublicationSha256);
  assert.equal(v12.outputRowCount, v3.outputRowCount);
  assert.equal(v12.uniqueOutputCount, v3.uniqueOutputCount);
  assert.deepEqual(inspectAggregateReleaseOwnerV12(v12).rows.length, 2);
});

test("inactive aggregate authority cannot escape before activation", () => {
  const batch = issueVerifiedReleaseBatchOwnerV12(fixture());
  assert.equal("aggregatePublicationSha256" in batch, false);
  assert.equal(inspectVerifiedReleaseBatchOwnerV12(batch).consumed, false);
  assert.throws(() => inspectAggregateReleaseOwnerV12(
    { ...batch } as never), /inactive|foreign/u);
  assert.throws(() => bindAggregateReleaseOwnerV12(
    { ...batch } as never, projectId, 0), /inactive|foreign/u);
});

test("activation consumes the whole batch exactly once", () => {
  const batch = issueVerifiedReleaseBatchOwnerV12(fixture());
  const owner = activateAggregateReleaseOwnerV12(batch);
  assert.equal(inspectVerifiedReleaseBatchOwnerV12(batch).consumed, true);
  assert.throws(() => activateAggregateReleaseOwnerV12(batch), /consumed/u);
  assert.equal(bindAggregateReleaseOwnerV12(owner, projectId, 4).nextRevision,
    5);
});

test("forged batch, substitution, and conflicting output fail closed", () => {
  const batch = issueVerifiedReleaseBatchOwnerV12(fixture());
  assert.throws(() => activateAggregateReleaseOwnerV12({ ...batch }), /foreign/u);
  const substituted = row("AX-AST-135", ["dist/a"]);
  substituted.pFinal.bytes[0] ^= 1;
  assert.throws(() => issueVerifiedReleaseBatchOwnerV12(Object.freeze({
    format: "AXCAPAGGLOAD1", releaseId,
    releases: Object.freeze([substituted])
  })), /disagree/u);
  const conflict = row("AX-AST-136", ["dist/shared"]);
  conflict.outputInventory[0]!.bytes[0] ^= 1;
  assert.throws(() => issueVerifiedReleaseBatchOwnerV12(Object.freeze({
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
  assert.throws(() => issueVerifiedReleaseBatchOwnerV12(hostile), /accessor/u);
  assert.equal(calls, 0);
});

test("canonical evidence length rejects before any source-byte copy or hash", () => {
  const original = row("AX-AST-135", ["dist/a"]);
  original.pFinal.bytes[0] ^= 1;
  const shortened = original.evidenceBytes.slice(0, -1);
  const hostile = Object.freeze({ ...original,
    evidenceBytes: shortened, evidenceSha256: hash(shortened) });
  assert.throws(() => issueVerifiedReleaseBatchOwnerV12(Object.freeze({
    format: "AXCAPAGGLOAD1", releaseId,
    releases: Object.freeze([hostile])
  })), /canonical length/u);
});

test("schema emitter matches native JSON escaping for Unicode and quotes", () => {
  const escaped = Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
    releases: Object.freeze([row("AX-AST-135", ["dist/quote\"-emoji-😀-line- "])] ) });
  const oracle = issueAggregateReleaseOwnerV3(escaped);
  const owner = activateAggregateReleaseOwnerV12(issueVerifiedReleaseBatchOwnerV12(escaped));
  assert.equal(owner.aggregatePublicationSha256, oracle.aggregatePublicationSha256);
  for (const path of ["dist/control-\u0001", "dist/back\\slash"]) {
    const hostile = Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
      releases: Object.freeze([row("AX-AST-135", [path])]) });
    assert.throws(() => issueVerifiedReleaseBatchOwnerV12(hostile), /path/u);
    assert.throws(() => issueAggregateReleaseOwnerV3(hostile), /path/u);
  }
});

test("instrumentation preserves digest and exposes bounded phase accounting", () => {
  const input = fixture();
  const plain = activateAggregateReleaseOwnerV12(issueVerifiedReleaseBatchOwnerV12(input));
  const measured = profileVerifiedReleaseBatchOwnerV12(input);
  const profiled = activateAggregateReleaseOwnerV12(measured.batch);
  assert.equal(profiled.aggregatePublicationSha256, plain.aggregatePublicationSha256);
  assert.equal(measured.profile.releaseCount, 2);
  assert.equal(measured.profile.outputRowCount, 4);
  assert.equal(measured.profile.copiedBytes > 0, true);
  assert.equal(measured.profile.hashedBytes >= measured.profile.copiedBytes, true);
  for (const [key, value] of Object.entries(measured.profile)) {
    assert.equal(Number.isFinite(value) && value >= 0, true, key);
  }
});








