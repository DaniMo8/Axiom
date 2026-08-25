import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { activateAggregateReleaseOwnerV7, inspectAggregateReleaseOwnerV7,
  issueVerifiedReleaseBatchOwnerV7 } from "../0007/aggregate-evidence-release-owner-v7.ts";
import { createAggregateEvidenceWorkerBrokerV10 } from "./aggregate-evidence-worker-broker-v10.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const encoder = new TextEncoder();
const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const file = (path: string, content = path) => {
  const bytes = encoder.encode(content);
  return Object.freeze({ path, sha256: hash(bytes), bytes });
};
const metadata = (value: ReturnType<typeof file>) => ({ path: value.path, sha256: value.sha256 });
function row(contractId: string, paths: readonly string[]) {
  const pFinal = file(`${contractId}/final`);
  const pTemplate = file(`${contractId}/template`);
  const outputInventory = Object.freeze(paths.map(path => file(path)));
  const evidenceBytes = encoder.encode(`${JSON.stringify({ pFinal: metadata(pFinal),
    pTemplate: metadata(pTemplate), outputInventory: outputInventory.map(metadata) }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId, pFinal, pTemplate, outputInventory,
    evidenceSha256: hash(evidenceBytes), evidenceBytes });
}
const fixture = () => Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
  releases: Object.freeze([
    row("AX-AST-135", ["dist/a", "dist/shared"]),
    row("AX-AST-136", ["dist/b", "dist/shared"]),
    row("AX-AST-137", ["dist/c"])
  ]) });

test("warm 0/1/2-worker modes preserve the complete v7 projection and digest", async () => {
  const oracleInput = fixture();
  const oracleOwner = activateAggregateReleaseOwnerV7(issueVerifiedReleaseBatchOwnerV7(oracleInput));
  const oracle = inspectAggregateReleaseOwnerV7(oracleOwner);
  for (const mode of [0, 1, 2] as const) {
    const broker = await createAggregateEvidenceWorkerBrokerV10(mode);
    try {
      const receipt = await broker.verify(fixture());
      assert.equal(receipt.owner.aggregatePublicationSha256, oracleOwner.aggregatePublicationSha256);
      assert.deepEqual(broker.inspect(receipt.owner).rows, oracle.rows);
      assert.equal(receipt.owner.retainedSourceBytes, 0);
      assert.equal(receipt.workerVerifyMs.length, mode);
    } finally { await broker.destroy(); }
  }
});

test("two-worker reverse completion produces the same canonical result", async () => {
  const broker = await createAggregateEvidenceWorkerBrokerV10(2);
  try {
    const normal = await broker.verify(fixture());
    const reversed = await broker.verify(fixture(), true);
    assert.equal(reversed.owner.aggregatePublicationSha256,
      normal.owner.aggregatePublicationSha256);
    assert.deepEqual(broker.inspect(reversed.owner).rows,
      broker.inspect(normal.owner).rows);
  } finally { await broker.destroy(); }
});

test("preflight snapshots caller bytes and never transfers their buffers", async () => {
  const input = fixture();
  const original = input.releases[0]!.pFinal.bytes[0]!;
  const broker = await createAggregateEvidenceWorkerBrokerV10(1);
  try {
    const pending = broker.verify(input);
    input.releases[0]!.pFinal.bytes[0] = original ^ 1;
    const receipt = await pending;
    assert.equal(input.releases[0]!.pFinal.bytes.byteLength > 0, true);
    assert.equal(receipt.owner.releaseCount, 3);
  } finally { await broker.destroy(); }
});

test("getter-bearing input fails before invocation and the broker remains usable", async () => {
  let calls = 0;
  const hostile = {} as Record<string, unknown>;
  Object.defineProperty(hostile, "format", { get() { calls += 1; return "AXCAPAGGLOAD1"; } });
  Object.defineProperty(hostile, "releaseId", { value: releaseId });
  Object.defineProperty(hostile, "releases", { value: fixture().releases });
  Object.freeze(hostile);
  const broker = await createAggregateEvidenceWorkerBrokerV10(1);
  try {
    await assert.rejects(broker.verify(hostile), /accessor/u);
    assert.equal(calls, 0);
    assert.equal((await broker.verify(fixture())).owner.releaseCount, 3);
  } finally { await broker.destroy(); }
});

test("destroy is idempotent and prevents later verification", async () => {
  const broker = await createAggregateEvidenceWorkerBrokerV10(1);
  await broker.destroy();
  await broker.destroy();
  await assert.rejects(broker.verify(fixture()), /unavailable/u);
  assert.equal("cancel" in broker, false);
});
