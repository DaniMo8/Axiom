import assert from "node:assert/strict";
import { hash } from "node:crypto";
import test from "node:test";
import {
  beginExperimentalAcquisition,
  cancelExperimentalAcquisition,
  commitExperimentalAcquisition,
  copyLease,
  createCompleteInventory,
  createExperimentalFactory,
  inspectBoundaryPreflight,
  inspectCheckedBoundaryAdd,
  inspectLedger,
  readTerminalReceipt,
  releaseReaderSession,
  consumeCompleteInventory,
  setExperimentalFailpoint,
  type AcquisitionBundle,
  type ExperimentalFactory,
} from "../src/complete-publication-inventory-owner.ts";

const MIB = 1024 * 1024;
const MAX_FILE = 64 * MIB;
const MAX_TOTAL = 1024 * MIB;
const factoryId = "019c5d94-9661-7c34-8b45-5508b52c67ec";
const releaseSetId = "019c5d94-9662-7c34-8b45-5508b52c67ec";
const projectId = "019c5d94-9663-7c34-8b45-5508b52c67ec";
const sha = (bytes: Uint8Array): string => hash("sha256", bytes, "hex");

function freezeInput<T>(value: T): T {
  if (value && typeof value === "object" && !(value instanceof Uint8Array)) {
    for (const key of Object.keys(value)) freezeInput((value as Record<string, unknown>)[key]);
    Object.freeze(value);
  }
  return value;
}

function releaseId(index: number): string {
  return `019c${index.toString(16).padStart(4, "0")}-9664-7c34-8b45-${index.toString(16).padStart(12, "0")}`;
}

function makeBundle(
  releaseCount: number,
  rowCount: number,
  byteForRow: (index: number) => Uint8Array,
  digestForRow: (index: number) => string = () => "0".repeat(64),
): AcquisitionBundle {
  const manifest: Array<{ contractId: string; releaseId: string; files: Array<{
    path: string; sha256: string; bytes: Uint8Array;
  }> }> = [];
  const evidence: Array<{ contractId: string; releaseId: string; evidenceSha256: string }> = [];
  const members: Array<{ contractId: string; releaseId: string }> = [];
  const snapshotFiles: Array<{ path: string; sha256: string; length: number }> = [];
  const pins: Array<{ contractId: string; releaseId: string; evidenceSha256: string }> = [];
  let row = 0;
  for (let release = 0; release < releaseCount; release++) {
    const id = releaseId(release);
    const remainingReleases = releaseCount - release;
    const take = Math.max(1, Math.floor((rowCount - row) / remainingReleases));
    const files = [];
    for (let local = 0; local < take && row < rowCount; local++, row++) {
      const path = `payload/${row.toString().padStart(5, "0")}.bin`;
      const bytes = byteForRow(row);
      const digest = digestForRow(row);
      files.push({ path, sha256: digest, bytes });
      snapshotFiles.push({ path, sha256: digest, length: bytes.byteLength });
    }
    manifest.push({ contractId: "AX-TOOL-CAP-003", releaseId: id, files });
    evidence.push({ contractId: "AX-TOOL-CAP-003", releaseId: id, evidenceSha256: "1".repeat(64) });
    members.push({ contractId: "AX-TOOL-CAP-003", releaseId: id });
    pins.push({ contractId: "AX-TOOL-CAP-003", releaseId: id, evidenceSha256: "1".repeat(64) });
  }
  return freezeInput({ manifest, evidence, snapshot: { releaseSetId, members, files: snapshotFiles },
    projectLock: { projectId, revision: 1, pins } });
}

function preflightStop(value: AcquisitionBundle): { factory: ExperimentalFactory; owner: ReturnType<typeof beginExperimentalAcquisition> } {
  const factory = createExperimentalFactory(factoryId);
  const owner = beginExperimentalAcquisition(factory, 0);
  setExperimentalFailpoint(factory, "acquisition-after-preflight");
  assert.throws(() => commitExperimentalAcquisition(owner, value), /acquisition-after-preflight/u);
  assert.equal(inspectLedger(factory).acquisitionBytes, 0);
  assert.equal(inspectLedger(factory).copiedBytes, 0);
  return { factory, owner };
}

function settleStopped(factory: ExperimentalFactory, owner: ReturnType<typeof beginExperimentalAcquisition>): void {
  const receipt = cancelExperimentalAcquisition(owner);
  assert.equal(receipt.releasedBytes, 0);
  assert.equal(inspectLedger(factory).acquisitionReservations, 0);
  assert.equal(inspectLedger(factory).leases, 0);
}

test("release ceilings accept 1 and 256 then reject 257 before copy", () => {
  for (const count of [1, 256]) {
    const stopped = preflightStop(makeBundle(count, count, () => new Uint8Array(1)));
    settleStopped(stopped.factory, stopped.owner);
  }
  const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
  assert.throws(() => commitExperimentalAcquisition(owner, makeBundle(257, 257, () => new Uint8Array(1))), /release count/u);
  assert.equal(inspectLedger(factory).acquisitionBytes, 0); cancelExperimentalAcquisition(owner);
});

test("row ceilings accept 1 and 4096 then reject 4097 before copy", () => {
  for (const count of [1, 4096]) {
    const stopped = preflightStop(makeBundle(1, count, () => new Uint8Array(1)));
    settleStopped(stopped.factory, stopped.owner);
  }
  const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
  assert.throws(() => commitExperimentalAcquisition(owner, makeBundle(1, 4097, () => new Uint8Array(1))), /payload overflow/u);
  assert.equal(inspectLedger(factory).acquisitionBytes, 0); cancelExperimentalAcquisition(owner);
});

test("64 MiB file succeeds, +1 rejects, and caller/returned mutations do not alias", () => {
  const exact = new Uint8Array(MAX_FILE); const digest = sha(exact);
  const value = makeBundle(1, 1, () => exact, () => digest);
  const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
  const prepared = commitExperimentalAcquisition(owner, value);
  exact[0] = 7;
  const inventory = createCompleteInventory(factory, prepared.manifest, prepared.evidence, prepared.snapshot, prepared.projectLock);
  const reader = consumeCompleteInventory(inventory).session;
  const first = copyLease(reader, 0, 0); assert.equal(first[0], 0); first[0] = 9;
  assert.equal(copyLease(reader, 0, 0)[0], 0); releaseReaderSession(reader);

  const tooLargeFactory = createExperimentalFactory(factoryId);
  const tooLargeOwner = beginExperimentalAcquisition(tooLargeFactory, 0);
  assert.throws(() => commitExperimentalAcquisition(tooLargeOwner,
    makeBundle(1, 1, () => new Uint8Array(MAX_FILE + 1))), /file bytes/u);
  assert.equal(inspectLedger(tooLargeFactory).acquisitionBytes, 0); cancelExperimentalAcquisition(tooLargeOwner);
});

test("exact 1 GiB preflights using repeated 64 MiB views and +1 rejects pre-copy", () => {
  const sharedBacking = new ArrayBuffer(MAX_FILE);
  const exact = makeBundle(1, 16, () => new Uint8Array(sharedBacking));
  assert.deepEqual(inspectBoundaryPreflight(exact), { releases: 1, rows: 16, bytes: MAX_TOTAL });
  const stopped = preflightStop(exact); settleStopped(stopped.factory, stopped.owner);

  const over = makeBundle(1, 17, (index) => index < 16 ? new Uint8Array(sharedBacking) : new Uint8Array(1));
  const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
  assert.throws(() => commitExperimentalAcquisition(owner, over), /payload overflow/u);
  assert.equal(inspectLedger(factory).acquisitionBytes, 0); cancelExperimentalAcquisition(owner);
  assert.throws(() => inspectCheckedBoundaryAdd(Number.MAX_SAFE_INTEGER, 1, Number.MAX_SAFE_INTEGER), /overflow/u);
  assert.throws(() => inspectCheckedBoundaryAdd(MAX_TOTAL, 1, MAX_TOTAL), /overflow/u);
});

test("hostile byte containers and views are classified without copying", () => {
  const cases: Array<{ name: string; bytes: Uint8Array; pattern: RegExp }> = [];
  const detachedBuffer = new ArrayBuffer(8); const detached = new Uint8Array(detachedBuffer);
  structuredClone(detachedBuffer, { transfer: [detachedBuffer] });
  cases.push({ name: "detached", bytes: detached, pattern: /file bytes/u });
  if (typeof SharedArrayBuffer === "function") {
    cases.push({ name: "shared", bytes: new Uint8Array(new SharedArrayBuffer(8)), pattern: /file bytes/u });
  }
  class ByteSubclass extends Uint8Array {}
  cases.push({ name: "subclass", bytes: new ByteSubclass(8), pattern: /file bytes/u });
  const resizeConstructor = ArrayBuffer as unknown as { new(length: number, options: { maxByteLength: number }): ArrayBuffer };
  try {
    const resizable = new resizeConstructor(8, { maxByteLength: 16 });
    if ((resizable as ArrayBuffer & { resizable?: boolean }).resizable === true) {
      cases.push({ name: "resizable", bytes: new Uint8Array(resizable), pattern: /resizable/u });
    }
  } catch { /* Runtime does not support resizable ArrayBuffer construction. */ }
  for (const item of cases) {
    const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
    assert.throws(() => commitExperimentalAcquisition(owner, makeBundle(1, 1, () => item.bytes)), item.pattern, item.name);
    assert.equal(inspectLedger(factory).acquisitionBytes, 0); cancelExperimentalAcquisition(owner);
  }
  const backing = new Uint8Array([99, 1, 2, 3, 99]); const view = new Uint8Array(backing.buffer, 1, 3);
  assert.equal(inspectBoundaryPreflight(makeBundle(1, 1, () => view)).bytes, 3);
});

test("hash and post-copy failures retain exact cancellation evidence and settle ledgers", () => {
  const bytes = new Uint8Array([1, 2, 3]);
  for (const point of [null, "acquisition-after-copy"] as const) {
    const factory = createExperimentalFactory(factoryId); const owner = beginExperimentalAcquisition(factory, 0);
    const expected = point === null ? "f".repeat(64) : sha(bytes);
    const value = makeBundle(1, 1, () => bytes, () => expected);
    if (point) setExperimentalFailpoint(factory, point);
    assert.throws(() => commitExperimentalAcquisition(owner, value), point ? /acquisition-after-copy/u : /hash stale/u);
    assert.equal(readTerminalReceipt(owner).operation, "failure");
    const copied = inspectLedger(factory).acquisitionBytes;
    assert.equal(copied, bytes.byteLength);
    const receipt = cancelExperimentalAcquisition(owner);
    assert.equal(receipt.releasedBytes, copied);
    assert.equal(receipt.ledgerAfter.acquisitionBytes, 0);
    assert.equal(inspectLedger(factory).acquisitionReservations, 0);
  }
});
