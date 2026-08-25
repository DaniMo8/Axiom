import assert from "node:assert/strict";
import { hash } from "node:crypto";
import test from "node:test";
import {
  abandonCompleteInventory,
  advanceExperimentalGeneration,
  beginExperimentalAcquisition,
  cancelExperimentalAcquisition,
  commitExperimentalAcquisition,
  consumeCompleteInventory,
  copyLease,
  createCompleteInventory,
  createExperimentalFactory,
  inspectLedger,
  readFile,
  readInventorySummary,
  readProjectLock,
  readProjectLockPin,
  readRelease,
  releaseReaderSession,
  setExperimentalFailpoint,
  teardownExperimentalAuthority,
  type AcquisitionBundle,
  type ExperimentalFactory,
  type ExperimentalFailpoint,
  type InventoryReaderSession,
} from "../src/complete-publication-inventory-owner.ts";

const enc = new TextEncoder();
const digest = (bytes: Uint8Array) => hash("sha256", bytes, "hex");
const factoryId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const releaseSetId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
const projectId = "019c5d94-8663-7c34-8b45-5508b52c67ec";
const releaseA = "019c5d94-8664-7c34-8b45-5508b52c67ec";
const releaseB = "019c5d94-8665-7c34-8b45-5508b52c67ec";
const evidenceA = "a".repeat(64);
const evidenceB = "b".repeat(64);

function file(path: string) {
  const bytes = enc.encode(`bytes:${path}`);
  return { path, sha256: digest(bytes), bytes };
}
function bundle(paths = ["build/a.glb", "build/b.glb"]): AcquisitionBundle {
  const first = file(paths[0]!); const second = file(paths[1]!);
  return {
    manifest: [
      { contractId: "AX-TOOL-CAP-003", releaseId: releaseA, files: [first] },
      { contractId: "AX-TOOL-CAP-015", releaseId: releaseB, files: [second] },
    ],
    evidence: [
      { contractId: "AX-TOOL-CAP-003", releaseId: releaseA, evidenceSha256: evidenceA },
      { contractId: "AX-TOOL-CAP-015", releaseId: releaseB, evidenceSha256: evidenceB },
    ],
    snapshot: {
      releaseSetId,
      members: [
        { contractId: "AX-TOOL-CAP-003", releaseId: releaseA },
        { contractId: "AX-TOOL-CAP-015", releaseId: releaseB },
      ],
      files: [
        { path: first.path, sha256: first.sha256, length: first.bytes.length },
        { path: second.path, sha256: second.sha256, length: second.bytes.length },
      ],
    },
    projectLock: {
      projectId,
      revision: 17,
      pins: [
        { contractId: "AX-TOOL-CAP-003", releaseId: releaseA, evidenceSha256: evidenceA },
        { contractId: "AX-TOOL-CAP-015", releaseId: releaseB, evidenceSha256: evidenceB },
      ],
    },
  };
}
function acquire(factory: ExperimentalFactory, value = bundle()) {
  const acquisition = beginExperimentalAcquisition(factory, 0);
  return commitExperimentalAcquisition(acquisition, value);
}
function zeroLive(factory: ExperimentalFactory): void {
  const ledger = inspectLedger(factory);
  assert.equal(ledger.acquisitionReservations, 0);
  assert.equal(ledger.acquisitionBytes, 0);
  assert.equal(ledger.manifestOwners + ledger.evidenceOwners + ledger.snapshotOwners + ledger.lockOwners, 0);
  assert.equal(ledger.reservedSubordinates + ledger.consumedSubordinates, 0);
  assert.equal(ledger.inventoryOwners + ledger.readerSessions + ledger.leases + ledger.leasedBytes, 0);
}

test("reserved acquisition commits real IDs, complete nominal reader session, and immutable settlement", () => {
  const factory = createExperimentalFactory(factoryId);
  const prepared = acquire(factory);
  assert.ok(Object.isFrozen(prepared.receipt));
  assert.equal(prepared.receipt.operation, "acquisition-commit");
  assert.equal(inspectLedger(factory).manifestOwners, 1);
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock);
  assert.throws(() => createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock), /consumed/u);
  const readers = consumeCompleteInventory(inventory);
  const summary = readInventorySummary(readers.session);
  assert.deepEqual(summary, {
    inventoryId: inventory.inventoryId,
    membershipSha256: inventory.membershipSha256,
    generation: 0,
    releaseSetId,
    releaseCount: 2,
    fileCount: 2,
    uniqueOutputCount: 2,
    byteCount: enc.encode("bytes:build/a.glb").length + enc.encode("bytes:build/b.glb").length,
  });
  assert.deepEqual(readRelease(readers.session, 0), {
    contractId: "AX-TOOL-CAP-003", releaseId: releaseA, evidenceSha256: evidenceA, fileCount: 1,
  });
  assert.equal(readFile(readers.session, 1, 0).uniqueOutputIndex, 1);
  const copied = copyLease(readers.session, 0, 0); copied[0] = 0;
  assert.notEqual(copyLease(readers.session, 0, 0)[0], 0);
  const lock = readProjectLock(readers.session);
  assert.equal(lock.releaseSetId, releaseSetId); assert.equal(lock.generation, 0);
  assert.equal(lock.inventoryId, inventory.inventoryId); assert.equal(lock.membershipSha256, inventory.membershipSha256);
  assert.match(lock.lockSha256, /^[a-f0-9]{64}$/u);
  assert.deepEqual(readProjectLockPin(readers.session, 1), {
    contractId: "AX-TOOL-CAP-015", releaseId: releaseB, evidenceSha256: evidenceB,
  });
  const terminal = releaseReaderSession(readers.session);
  assert.ok(Object.isFrozen(terminal)); assert.equal(terminal.operation, "reader-release");
  assert.equal(terminal.priorState, "session"); assert.match(terminal.ledgerSha256, /^[a-f0-9]{64}$/u);
  assert.throws(() => releaseReaderSession(readers.session), /released/u);
  assert.throws(() => readInventorySummary(readers.session), /released/u);
  zeroLive(factory); assert.equal(advanceExperimentalGeneration(factory, 0), 1);
});

test("acquisition cancellation and injected failures are failure atomic with two-pass preflight", () => {
  for (const point of ["acquisition-after-copy", "acquisition-before-commit"] as ExperimentalFailpoint[]) {
    const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
    setExperimentalFailpoint(factory, point);
    assert.throws(() => commitExperimentalAcquisition(owner, bundle()), new RegExp(point, "u"));
    assert.equal(inspectLedger(factory).acquisitionReservations, 1);
    assert.equal(inspectLedger(factory).manifestOwners, 0);
    const receipt = cancelExperimentalAcquisition(owner);
    assert.ok(Object.isFrozen(receipt)); assert.equal(receipt.terminalState, "cancelled"); zeroLive(factory);
  }
  const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
  const bad = bundle();
  bad.snapshot.files[1]!.length++;
  assert.throws(() => commitExperimentalAcquisition(owner, bad), /byte total/u);
  assert.equal(inspectLedger(factory).copiedBytes, 0, "late descriptor failure must precede all copy/hash work");
  cancelExperimentalAcquisition(owner); zeroLive(factory);
});

test("composition reservation rolls back on failpoint and inherited toJSON reentrancy is impossible", () => {
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
  let callbacks = 0;
  Object.defineProperty(Array.prototype, "toJSON", { configurable: true, value() { callbacks++; return []; } });
  try {
    setExperimentalFailpoint(factory, "inventory-before-commit");
    assert.throws(
      () => createCompleteInventory(factory, prepared.manifest, prepared.evidence,
        prepared.snapshot, prepared.projectLock),
      /inventory-before-commit/u,
    );
    assert.equal(callbacks, 0); assert.equal(inspectLedger(factory).reservedSubordinates, 0);
    assert.equal(inspectLedger(factory).manifestOwners, 1);
    const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock);
    const terminal = abandonCompleteInventory(inventory); assert.equal(terminal.operation, "inventory-abandon");
  } finally { delete (Array.prototype as { toJSON?: unknown }).toJSON; }
  zeroLive(factory);
});

test("reader commit failpoint retains owner and parent session settles lost child views", () => {
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock);
  setExperimentalFailpoint(factory, "reader-before-commit");
  assert.throws(() => consumeCompleteInventory(inventory), /reader-before-commit/u);
  assert.equal(inspectLedger(factory).inventoryOwners, 1); assert.equal(inspectLedger(factory).readerSessions, 0);
  const readers = consumeCompleteInventory(inventory);
  // Child views may be discarded; the parent session remains complete settlement authority.
  assert.equal(readers.inventory.view, "inventory"); assert.equal(readers.projectLock.view, "project-lock");
  releaseReaderSession(readers.session); zeroLive(factory);
});

test("every subordinate kind and acquisition reservation fences generation", () => {
  const reservationFactory = createExperimentalFactory(factoryId); const reservation = beginExperimentalAcquisition(reservationFactory, 0);
  assert.throws(() => advanceExperimentalGeneration(reservationFactory, 0), /live authority/u);
  cancelExperimentalAcquisition(reservation); assert.equal(advanceExperimentalGeneration(reservationFactory, 0), 1);

  for (const retained of ["manifest", "evidence", "snapshot", "projectLock"] as const) {
    const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
    for (const kind of ["manifest", "evidence", "snapshot", "projectLock"] as const) {
      if (kind !== retained) teardownExperimentalAuthority(prepared[kind]);
    }
    assert.throws(() => advanceExperimentalGeneration(factory, 0), /live authority/u, retained);
    teardownExperimentalAuthority(prepared[retained]); zeroLive(factory);
    assert.equal(advanceExperimentalGeneration(factory, 0), 1);
  }
});

test("complete governed path grammar and strict global duplicate policy reject", () => {
  const invalid = [
    "", "/root", "a\\b", "C:drive", "a/../b", "a/./b", "a//b", "CON.txt", "trail. ",
    "a\u0000b", "a\u061cb", "a\u200eb", "a\u200fb", "a\u202ab", "a\u2066b", "a\ufeffb",
    "a\ufdd0b", "a\ufffeb", "a\ud800b", "e\u0301.txt",
  ];
  for (const path of invalid) {
    const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
    assert.throws(() => commitExperimentalAcquisition(owner, bundle([path, "z/valid"])), /portable path/u, JSON.stringify(path));
    cancelExperimentalAcquisition(owner); zeroLive(factory);
  }
  const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
  assert.throws(() => commitExperimentalAcquisition(owner, bundle(["same/file", "same/file"])), /duplicate/u);
  cancelExperimentalAcquisition(owner); zeroLive(factory);
});

test("nominal APIs reject Proxy, spread, replay, mixed factory and mixed-session tokens without traps", () => {
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock);
  const readers = consumeCompleteInventory(inventory); let traps = 0;
  const proxy = new Proxy(readers.session, { get() { traps++; throw new Error("trap"); }, getPrototypeOf() { traps++; throw new Error("trap"); } });
  assert.throws(() => readInventorySummary(proxy as InventoryReaderSession), /foreign/u); assert.equal(traps, 0);
  assert.throws(() => readInventorySummary({ ...readers.session }), /foreign/u); assert.equal(traps, 0);
  const otherFactory = createExperimentalFactory("019c5d94-8666-7c34-8b45-5508b52c67ec"); const otherPrepared = acquire(otherFactory);
  assert.throws(
    () => createCompleteInventory(factory, prepared.manifest, otherPrepared.evidence,
      prepared.snapshot, prepared.projectLock),
    /consumed|foreign/u,
  );
  releaseReaderSession(readers.session);
  teardownExperimentalAuthority(otherPrepared.manifest); teardownExperimentalAuthority(otherPrepared.evidence);
  teardownExperimentalAuthority(otherPrepared.snapshot); teardownExperimentalAuthority(otherPrepared.projectLock);
  zeroLive(factory); zeroLive(otherFactory);
});
