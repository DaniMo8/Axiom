import assert from "node:assert/strict";
import { hash as cryptoHash } from "node:crypto";
import test from "node:test";
import {
  ReleaseSetFailure, abandonCompletePublicationReleaseSetOwner, acquireExperimentalJournalIssuer,
  acquirePublicationGenerationOwner, armExperimentalFailpoint, cancelExperimentalCommittedTerminal,
  computeExperimentalMembershipDigest, consumeCompletePublicationReleaseSet, createExperimentalRawJournalFactory,
  inspectExperimentalCapacityRefusal, inspectExperimentalEvidenceCapacity,
  inspectExperimentalOperation, inspectExperimentalReconciliation,
  inspectExperimentalReleaseSetLedger, issueExperimentalCommittedTerminal, readCompletePublicationRelease,
  readCompletePublicationReleaseSetIdentity, readCompletePublicationTarget,
  releaseCompletePublicationReleaseSetReader, resolveCompletePublicationReleaseSetOwner,
  settleExperimentalReconciliation, advanceExperimentalPublicationGeneration, type Ledger,
} from "../src/complete-publication-release-set-owner.ts";

const H = "a".repeat(64);
const encoder = new TextEncoder();
function fixture(acquisitionId = "acquisition:0001", generation = 1) {
  const releases = Object.freeze([{ contractId: "AX-GAME-1", version: "1.0.0", releaseId: "release:001" }]);
  const targets = Object.freeze([{ releaseId: "release:001", kind: "module", target: "game/main.mjs", sha256: H, byteLength: 7 }]);
  const core = { journalLineageId: "journal:main", generation, releaseSetId: "release-set:0001",
    publicationId: "publication:final:0001", releases, targets };
  return Object.freeze({ ...core, outcome: "committed" as const, acquisitionId,
    declaredReleaseCount: 1, declaredTargetCount: 1, membershipDigest: computeExperimentalMembershipDigest(core) });
}
function code(expected: string) {
  return (error: unknown) => error instanceof ReleaseSetFailure && error.code === expected;
}
function independentLedgerHash(ledger: Ledger): string {
  const parts: Uint8Array[] = [];
  for (const value of ["AXIOM:RELSET01:LEDGER:1", ledger.generation, ledger.epoch,
    ledger.acquisitions, ledger.owners, ledger.readers, ledger.reconciliations,
    ledger.reservedOperations, ledger.identities, ledger.operations,
    ledger.identityLimit, ledger.operationLimit]) {
    const body = encoder.encode(String(value)); const prefix = new Uint8Array(4);
    new DataView(prefix.buffer).setUint32(0, body.length); parts.push(prefix, body);
  }
  const size = parts.reduce((sum, part) => sum + part.length, 0); const joined = new Uint8Array(size); let offset = 0;
  for (const part of parts) { joined.set(part, offset); offset += part.length; }
  return cryptoHash("sha256", joined, "hex");
}
function scalarCounts(factory: ReturnType<typeof createExperimentalRawJournalFactory>) {
  const ledger = inspectExperimentalReleaseSetLedger(factory);
  return { generation: ledger.generation, epoch: ledger.epoch, acquisitions: ledger.acquisitions,
    owners: ledger.owners, readers: ledger.readers, reconciliations: ledger.reconciliations };
}
function resolvedOwner(factory: ReturnType<typeof createExperimentalRawJournalFactory>, acquisitionId = "acquisition:0001") {
  const issuer = acquireExperimentalJournalIssuer(factory); const generation = acquirePublicationGenerationOwner(factory);
  const authority = issueExperimentalCommittedTerminal(issuer, fixture(acquisitionId));
  return { issuer, generation, authority,
    owner: resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, `resolve:${acquisitionId}`) };
}

test("normal scalar tails expose coherent reader identity and exact ledger hashes", () => {
  const factory = createExperimentalRawJournalFactory(); const { owner } = resolvedOwner(factory);
  const resolveReceipt = inspectExperimentalOperation(factory, "resolve:acquisition:0001")!;
  assert.equal(resolveReceipt.beforeLedgerHash, independentLedgerHash(resolveReceipt.beforeLedger));
  assert.equal(resolveReceipt.afterLedgerHash, independentLedgerHash(resolveReceipt.afterLedger));
  assert.deepEqual(resolveReceipt.afterLedger, inspectExperimentalReleaseSetLedger(factory));
  assert.equal(resolveReceipt.journalLineageId, "journal:main");
  assert.equal(resolveReceipt.releaseSetId, "release-set:0001");
  assert.equal(resolveReceipt.membershipDigest, fixture().membershipDigest);
  const reader = consumeCompletePublicationReleaseSet(owner, "operation:consume");
  const identity = readCompletePublicationReleaseSetIdentity(reader);
  assert.deepEqual(Object.keys(identity), ["journalLineageId", "terminalEncoderId", "terminalRecordHash",
    "terminalRecordLength", "adapterEpoch", "generation", "releaseSetId", "publicationId", "releaseCount",
    "targetCount", "aggregateByteLength", "membershipDigest"]);
  assert.equal("terminalRecordBytes" in identity, false); assert.match(identity.terminalRecordHash, /^[a-f0-9]{64}$/u);
  assert.ok(identity.terminalRecordLength > 64); assert.deepEqual(readCompletePublicationRelease(reader, 0), fixture().releases[0]);
  assert.deepEqual(readCompletePublicationTarget(reader, 0), fixture().targets[0]);
  const receipt = releaseCompletePublicationReleaseSetReader(reader, "operation:release");
  assert.equal(receipt.beforeLedgerHash, independentLedgerHash(receipt.beforeLedger));
  assert.equal(receipt.afterLedgerHash, independentLedgerHash(receipt.afterLedger));
  assert.deepEqual(receipt.afterLedger, inspectExperimentalReleaseSetLedger(factory));
  assert.throws(() => readCompletePublicationReleaseSetIdentity(reader), code("READER_RELEASED"));
});

test("all ambiguous terminals advertise the actual reconciliation before and after ledgers", () => {
  for (const stage of ["cancel", "resolve", "abandon", "consume", "release"] as const) {
    const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
    const generation = acquirePublicationGenerationOwner(factory); const authority = issueExperimentalCommittedTerminal(issuer, fixture());
    let owner: ReturnType<typeof resolveCompletePublicationReleaseSetOwner> | undefined;
    let reader: ReturnType<typeof consumeCompletePublicationReleaseSet> | undefined;
    if (stage === "abandon" || stage === "consume" || stage === "release") {
      owner = resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, "operation:resolve");
    }
    if (stage === "release") reader = consumeCompletePublicationReleaseSet(owner!, "operation:consume");
    armExperimentalFailpoint(factory, `${stage}-ambiguous`);
    const operationId = `operation:${stage}:ambiguous`;
    const invoke = () => {
      if (stage === "cancel") return cancelExperimentalCommittedTerminal(factory, authority, operationId);
      if (stage === "resolve") return resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, operationId);
      if (stage === "abandon") return abandonCompletePublicationReleaseSetOwner(owner!, operationId);
      if (stage === "consume") return consumeCompletePublicationReleaseSet(owner!, operationId);
      return releaseCompletePublicationReleaseSetReader(reader!, operationId);
    };
    assert.throws(invoke, code("RECONCILIATION_REQUIRED"));
    const record = inspectExperimentalReconciliation(factory, operationId)!; const before = inspectExperimentalReleaseSetLedger(factory);
    assert.deepEqual(record.reconciledBefore, before);
    assert.equal(before.ledgerHash, independentLedgerHash(before));
    assert.deepEqual(settleExperimentalReconciliation(factory, operationId), record);
    const after = inspectExperimentalReleaseSetLedger(factory); assert.deepEqual(record.reconciledAfter, after);
    assert.equal(after.ledgerHash, independentLedgerHash(after));
    assert.deepEqual(scalarCounts(factory), { generation: 1, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0 });
  }
});

test("registration and pre-activation failpoints prove prior state without partial recovery authority", () => {
  for (const point of ["cancel-after-register", "cancel-before-activation"] as const) {
    const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
    const authority = issueExperimentalCommittedTerminal(issuer, fixture()); const before = inspectExperimentalReleaseSetLedger(factory);
    armExperimentalFailpoint(factory, point);
    assert.throws(() => cancelExperimentalCommittedTerminal(factory, authority, `operation:${point}`), code("INJECTED_FAILURE"));
    assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), before);
    assert.equal(inspectExperimentalReconciliation(factory, `operation:${point}`), undefined);
    assert.equal(inspectExperimentalOperation(factory, `operation:${point}`), undefined);
    const retry = cancelExperimentalCommittedTerminal(factory, authority, `operation:${point}:retry`);
    assert.equal(retry.afterLedgerHash, independentLedgerHash(retry.afterLedger));
  }
});

test("nominal registrations fail before authority mutation and remain retryable", () => {
  const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
  const generation = acquirePublicationGenerationOwner(factory); const authority = issueExperimentalCommittedTerminal(issuer, fixture());
  const beforeResolve = inspectExperimentalReleaseSetLedger(factory); armExperimentalFailpoint(factory, "resolve-after-owner-register");
  assert.throws(() => resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, "operation:resolve:failed"),
    code("INJECTED_FAILURE"));
  assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), beforeResolve);
  const owner = resolveCompletePublicationReleaseSetOwner(factory, authority, generation, 1, "operation:resolve:retry");
  const beforeConsume = inspectExperimentalReleaseSetLedger(factory); armExperimentalFailpoint(factory, "consume-after-reader-register");
  assert.throws(() => consumeCompletePublicationReleaseSet(owner, "operation:consume:failed"), code("INJECTED_FAILURE"));
  assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), beforeConsume);
  const reader = consumeCompletePublicationReleaseSet(owner, "operation:consume:retry");
  releaseCompletePublicationReleaseSetReader(reader, "operation:release");
});

test("settlement failpoint preserves active recovery and exact ledger until scalar retry", () => {
  const factory = createExperimentalRawJournalFactory(); const issuer = acquireExperimentalJournalIssuer(factory);
  const authority = issueExperimentalCommittedTerminal(issuer, fixture()); armExperimentalFailpoint(factory, "cancel-ambiguous");
  assert.throws(() => cancelExperimentalCommittedTerminal(factory, authority, "operation:cancel"), code("RECONCILIATION_REQUIRED"));
  const record = inspectExperimentalReconciliation(factory, "operation:cancel")!;
  armExperimentalFailpoint(factory, "settle-before-transition");
  assert.throws(() => settleExperimentalReconciliation(factory, "operation:cancel"), code("INJECTED_FAILURE"));
  assert.deepEqual(inspectExperimentalReconciliation(factory, "operation:cancel"), record);
  assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), record.reconciledBefore);
  settleExperimentalReconciliation(factory, "operation:cancel");
  assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), record.reconciledAfter);
});

test("identity and operation ceilings reject churn before allocation or ledger mutation", () => {
  const identityFactory = createExperimentalRawJournalFactory(1, { identityLimit: 2, operationLimit: 256 });
  const identityIssuer = acquireExperimentalJournalIssuer(identityFactory);
  for (let index = 1; index <= 2; index++) {
    const authority = issueExperimentalCommittedTerminal(identityIssuer, fixture(`acquisition:${index}`));
    cancelExperimentalCommittedTerminal(identityFactory, authority, `operation:cancel:${index}`);
  }
  const identityBefore = inspectExperimentalReleaseSetLedger(identityFactory);
  const identityCapacity = inspectExperimentalEvidenceCapacity(identityFactory);
  assert.deepEqual(identityCapacity,
    { identities: 2, identityLimit: 2, operations: 2, reservedOperations: 0, operationLimit: 256 });
  assert.throws(() => issueExperimentalCommittedTerminal(identityIssuer, fixture("acquisition:3")),
    code("EVIDENCE_CAPACITY_EXHAUSTED"));
  assert.deepEqual(inspectExperimentalReleaseSetLedger(identityFactory), identityBefore);

  const operationFactory = createExperimentalRawJournalFactory(1, { identityLimit: 64, operationLimit: 6 });
  const operationIssuer = acquireExperimentalJournalIssuer(operationFactory);
  const generation = acquirePublicationGenerationOwner(operationFactory);
  for (let index = 1; index <= 2; index++) {
    const authority = issueExperimentalCommittedTerminal(operationIssuer, fixture(`acquisition:${index}`));
    const owner = resolveCompletePublicationReleaseSetOwner(operationFactory, authority, generation, 1, `operation:resolve:${index}`);
    const reader = consumeCompletePublicationReleaseSet(owner, `operation:consume:${index}`);
    releaseCompletePublicationReleaseSetReader(reader, `operation:release:${index}`);
  }
  const operationBefore = inspectExperimentalReleaseSetLedger(operationFactory);
  assert.deepEqual(inspectExperimentalEvidenceCapacity(operationFactory),
    { identities: 2, identityLimit: 64, operations: 6, reservedOperations: 0, operationLimit: 6 });
  assert.throws(() => issueExperimentalCommittedTerminal(operationIssuer, fixture("acquisition:3")),
    code("EVIDENCE_CAPACITY_EXHAUSTED"));
  assert.deepEqual(inspectExperimentalReleaseSetLedger(operationFactory), operationBefore);
});

test("concurrent acquisitions reserve their complete settlement closure", () => {
  const factory = createExperimentalRawJournalFactory(1, { identityLimit: 4, operationLimit: 6 });
  const issuer = acquireExperimentalJournalIssuer(factory);
  const first = issueExperimentalCommittedTerminal(issuer, fixture("acquisition:1"));
  const second = issueExperimentalCommittedTerminal(issuer, fixture("acquisition:2"));
  assert.deepEqual(inspectExperimentalEvidenceCapacity(factory),
    { identities: 2, identityLimit: 4, operations: 0, reservedOperations: 6, operationLimit: 6 });
  const before = inspectExperimentalReleaseSetLedger(factory);
  assert.throws(() => issueExperimentalCommittedTerminal(issuer, fixture("acquisition:3")),
    code("EVIDENCE_CAPACITY_EXHAUSTED"));
  assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), before);
  cancelExperimentalCommittedTerminal(factory, first, "operation:cancel:1");
  cancelExperimentalCommittedTerminal(factory, second, "operation:cancel:2");
  assert.equal(inspectExperimentalEvidenceCapacity(factory).reservedOperations, 0);
});

test("operation admission reserves cleanup capacity and replay remains tombstoned", () => {
  const factory = createExperimentalRawJournalFactory(1, { identityLimit: 4, operationLimit: 3 });
  const { issuer, owner } = resolvedOwner(factory); const reader = consumeCompletePublicationReleaseSet(owner, "operation:consume");
  releaseCompletePublicationReleaseSetReader(reader, "operation:release");
  assert.throws(() => issueExperimentalCommittedTerminal(issuer, fixture("acquisition:next")),
    code("EVIDENCE_CAPACITY_EXHAUSTED"));
  assert.throws(() => consumeCompletePublicationReleaseSet(owner, "operation:consume:again"), code("ALREADY_CONSUMED"));
  assert.deepEqual(scalarCounts(factory), { generation: 1, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0 });
});

test("capacity refusal is exact and non-retryable without governed archive authority", () => {
  const factory = createExperimentalRawJournalFactory(1, { identityLimit: 1, operationLimit: 3 });
  const issuer = acquireExperimentalJournalIssuer(factory);
  const authority = issueExperimentalCommittedTerminal(issuer, fixture());
  cancelExperimentalCommittedTerminal(factory, authority, "operation:cancel");
  assert.throws(() => issueExperimentalCommittedTerminal(issuer, fixture("acquisition:next")),
    code("EVIDENCE_CAPACITY_EXHAUSTED"));
  assert.deepEqual(inspectExperimentalCapacityRefusal(factory), {
    format: "AXRELSETCAPACITYREFUSAL1", generation: 1, epoch: 1,
    identities: 1, identityLimit: 1, operations: 1, reservedOperations: 0,
    operationLimit: 3, retryable: false,
    requiredAction: "governed-archive-or-replacement-factory",
  });
});

test("generation owners are invalidated by exact generation advancement", () => {
  const factory = createExperimentalRawJournalFactory();
  const issuer = acquireExperimentalJournalIssuer(factory);
  const oldGeneration = acquirePublicationGenerationOwner(factory);
  assert.equal(advanceExperimentalPublicationGeneration(factory, oldGeneration, 1), 2);
  const authority = issueExperimentalCommittedTerminal(issuer, fixture("acquisition:g2", 2));
  assert.throws(() => resolveCompletePublicationReleaseSetOwner(
    factory, authority, oldGeneration, 2, "operation:stale",
  ), code("STALE_GENERATION"));
  const currentGeneration = acquirePublicationGenerationOwner(factory);
  const owner = resolveCompletePublicationReleaseSetOwner(
    factory, authority, currentGeneration, 2, "operation:resolve:g2",
  );
  abandonCompletePublicationReleaseSetOwner(owner, "operation:abandon:g2");
});

test("raw stand-in distinguishes nonterminal, rollback, and ambiguous journal outcomes", () => {
  for (const [outcome, expected] of [
    ["planned", "NON_TERMINAL"],
    ["rolled-back", "ROLLED_BACK"],
    ["ambiguous", "AMBIGUOUS_JOURNAL"],
  ] as const) {
    const factory = createExperimentalRawJournalFactory();
    const issuer = acquireExperimentalJournalIssuer(factory);
    assert.throws(() => issueExperimentalCommittedTerminal(issuer, {
      ...fixture(), outcome,
    }), code(expected));
    assert.equal(inspectExperimentalReleaseSetLedger(factory).acquisitions, 0);
  }
});
