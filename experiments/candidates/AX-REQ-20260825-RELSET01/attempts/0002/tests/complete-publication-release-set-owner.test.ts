import assert from "node:assert/strict";
import { hash as cryptoHash } from "node:crypto";
import test from "node:test";
import {
  ReleaseSetFailure, acquireExperimentalJournalIssuer, acquirePublicationGenerationOwner,
  abandonCompletePublicationReleaseSetOwner, advanceExperimentalPublicationGeneration,
  armExperimentalFailpoint, cancelExperimentalCommittedTerminal,
  computeExperimentalMembershipDigest, consumeCompletePublicationReleaseSet, createExperimentalRawJournalFactory,
  inspectExperimentalOperation, inspectExperimentalReconciliation, inspectExperimentalReleaseSetLedger,
  issueExperimentalCommittedTerminal, readCompletePublicationReleaseSetIdentity,
  releaseCompletePublicationReleaseSetReader, releaseExperimentalJournalIssuer, releasePublicationGenerationOwner,
  resolveCompletePublicationReleaseSetOwner, settleExperimentalReconciliation,
} from "../src/complete-publication-release-set-owner.ts";

const H = "a".repeat(64);
function fixture(acquisitionId = "acquisition:0001", generation = 1) {
  const releases = Object.freeze([{ contractId: "AX-GAME-1", version: "1.0.0", releaseId: "release:001" }]);
  const targets = Object.freeze([{ releaseId: "release:001", kind: "module", target: "game/main.mjs", sha256: H, byteLength: 7 }]);
  const core = { journalLineageId: "journal:main", generation, releaseSetId: "release-set:0001",
    publicationId: "publication:final:0001", releases, targets };
  return Object.freeze({ ...core, outcome: "committed" as const, acquisitionId,
    declaredReleaseCount: 1, declaredTargetCount: 1, membershipDigest: computeExperimentalMembershipDigest(core) });
}
function code(expected: string) { return (error: unknown) => error instanceof ReleaseSetFailure && error.code === expected; }
function counts(factory: ReturnType<typeof createExperimentalRawJournalFactory>) {
  const { ledgerHash: _hash, ...values } = inspectExperimentalReleaseSetLedger(factory); return values;
}

test("issuer binds exact terminal bytes and hash; normal ownership settles to zero", () => {
  const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
  const generation = acquirePublicationGenerationOwner(factory); const authority = issueExperimentalCommittedTerminal(issuer, fixture());
  const owner = resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, "operation:resolve:1");
  const reader = consumeCompletePublicationReleaseSet(owner, "operation:consume:1"); const identity = readCompletePublicationReleaseSetIdentity(reader);
  assert.equal(identity.terminalRecordHash, cryptoHash("sha256", identity.terminalRecordBytes, "hex"));
  assert.ok(identity.terminalRecordBytes.length > 64);
  const changed = new Uint8Array(identity.terminalRecordBytes); changed[0] ^= 1; assert.notDeepEqual(changed, identity.terminalRecordBytes);
  const release = releaseCompletePublicationReleaseSetReader(reader, "operation:release:1");
  assert.equal(release.beforeLedgerHash.length, 64); assert.equal(release.afterLedgerHash.length, 64);
  assert.deepEqual(inspectExperimentalOperation(factory, "operation:release:1"), release);
  assert.deepEqual(counts(factory), { generation: 1, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0 });
  releaseExperimentalJournalIssuer(issuer); releasePublicationGenerationOwner(generation);
});

test("acquisition identity is reserved once across live, cancelled, spent and later generations", () => {
  const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
  const generation = acquirePublicationGenerationOwner(factory); const first = issueExperimentalCommittedTerminal(issuer, fixture());
  assert.throws(() => issueExperimentalCommittedTerminal(issuer, fixture()), code("REPLAYED_AUTHORITY"));
  assert.deepEqual(cancelExperimentalCommittedTerminal(factory, first, "operation:cancel:1").outcome, "cancelled");
  assert.throws(() => issueExperimentalCommittedTerminal(issuer, fixture()), code("REPLAYED_AUTHORITY"));
  assert.throws(() => cancelExperimentalCommittedTerminal(factory, first, "operation:cancel:2"), code("REPLAYED_AUTHORITY"));
  assert.equal(advanceExperimentalPublicationGeneration(factory, generation, 1), 2);
  assert.throws(() => issueExperimentalCommittedTerminal(issuer, fixture("acquisition:0001", 2)), code("REPLAYED_AUTHORITY"));
  const second = issueExperimentalCommittedTerminal(issuer, fixture("acquisition:0002", 2));
  const owner = resolveCompletePublicationReleaseSetOwner(factory, second, generation, 2, "operation:resolve:2");
  assert.throws(() => resolveCompletePublicationReleaseSetOwner(factory, second, generation, 2, "operation:resolve:3"), code("REPLAYED_AUTHORITY"));
  const reader = consumeCompletePublicationReleaseSet(owner, "operation:consume:2");
  releaseCompletePublicationReleaseSetReader(reader, "operation:release:2");
  assert.deepEqual(counts(factory), { generation: 2, epoch: 2, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0 });
});

test("operation IDs and terminal receipts are immutable and replay-safe", () => {
  const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
  const authority = issueExperimentalCommittedTerminal(issuer, fixture());
  const receipt = cancelExperimentalCommittedTerminal(factory, authority, "operation:terminal:1");
  assert.ok(Object.isFrozen(receipt)); const second = issueExperimentalCommittedTerminal(issuer, fixture("acquisition:0002"));
  assert.throws(() => cancelExperimentalCommittedTerminal(factory, second, "operation:terminal:1"),
    code("REPLAYED_AUTHORITY"));
  cancelExperimentalCommittedTerminal(factory, second, "operation:terminal:2");
  assert.deepEqual(inspectExperimentalOperation(factory, "operation:terminal:1"), receipt);
});

test("issuance registration failure rolls reservation back without leaking its identity", () => {
  const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
  armExperimentalFailpoint(factory, "issue-after-register");
  assert.throws(() => issueExperimentalCommittedTerminal(issuer, fixture()), code("INJECTED_FAILURE"));
  const authority = issueExperimentalCommittedTerminal(issuer, fixture());
  cancelExperimentalCommittedTerminal(factory, authority, "operation:cancel-after-issue-failure");
  assert.deepEqual(counts(factory), { generation: 1, epoch: 1, acquisitions: 0,
    owners: 0, readers: 0, reconciliations: 0 });
});

test("every terminal failpoint creates queryable reconciliation and settles exact ledger", () => {
  for (const point of ["cancel-after-register", "resolve-after-register"] as const) {
    const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
    const generation = acquirePublicationGenerationOwner(factory); const authority = issueExperimentalCommittedTerminal(issuer, fixture());
    armExperimentalFailpoint(factory, point); const operationId = `operation:${point}`;
    if (point === "cancel-after-register") assert.throws(
      () => cancelExperimentalCommittedTerminal(factory, authority, operationId),
      code("RECONCILIATION_REQUIRED"));
    else assert.throws(() => resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, operationId), code("RECONCILIATION_REQUIRED"));
    const recovery = inspectExperimentalReconciliation(factory, operationId); assert.equal(recovery?.stage, point.split("-")[0]);
    assert.equal(counts(factory).reconciliations, 1); assert.deepEqual(settleExperimentalReconciliation(factory, operationId), recovery);
    assert.deepEqual(counts(factory), { generation: 1, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0 });
  }
});

test("consume and release failpoints reconcile without negative or duplicated authority", () => {
  for (const point of ["consume-after-register", "release-after-register"] as const) {
    const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
    const generation = acquirePublicationGenerationOwner(factory); const authority = issueExperimentalCommittedTerminal(issuer, fixture());
    const owner = resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, "operation:resolve");
    if (point === "consume-after-register") {
      armExperimentalFailpoint(factory, point);
      assert.throws(() => consumeCompletePublicationReleaseSet(owner, "operation:failed"),
        code("RECONCILIATION_REQUIRED"));
    } else {
      const reader = consumeCompletePublicationReleaseSet(owner, "operation:consume"); armExperimentalFailpoint(factory, point);
      assert.throws(() => releaseCompletePublicationReleaseSetReader(reader, "operation:failed"), code("RECONCILIATION_REQUIRED"));
    }
    settleExperimentalReconciliation(factory, "operation:failed");
    assert.deepEqual(counts(factory), { generation: 1, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0 });
  }
});

test("abandon failpoint produces one recovery record and a zero settlement", () => {
  const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
  const generation = acquirePublicationGenerationOwner(factory);
  const owner = resolveCompletePublicationReleaseSetOwner(factory,
    issueExperimentalCommittedTerminal(issuer, fixture()), generation, 1, "operation:resolve");
  armExperimentalFailpoint(factory, "abandon-after-register");
  assert.throws(() => abandonCompletePublicationReleaseSetOwner(owner, "operation:abandon"),
    code("RECONCILIATION_REQUIRED"));
  assert.equal(inspectExperimentalReconciliation(factory, "operation:abandon")?.stage, "abandon");
  settleExperimentalReconciliation(factory, "operation:abandon");
  assert.deepEqual(counts(factory), { generation: 1, epoch: 1, acquisitions: 0,
    owners: 0, readers: 0, reconciliations: 0 });
});
