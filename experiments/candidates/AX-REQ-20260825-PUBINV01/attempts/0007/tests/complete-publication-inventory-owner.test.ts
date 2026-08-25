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
  inspectEvidenceRetention,
  MAX_ACTIVE_RECEIPTS_PER_OWNER,
  MAX_INACTIVE_RECEIPTS_PER_OWNER,
  MAX_SETTLED_SESSION_TOMBSTONES,
  readFile,
  readInventorySummary,
  readProjectLock,
  readProjectLockPin,
  readReceiptHistory,
  readTerminalReceipt,
  reconcileReaderSession,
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
function freezeInput<T>(value: T): T {
  if (value && typeof value === "object" && !(value instanceof Uint8Array)) {
    for (const key of Object.keys(value)) freezeInput((value as Record<string, unknown>)[key]);
    Object.freeze(value);
  }
  return value;
}
function bundle(paths = ["build/a.glb", "build/b.glb"]): AcquisitionBundle {
  const first = file(paths[0]!); const second = file(paths[1]!);
  return freezeInput({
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
  });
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
  assert.equal(terminal.priorState, "session"); assert.match(terminal.ledgerAfterSha256, /^[a-f0-9]{64}$/u);
  assert.deepEqual(readTerminalReceipt(readers.session), terminal);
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
  const bad = structuredClone(bundle());
  bad.snapshot.files[1]!.length++;
  freezeInput(bad);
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

test("reader commit failpoint retains owner and the honest parent-only capability settles", () => {
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock);
  setExperimentalFailpoint(factory, "reader-before-commit");
  assert.throws(() => consumeCompleteInventory(inventory), /reader-before-commit/u);
  assert.equal(inspectLedger(factory).inventoryOwners, 1); assert.equal(inspectLedger(factory).readerSessions, 0);
  const readers = consumeCompleteInventory(inventory);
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

test("all positional permutations, duplicates, and nominal proxies reject before reservation", () => {
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
  const owners = [prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock] as const;
  function permutations(values: readonly unknown[]): unknown[][] {
    if (values.length === 0) return [[]];
    return values.flatMap((value, index) => permutations(values.filter((_, at) => at !== index)).map((tail) => [value, ...tail]));
  }
  for (const permutation of permutations(owners).slice(1)) {
    assert.throws(() => createCompleteInventory(factory, permutation[0] as never, permutation[1] as never,
      permutation[2] as never, permutation[3] as never), /positional|foreign/u);
    assert.equal(inspectLedger(factory).reservedSubordinates, 0);
  }
  for (let duplicate = 0; duplicate < 4; duplicate++) {
    const args = [...owners]; args[(duplicate + 1) % 4] = owners[duplicate] as never;
    assert.throws(() => createCompleteInventory(factory, args[0] as never, args[1] as never,
      args[2] as never, args[3] as never),
      /distinct|positional|foreign/u);
  }
  let traps = 0; const proxy = new Proxy(prepared.manifest, {
    get() { traps++; throw new Error("trap"); }, getPrototypeOf() { traps++; throw new Error("trap"); },
  });
  assert.throws(() => createCompleteInventory(factory, proxy, prepared.evidence, prepared.snapshot, prepared.projectLock), /positional|foreign/u);
  assert.equal(traps, 0);
  abandonCompleteInventory(createCompleteInventory(factory, ...owners)); zeroLive(factory);
});

test("raw stand-in exactness rejects symbols, non-enumerables, adornments, accessors, and custom array keys", () => {
  const variants: AcquisitionBundle[] = [];
  const symbol = structuredClone(bundle()); Object.defineProperty(symbol.manifest[0]!, Symbol("extra"), { value: 1 }); variants.push(freezeInput(symbol));
  const hidden = structuredClone(bundle()); Object.defineProperty(hidden.evidence[0]!, "hidden", { value: 1 }); variants.push(freezeInput(hidden));
  const adorned = structuredClone(bundle()); (adorned.snapshot as unknown as Record<string, unknown>)["extra"] = true; variants.push(freezeInput(adorned));
  const accessor = structuredClone(bundle());
  Object.defineProperty(accessor.projectLock.pins[0]!, "evidenceSha256",
    { enumerable: true, get: () => evidenceA });
  variants.push(freezeInput(accessor));
  const array = structuredClone(bundle()); Object.defineProperty(array.manifest, "extra", { value: 1 }); variants.push(freezeInput(array));
  for (const value of variants) {
    const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
    assert.throws(() => commitExperimentalAcquisition(owner, value), /exact|symbol|adorned|data/u);
    assert.equal(readTerminalReceipt(owner).operation, "failure"); cancelExperimentalAcquisition(owner); zeroLive(factory);
  }
});

test("governed 1024 path boundary and real one-segment AST identity work", () => {
  const valid = structuredClone(bundle(["a".repeat(1024), "z/valid"]));
  for (const collection of [valid.manifest, valid.evidence, valid.snapshot.members, valid.projectLock.pins]) {
    collection[0]!.contractId = "AX-AST-135";
  }
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory, freezeInput(valid));
  abandonCompleteInventory(createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock));
  zeroLive(factory);
  const rejected = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(rejected, 0);
  assert.throws(() => commitExperimentalAcquisition(owner, bundle(["a".repeat(1025), "z/valid"])), /portable path/u);
  cancelExperimentalAcquisition(owner); zeroLive(rejected);
});

test("parent-session reconciliation is identity-bound, receipted, reproducible, and replay-safe", () => {
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock);
  const readers = consumeCompleteInventory(inventory); const before = inspectLedger(factory);
  const receipt = reconcileReaderSession(factory, readers.session.sessionId);
  assert.equal(receipt.operation, "reader-reconcile"); assert.equal(receipt.factoryId, factoryId);
  assert.equal(receipt.ledgerBefore.readerSessions, before.readerSessions);
  assert.equal(receipt.ledgerAfterSha256, digest(enc.encode(Object.values(receipt.ledgerAfter).join("|"))));
  assert.deepEqual(readTerminalReceipt(readers.session), receipt);
  assert.throws(() => reconcileReaderSession(factory, readers.session.sessionId), /settled/u);
  assert.throws(() => releaseReaderSession(readers.session), /released/u); zeroLive(factory);
});

test("terminal failpoints retain prior authority and retry produces one ordered terminal receipt", () => {
  {
    const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
    setExperimentalFailpoint(factory, "acquisition-cancel-after-receipt-registration");
    assert.throws(() => cancelExperimentalAcquisition(owner), /acquisition-cancel-after-receipt-registration/u);
    assert.equal(inspectLedger(factory).acquisitionReservations, 1);
    assert.equal(readReceiptHistory(owner).length, 0);
    cancelExperimentalAcquisition(owner);
    assert.deepEqual(readReceiptHistory(owner).map((receipt) => receipt.operation), ["acquisition-cancel"]);
    zeroLive(factory);
  }
  {
    const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
    setExperimentalFailpoint(factory, "authority-teardown-after-receipt-registration");
    assert.throws(() => teardownExperimentalAuthority(prepared.evidence), /authority-teardown-after-receipt-registration/u);
    assert.equal(inspectLedger(factory).evidenceOwners, 1);
    teardownExperimentalAuthority(prepared.evidence);
    teardownExperimentalAuthority(prepared.manifest); teardownExperimentalAuthority(prepared.snapshot);
    teardownExperimentalAuthority(prepared.projectLock); zeroLive(factory);
  }
  {
    const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
    const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence,
      prepared.snapshot, prepared.projectLock);
    setExperimentalFailpoint(factory, "inventory-abandon-after-receipt-registration");
    assert.throws(() => abandonCompleteInventory(inventory), /inventory-abandon-after-receipt-registration/u);
    assert.equal(inspectLedger(factory).inventoryOwners, 1);
    abandonCompleteInventory(inventory); zeroLive(factory);
  }
});

test("registration boundaries precede authority transitions and allow deterministic retry", () => {
  const acquisitionPoints: ExperimentalFailpoint[] = [
    "acquisition-after-manifest-registration", "acquisition-after-evidence-registration",
    "acquisition-after-snapshot-registration", "acquisition-after-lock-registration",
    "acquisition-after-receipt-registration",
  ];
  for (const point of acquisitionPoints) {
    const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
    setExperimentalFailpoint(factory, point);
    assert.throws(() => commitExperimentalAcquisition(owner, bundle()), new RegExp(point, "u"));
    assert.equal(inspectLedger(factory).manifestOwners, 0); assert.equal(inspectLedger(factory).acquisitionReservations, 1);
    assert.deepEqual(readReceiptHistory(owner).map((receipt) => receipt.operation), ["failure"]);
    cancelExperimentalAcquisition(owner);
    assert.deepEqual(readReceiptHistory(owner).map((receipt) => receipt.operation), ["failure", "acquisition-cancel"]);
    zeroLive(factory);
  }

  for (const point of ["reader-after-session-registration", "reader-after-registry-registration"] as ExperimentalFailpoint[]) {
    const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
    const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence,
      prepared.snapshot, prepared.projectLock);
    setExperimentalFailpoint(factory, point); assert.throws(() => consumeCompleteInventory(inventory), new RegExp(point, "u"));
    assert.equal(inspectLedger(factory).inventoryOwners, 1); assert.equal(inspectLedger(factory).readerSessions, 0);
    const readers = consumeCompleteInventory(inventory); releaseReaderSession(readers.session); zeroLive(factory);
  }
});

test("composition rollback receipts have unique operations, exact four-owner digest, and append-only order", () => {
  const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
  for (const point of ["inventory-before-commit", "inventory-after-owner-registration"] as ExperimentalFailpoint[]) {
    setExperimentalFailpoint(factory, point);
    assert.throws(() => createCompleteInventory(factory, prepared.manifest, prepared.evidence,
      prepared.snapshot, prepared.projectLock), new RegExp(point, "u"));
    assert.equal(inspectLedger(factory).reservedSubordinates, 0);
  }
  const history = readReceiptHistory(prepared.manifest);
  assert.equal(history.length, 2); assert.notEqual(history[0]!.operationId, history[1]!.operationId);
  for (const receipt of history) {
    assert.equal(receipt.operation, "failure");
    if (receipt.operation !== "failure") continue;
    assert.equal(receipt.subordinateIdentities?.length, 4);
    const canonical = receipt.subordinateIdentities!.map((value) => `${value.length}:${value}`).join("|");
    assert.equal(receipt.subordinateSetSha256, digest(enc.encode(canonical)));
    assert.deepEqual(receipt.ledgerBefore, receipt.ledgerAfter);
  }
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence,
    prepared.snapshot, prepared.projectLock);
  abandonCompleteInventory(inventory); zeroLive(factory);
});

test("reader release and reconciliation receipt boundaries preserve retry and history", () => {
  for (const reconcile of [false, true]) {
    for (const point of (reconcile
      ? ["reader-reconcile-after-receipt-registration", "reader-reconcile-after-registry-delete"]
      : ["reader-release-after-receipt-registration", "reader-release-after-registry-delete"]) as ExperimentalFailpoint[]) {
      const factory = createExperimentalFactory(factoryId); const prepared = acquire(factory);
      const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence,
        prepared.snapshot, prepared.projectLock); const readers = consumeCompleteInventory(inventory);
      setExperimentalFailpoint(factory, point);
      const settle = () => reconcile
        ? reconcileReaderSession(factory, readers.session.sessionId)
        : releaseReaderSession(readers.session);
      assert.throws(settle, new RegExp(point, "u")); assert.equal(inspectLedger(factory).readerSessions, 1);
      assert.equal(readReceiptHistory(readers.session).length, 0); settle();
      assert.equal(readReceiptHistory(readers.session).length, 1); zeroLive(factory);
    }
  }
});

test("long failpoint retry history has unique occurrences, exact subjects, and refuses before mutation", () => {
  const factory = createExperimentalFactory(factoryId);
  const prepared = acquire(factory);
  const operationIds = new Set<string>();
  for (let index = 0; index < MAX_ACTIVE_RECEIPTS_PER_OWNER - 1; index++) {
    setExperimentalFailpoint(factory, "inventory-before-commit");
    assert.throws(() => createCompleteInventory(factory, prepared.manifest, prepared.evidence,
      prepared.snapshot, prepared.projectLock), /inventory-before-commit/u);
    const receipt = readTerminalReceipt(prepared.manifest);
    assert.equal(receipt.operation, "failure");
    if (receipt.operation !== "failure") throw new Error("expected composition failure receipt");
    assert.equal(receipt.identity, receipt.operationId);
    assert.ok(!operationIds.has(receipt.operationId));
    operationIds.add(receipt.operationId);
    const retention = inspectEvidenceRetention(factory, prepared.manifest);
    assert.ok(retention.inactiveReceipts <= MAX_INACTIVE_RECEIPTS_PER_OWNER);
    assert.equal(inspectLedger(factory).reservedSubordinates, 0);
  }
  const beforeRefusal = inspectLedger(factory);
  assert.throws(() => createCompleteInventory(factory, prepared.manifest, prepared.evidence,
    prepared.snapshot, prepared.projectLock), /receipt evidence capacity/u);
  const afterRefusal = inspectLedger(factory);
  assert.equal(afterRefusal.nextOrdinal, beforeRefusal.nextOrdinal, "capacity refusal reserves no occurrence");
  assert.equal(afterRefusal.reservedSubordinates, 0);
  assert.equal(readReceiptHistory(prepared.manifest).length, MAX_ACTIVE_RECEIPTS_PER_OWNER - 1);
  for (const owner of [prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock]) {
    const terminal = teardownExperimentalAuthority(owner);
    assert.ok(!operationIds.has(terminal.operationId));
    operationIds.add(terminal.operationId);
    assert.equal(readReceiptHistory(owner).length, MAX_ACTIVE_RECEIPTS_PER_OWNER);
  }
  zeroLive(factory);
  assert.equal(advanceExperimentalGeneration(factory, 0), 1);
});

test("subordinate settlement receipts bind the exact nominal subordinate identities", () => {
  const factory = createExperimentalFactory(factoryId);
  const prepared = acquire(factory);
  setExperimentalFailpoint(factory, "inventory-before-commit");
  assert.throws(() => createCompleteInventory(factory, prepared.manifest, prepared.evidence,
    prepared.snapshot, prepared.projectLock), /inventory-before-commit/u);
  const composition = readTerminalReceipt(prepared.manifest);
  assert.equal(composition.operation, "failure");
  if (composition.operation !== "failure") return;
  const owners = [prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock] as const;
  assert.equal(composition.subordinateIdentities?.length, owners.length);
  const operationIds = new Set([composition.operationId]);
  owners.forEach((owner, index) => {
    const receipt = teardownExperimentalAuthority(owner);
    assert.equal(receipt.identity, composition.subordinateIdentities![index]);
    assert.ok(!operationIds.has(receipt.operationId));
    operationIds.add(receipt.operationId);
  });
  zeroLive(factory);
  assert.equal(advanceExperimentalGeneration(factory, 0), 1);
});

test("many settled sessions compact tombstones without losing nominal terminal evidence", () => {
  const factory = createExperimentalFactory(factoryId);
  const sessions: InventoryReaderSession[] = [];
  const operationIds = new Set<string>();
  const churn = MAX_SETTLED_SESSION_TOMBSTONES * 3;
  for (let index = 0; index < churn; index++) {
    const prepared = acquire(factory);
    const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence,
      prepared.snapshot, prepared.projectLock);
    const readers = consumeCompleteInventory(inventory);
    sessions.push(readers.session);
    const receipt = releaseReaderSession(readers.session);
    assert.equal(receipt.identity, readers.session.sessionId);
    assert.ok(!operationIds.has(receipt.operationId));
    operationIds.add(receipt.operationId);
    const retention = inspectEvidenceRetention(factory, readers.session);
    assert.equal(retention.activeReceipts, 1);
    assert.equal(retention.inactiveReceipts, 0);
    assert.ok(inspectEvidenceRetention(factory).settledSessionTombstones
      <= MAX_SETTLED_SESSION_TOMBSTONES);
    zeroLive(factory);
  }
  assert.equal(inspectEvidenceRetention(factory).settledSessionTombstones,
    MAX_SETTLED_SESSION_TOMBSTONES);
  for (const session of sessions) {
    const receipt = readTerminalReceipt(session);
    assert.equal(receipt.operation, "reader-release");
    if (receipt.operation !== "reader-release") throw new Error("expected reader release receipt");
    assert.equal(receipt.identity, session.sessionId);
  }
  assert.equal(operationIds.size, churn);
  assert.equal(advanceExperimentalGeneration(factory, 0), 1);
});

test("pre-registered latest cell preserves the prior receipt when scalar activation fails", () => {
  const factory = createExperimentalFactory(factoryId);
  const prepared = acquire(factory);
  setExperimentalFailpoint(factory, "inventory-before-commit");
  assert.throws(() => createCompleteInventory(factory, prepared.manifest, prepared.evidence,
    prepared.snapshot, prepared.projectLock), /inventory-before-commit/u);
  const prior = readTerminalReceipt(prepared.manifest);
  assert.equal(prior.operation, "failure");
  const mismatched = acquire(factory, bundle(["build/c.glb", "build/d.glb"]));
  setExperimentalFailpoint(factory, "receipt-before-scalar-activation");
  assert.throws(() => createCompleteInventory(factory, prepared.manifest, prepared.evidence,
    mismatched.snapshot, mismatched.projectLock), /receipt-before-scalar-activation/u);
  assert.strictEqual(readTerminalReceipt(prepared.manifest), prior);
  assert.equal(readReceiptHistory(prepared.manifest).length, 1);
  for (const owner of [prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock,
    mismatched.manifest, mismatched.evidence, mismatched.snapshot, mismatched.projectLock]) {
    teardownExperimentalAuthority(owner);
  }
  zeroLive(factory);
});

test("full and wrapped tombstone ring preserves prior indexed evidence until scalar commit", () => {
  const factory = createExperimentalFactory(factoryId);
  const settled: InventoryReaderSession[] = [];
  for (let index = 0; index < MAX_SETTLED_SESSION_TOMBSTONES; index++) {
    const prepared = acquire(factory);
    const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence,
      prepared.snapshot, prepared.projectLock);
    const reader = consumeCompleteInventory(inventory).session;
    releaseReaderSession(reader);
    settled.push(reader);
  }
  const priorIds = inspectEvidenceRetention(factory).settledSessionIds;
  assert.deepEqual(priorIds, settled.map((owner) => owner.sessionId));
  const prepared = acquire(factory);
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence,
    prepared.snapshot, prepared.projectLock);
  const replacement = consumeCompleteInventory(inventory).session;
  for (const point of ["reader-settle-before-cell-selection",
    "reader-settle-before-cell-activation"] as ExperimentalFailpoint[]) {
    setExperimentalFailpoint(factory, point);
    assert.throws(() => releaseReaderSession(replacement), new RegExp(point, "u"));
    assert.deepEqual(inspectEvidenceRetention(factory).settledSessionIds, priorIds);
    assert.equal(inspectEvidenceRetention(factory).activeSessions, 1);
  }
  releaseReaderSession(replacement);
  assert.deepEqual(inspectEvidenceRetention(factory).settledSessionIds,
    [...priorIds.slice(1), replacement.sessionId]);
  for (let index = 0; index < MAX_SETTLED_SESSION_TOMBSTONES + 3; index++) {
    const nextPrepared = acquire(factory);
    const nextInventory = createCompleteInventory(factory, nextPrepared.manifest, nextPrepared.evidence,
      nextPrepared.snapshot, nextPrepared.projectLock);
    const reader = consumeCompleteInventory(nextInventory).session;
    if (index % 2 === 0) reconcileReaderSession(factory, reader.sessionId);
    else releaseReaderSession(reader);
  }
  const afterWrap = inspectEvidenceRetention(factory);
  assert.equal(afterWrap.settledSessionTombstones, MAX_SETTLED_SESSION_TOMBSTONES);
  assert.equal(new Set(afterWrap.settledSessionIds).size, MAX_SETTLED_SESSION_TOMBSTONES);
  for (const owner of settled) assert.equal(readTerminalReceipt(owner).operation, "reader-release");
  zeroLive(factory);
});
