import { hash } from "node:crypto";

const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
// Stand-in allow-list mirrors the real approved identities used by this experiment.
// Authentic adapters must resolve these through the governed registry.
const CONTRACT = /^(?:AX-AST-135|AX-TOOL-CAP-(?:003|015))$/u;
const HASH = /^[a-f0-9]{64}$/u;
const DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;
const FORBIDDEN = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff\ufffe\uffff]/u;
const MAX_RELEASES = 256;
const MAX_ROWS = 4096;
const MAX_FILE = 64 * 1024 * 1024;
const MAX_BYTES = 1024 * 1024 * 1024;
export const MAX_ACTIVE_RECEIPTS_PER_OWNER = 32;
export const MAX_INACTIVE_RECEIPTS_PER_OWNER = 1;
export const MAX_ACTIVE_READER_SESSIONS = 64;
export const MAX_SETTLED_SESSION_TOMBSTONES = 32;
const encoder = new TextEncoder();

export interface ExperimentalFactory { readonly factoryId: string }
export interface AcquisitionOwner { readonly kind: "acquisition-reservation"; readonly acquisitionId: string }
export interface ExperimentalManifestOwner { readonly kind: "manifest-stand-in" }
export interface ExperimentalEvidenceOwner { readonly kind: "evidence-stand-in" }
export interface ExperimentalSnapshotOwner { readonly kind: "snapshot-stand-in" }
export interface ExperimentalProjectLockOwner { readonly kind: "project-lock-stand-in" }
export interface CompleteInventoryOwner {
  readonly inventoryId: string;
  readonly generation: number;
  readonly membershipSha256: string;
}
export interface InventoryReaderSession { readonly sessionId: string }

export type ExperimentalFailpoint =
  | "acquisition-after-copy"
  | "acquisition-before-commit"
  | "acquisition-after-manifest-registration"
  | "acquisition-after-evidence-registration"
  | "acquisition-after-snapshot-registration"
  | "acquisition-after-lock-registration"
  | "acquisition-after-receipt-registration"
  | "acquisition-cancel-after-receipt-registration"
  | "authority-teardown-after-receipt-registration"
  | "inventory-before-commit"
  | "inventory-after-owner-registration"
  | "inventory-after-receipt-registration"
  | "inventory-abandon-after-receipt-registration"
  | "reader-before-commit"
  | "reader-after-session-registration"
  | "reader-after-registry-registration"
  | "reader-release-after-receipt-registration"
  | "reader-release-after-registry-delete"
  | "reader-reconcile-after-receipt-registration"
  | "reader-reconcile-after-registry-delete"
  | "receipt-before-scalar-activation"
  | "reader-settle-before-cell-selection"
  | "reader-settle-before-cell-activation";

type FileInput = { path: string; sha256: string; bytes: Uint8Array };
type ManifestInput = { contractId: string; releaseId: string; files: readonly FileInput[] };
type EvidenceInput = { contractId: string; releaseId: string; evidenceSha256: string };
type SnapshotFileInput = { path: string; sha256: string; length: number };
type PinInput = EvidenceInput;
export type AcquisitionBundle = {
  manifest: readonly ManifestInput[];
  evidence: readonly EvidenceInput[];
  snapshot: {
    releaseSetId: string;
    members: readonly { contractId: string; releaseId: string }[];
    files: readonly SnapshotFileInput[];
  };
  projectLock: {
    projectId: string;
    revision: number;
    pins: readonly PinInput[];
  };
};
type FileRow = { path: string; sha256: string; length: number; bytes: Uint8Array; uniqueOutputIndex: number };
type Release = { contractId: string; releaseId: string; evidenceSha256: string; files: readonly FileRow[] };
type Slot<T> = {
  factory: ExperimentalFactory;
  generation: number;
  value: T;
  status: "available" | "reserved" | "consumed" | "released";
  reservation: object | null;
  identity: string;
};
type Ledger = {
  acquisitionReservations: number;
  acquisitionBytes: number;
  manifestOwners: number;
  evidenceOwners: number;
  snapshotOwners: number;
  lockOwners: number;
  reservedSubordinates: number;
  consumedSubordinates: number;
  inventoryOwners: number;
  readerSessions: number;
  leases: number;
  leasedBytes: number;
  copiedBytes: number;
  releasedBytes: number;
};
type State = Ledger & { factoryId: string; generation: number; nextOrdinal: number; failpoint: ExperimentalFailpoint | null };
type ManifestValue = readonly Omit<Release, "evidenceSha256">[];
type EvidenceValue = readonly EvidenceInput[];
type SnapshotValue = {
  releaseSetId: string;
  members: readonly { contractId: string; releaseId: string }[];
  files: readonly SnapshotFileInput[];
};
type LockValue = { projectId: string; revision: number; pins: readonly PinInput[] };
type Inventory = {
  factory: ExperimentalFactory;
  generation: number;
  releases: readonly Release[];
  releaseSetId: string;
  projectId: string;
  revision: number;
  inventoryId: string;
  membershipSha256: string;
  subordinateSetSha256: string;
  lockSha256: string;
  leases: number;
  bytes: number;
  status: "owned" | "session" | "released";
};
type Session = {
  inventory: CompleteInventoryOwner;
  active: boolean;
  released: boolean;
  activeIndex: number;
  tombstone: SessionTombstone;
};

export type SettlementReceipt = Readonly<{
  operation: "acquisition-cancel" | "authority-teardown" | "inventory-abandon" | "reader-release" | "reader-reconcile";
  operationId: string;
  factoryId: string;
  generation: number;
  identity: string;
  subordinateSetSha256: string;
  priorState: string;
  terminalState: "released" | "cancelled";
  releasedLeases: number;
  releasedBytes: number;
  ledgerBefore: Readonly<Ledger>;
  ledgerAfter: Readonly<Ledger>;
  ledgerBeforeSha256: string;
  ledgerAfterSha256: string;
}>;

const states = new WeakMap<object, State>();
const acquisitions = new WeakMap<object, {
  factory: ExperimentalFactory;
  acquisitionId: string;
  generation: number;
  status: "reserved" | "committed" | "cancelled";
  pendingCopies: Uint8Array[];
  pendingBytes: number;
}>();
const manifests = new WeakMap<object, Slot<ManifestValue>>();
const evidences = new WeakMap<object, Slot<EvidenceValue>>();
const snapshots = new WeakMap<object, Slot<SnapshotValue>>();
const locks = new WeakMap<object, Slot<LockValue>>();
const inventories = new WeakMap<object, Inventory>();
const sessions = new WeakMap<object, Session>();
type Receipt = Readonly<SettlementReceipt | AcquisitionCommitReceipt | FailureReceipt>;
type LatestReceiptCell = { receipt: Receipt | null };
const terminalReceiptCells = new WeakMap<object, LatestReceiptCell>();
type ReceiptEntry = { readonly owner: object; readonly receipt: Receipt; readonly latest: LatestReceiptCell; active: boolean };
const receiptHistories = new WeakMap<object, ReceiptEntry[]>();
type SessionTombstone = { readonly sessionId: string; readonly owner: InventoryReaderSession };
type SessionRegistry = {
  readonly activeCells: (InventoryReaderSession | null)[];
  readonly settledCells: (SessionTombstone | null)[];
  settledCount: number;
  settledCursor: number;
};
const sessionRegistries = new WeakMap<object, SessionRegistry>();

const token = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
function registerReceiptOwner(owner: object): void {
  if (receiptHistories.has(owner)) return;
  const latest: LatestReceiptCell = { receipt: null };
  // Both registries are complete before any receipt can be staged or activated.
  terminalReceiptCells.set(owner, latest);
  receiptHistories.set(owner, []);
}
function prepareReceiptAdmission(owner: object, slots = 1): void {
  const history = receiptHistories.get(owner);
  if (!history) throw new TypeError("receipt owner is not registered");
  let write = 0; let active = 0; let inactive = 0;
  for (const entry of history) {
    if (entry.active) { history[write++] = entry; active++; }
    else if (inactive < MAX_INACTIVE_RECEIPTS_PER_OWNER) { history[write++] = entry; inactive++; }
  }
  history.length = write;
  if (active + slots > MAX_ACTIVE_RECEIPTS_PER_OWNER) {
    throw new RangeError("active receipt evidence capacity exhausted");
  }
  if (history.length + slots > MAX_ACTIVE_RECEIPTS_PER_OWNER + MAX_INACTIVE_RECEIPTS_PER_OWNER) {
    throw new RangeError("receipt staging capacity exhausted");
  }
}
function stageReceipt(owner: object, receipt: Receipt): ReceiptEntry {
  const history = receiptHistories.get(owner)!;
  const latest = terminalReceiptCells.get(owner);
  if (!latest) throw new TypeError("receipt owner is not registered");
  const entry: ReceiptEntry = { owner, receipt, latest, active: false };
  history.push(entry);
  return entry;
}
function activateReceipt(s: State, entry: ReceiptEntry): void {
  trip(s, "receipt-before-scalar-activation");
  entry.latest.receipt = entry.receipt;
  entry.active = true;
}
const shaBytes = (value: Uint8Array): string => hash("sha256", value, "hex");
const shaText = (value: string): string => shaBytes(encoder.encode(value));
function checkedAdd(a: number, b: number, limit = Number.MAX_SAFE_INTEGER): number {
  const value = a + b;
  if (!Number.isSafeInteger(value) || value > limit) throw new RangeError("checked ledger overflow");
  return value;
}
function checkedSub(a: number, b: number): number {
  if (!Number.isSafeInteger(b) || b < 0 || b > a) throw new RangeError("checked ledger underflow");
  return a - b;
}
function reserveReceiptOccurrence(s: State, operation: string, subjectIdentity: string): string {
  const ordinal = checkedAdd(s.nextOrdinal, 1);
  const operationId = shaText(`${s.factoryId}|${s.generation}|receipt|${ordinal}|${operation}|${subjectIdentity}`);
  s.nextOrdinal = ordinal;
  return operationId;
}
function state(factory: ExperimentalFactory): State {
  const value = states.get(factory as object);
  if (!value) throw new TypeError("foreign factory");
  return value;
}
function ledgerText(s: State): string {
  return [s.generation, s.acquisitionReservations, s.acquisitionBytes, s.manifestOwners, s.evidenceOwners,
    s.snapshotOwners, s.lockOwners, s.reservedSubordinates, s.consumedSubordinates,
    s.inventoryOwners, s.readerSessions, s.leases, s.leasedBytes, s.copiedBytes,
    s.releasedBytes].join("|");
}
function ledgerProjection(s: State, overrides: Partial<Ledger> = {}): Readonly<Ledger> {
  return token({ acquisitionReservations: overrides.acquisitionReservations ?? s.acquisitionReservations,
    acquisitionBytes: overrides.acquisitionBytes ?? s.acquisitionBytes,
    manifestOwners: overrides.manifestOwners ?? s.manifestOwners,
    evidenceOwners: overrides.evidenceOwners ?? s.evidenceOwners,
    snapshotOwners: overrides.snapshotOwners ?? s.snapshotOwners,
    lockOwners: overrides.lockOwners ?? s.lockOwners,
    reservedSubordinates: overrides.reservedSubordinates ?? s.reservedSubordinates,
    consumedSubordinates: overrides.consumedSubordinates ?? s.consumedSubordinates,
    inventoryOwners: overrides.inventoryOwners ?? s.inventoryOwners,
    readerSessions: overrides.readerSessions ?? s.readerSessions,
    leases: overrides.leases ?? s.leases, leasedBytes: overrides.leasedBytes ?? s.leasedBytes,
    copiedBytes: overrides.copiedBytes ?? s.copiedBytes, releasedBytes: overrides.releasedBytes ?? s.releasedBytes });
}
function ledgerProjectionText(value: Ledger): string { return Object.values(value).join("|"); }
export type FailureReceipt = Readonly<{ operation: "failure"; operationId: string; factoryId: string;
  generation: number; identity: string; phase: string; reason: string; ledger: Readonly<Ledger>; ledgerSha256: string;
  subordinateSetSha256?: string; subordinateIdentities?: readonly string[]; ledgerBefore?: Readonly<Ledger>;
  ledgerAfter?: Readonly<Ledger>; ledgerBeforeSha256?: string; ledgerAfterSha256?: string }>;
export type AcquisitionCommitReceipt = Readonly<{ operation: "acquisition-commit"; operationId: string;
  factoryId: string; acquisitionId: string; generation: number; subordinateSetSha256: string;
  copiedBytes: number; leases: number; ledgerBefore: Readonly<Ledger>; ledgerAfter: Readonly<Ledger>;
  ledgerBeforeSha256: string; ledgerAfterSha256: string }>;
function preparedReceipt(
  s: State,
  operation: SettlementReceipt["operation"],
  identity: string,
  priorState: string,
  releasedLeases: number,
  releasedBytes: number,
  terminalState: SettlementReceipt["terminalState"] = "released",
  overrides: Partial<Ledger> = {},
  subordinateSetSha256 = shaText(identity),
): SettlementReceipt {
  const before = ledgerProjection(s); const after = ledgerProjection(s, overrides);
  const operationId = reserveReceiptOccurrence(s, operation, identity);
  return token({ operation, operationId, factoryId: s.factoryId, generation: s.generation, identity,
    subordinateSetSha256, priorState, terminalState, releasedLeases, releasedBytes,
    ledgerBefore: before, ledgerAfter: after, ledgerBeforeSha256: shaText(ledgerProjectionText(before)),
    ledgerAfterSha256: shaText(ledgerProjectionText(after)) });
}
function trip(s: State, point: ExperimentalFailpoint): void {
  if (s.failpoint === point) {
    s.failpoint = null;
    throw new Error(`experimental failpoint: ${point}`);
  }
}
function ensureGeneration(factory: ExperimentalFactory, generation: number): State {
  const s = state(factory);
  if (!Number.isSafeInteger(generation) || generation !== s.generation) throw new RangeError("generation stale");
  return s;
}
function ownData(record: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError(`plain data required: ${key}`);
  return descriptor.value;
}
function exactRecord(record: unknown, keys: readonly string[]): asserts record is Record<string, unknown> {
  if (record === null || typeof record !== "object" || Object.getPrototypeOf(record) !== Object.prototype) {
    throw new TypeError("plain record required");
  }
  if (!Object.isFrozen(record)) throw new TypeError("frozen record required");
  if (Object.getOwnPropertySymbols(record).length !== 0) throw new TypeError("symbol adornment forbidden");
  const actual = Object.getOwnPropertyNames(record).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new TypeError("exact record schema required");
  }
  for (const key of keys) ownData(record, key);
}
function exactArray(value: unknown): asserts value is readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) throw new TypeError("plain array required");
  if (!Object.isFrozen(value) || Object.getOwnPropertySymbols(value).length !== 0) throw new TypeError("frozen exact array required");
  const names = Object.getOwnPropertyNames(value);
  if (names.length !== value.length + 1 || names[names.length - 1] !== "length") throw new TypeError("adorned array forbidden");
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor)) throw new TypeError("dense data array required");
  }
}
function portablePath(value: unknown): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 1024 || value !== value.normalize("NFC")
    || value.startsWith("/") || value.includes("\\") || value.includes(":") || FORBIDDEN.test(value)) {
    throw new RangeError("portable path");
  }
  for (let index = 0; index < value.length; index++) {
    const unit = value.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(++index);
      if (!(next >= 0xdc00 && next <= 0xdfff)) throw new RangeError("portable path");
    } else if (unit >= 0xdc00 && unit <= 0xdfff) throw new RangeError("portable path");
  }
  const parts = value.split("/");
  for (const part of parts) {
    if (!part || part === "." || part === ".." || /[. ]$/u.test(part) || DEVICE.test(part)) throw new RangeError("portable path");
    for (const character of part) {
      const point = character.codePointAt(0)!;
      if ((point >= 0xfdd0 && point <= 0xfdef) || (point & 0xffff) === 0xfffe || (point & 0xffff) === 0xffff) {
        throw new RangeError("portable path");
      }
    }
  }
  return value;
}
function identity(contractId: unknown, releaseId: unknown): { contractId: string; releaseId: string; key: string } {
  if (typeof contractId !== "string" || typeof releaseId !== "string" || !CONTRACT.test(contractId) || !UUID7.test(releaseId)) {
    throw new RangeError("release identity");
  }
  return { contractId, releaseId, key: `${contractId}\0${releaseId}` };
}
function fixedMembership(
  generation: number,
  releaseSetId: string,
  releases: readonly Release[],
  projectId: string,
  revision: number,
): string {
  const fields: string[] = ["PUBINV01", String(generation), releaseSetId, String(releases.length)];
  for (const release of releases) {
    fields.push(release.contractId, release.releaseId, release.evidenceSha256, String(release.files.length));
    for (const file of release.files) fields.push(file.path, file.sha256, String(file.length), String(file.uniqueOutputIndex));
  }
  fields.push(projectId, String(revision));
  return fields.map((field) => `${encoder.encode(field).byteLength}:${field}`).join("|");
}

export function createExperimentalFactory(factoryId: string, generation = 0): ExperimentalFactory {
  if (!UUID7.test(factoryId) || !Number.isSafeInteger(generation) || generation < 0) throw new RangeError("factory identity");
  const result = token({ factoryId });
  states.set(result, { factoryId, generation, nextOrdinal: 0, failpoint: null, acquisitionReservations: 0, acquisitionBytes: 0,
    manifestOwners: 0, evidenceOwners: 0, snapshotOwners: 0, lockOwners: 0,
    reservedSubordinates: 0, consumedSubordinates: 0, inventoryOwners: 0,
    readerSessions: 0, leases: 0, leasedBytes: 0, copiedBytes: 0, releasedBytes: 0 });
  sessionRegistries.set(result, {
    activeCells: Array.from({ length: MAX_ACTIVE_READER_SESSIONS }, () => null),
    settledCells: Array.from({ length: MAX_SETTLED_SESSION_TOMBSTONES }, () => null),
    settledCount: 0,
    settledCursor: 0,
  });
  return result;
}
export function setExperimentalFailpoint(factory: ExperimentalFactory, point: ExperimentalFailpoint | null): void {
  state(factory).failpoint = point;
}
export function advanceExperimentalGeneration(factory: ExperimentalFactory, expected: number): number {
  const s = state(factory);
  if (s.generation !== expected || expected === Number.MAX_SAFE_INTEGER) throw new RangeError("generation stale");
  const live = s.acquisitionReservations + s.acquisitionBytes + s.manifestOwners + s.evidenceOwners + s.snapshotOwners
    + s.lockOwners + s.reservedSubordinates + s.consumedSubordinates + s.inventoryOwners
    + s.readerSessions + s.leases + s.leasedBytes;
  if (live !== 0) throw new RangeError("generation has live authority");
  s.generation++;
  return s.generation;
}

export function beginExperimentalAcquisition(factory: ExperimentalFactory, generation: number): AcquisitionOwner {
  const s = ensureGeneration(factory, generation);
  const ordinal = checkedAdd(s.nextOrdinal, 1);
  const acquisitionId = shaText(`${factory.factoryId}|${generation}|acquisition|${ordinal}`);
  const owner = token({ kind: "acquisition-reservation" as const, acquisitionId });
  registerReceiptOwner(owner);
  acquisitions.set(owner, { factory, acquisitionId, generation, status: "reserved", pendingCopies: [], pendingBytes: 0 });
  s.nextOrdinal = ordinal;
  s.acquisitionReservations = checkedAdd(s.acquisitionReservations, 1);
  return owner;
}

type Preflight = {
  manifest: readonly { contractId: string; releaseId: string; files: readonly { path: string; sha256: string; bytes: Uint8Array }[] }[];
  evidence: readonly EvidenceInput[];
  snapshot: SnapshotValue;
  lock: LockValue;
  rows: number;
  bytes: number;
};
function preflightBundle(raw: AcquisitionBundle): Preflight {
  exactRecord(raw, ["manifest", "evidence", "snapshot", "projectLock"]);
  const manifestRaw = ownData(raw, "manifest"); const evidenceRaw = ownData(raw, "evidence");
  const snapshotRaw = ownData(raw, "snapshot"); const lockRaw = ownData(raw, "projectLock");
  exactArray(manifestRaw); exactArray(evidenceRaw);
  if (manifestRaw.length < 1 || manifestRaw.length > MAX_RELEASES || evidenceRaw.length !== manifestRaw.length) {
    throw new RangeError("release count");
  }
  let rows = 0, bytes = 0, priorRelease = "", priorGlobalPath = "";
  const manifest: { contractId: string; releaseId: string; files: { path: string; sha256: string; bytes: Uint8Array }[] }[] = [];
  for (const releaseRaw of manifestRaw) {
    exactRecord(releaseRaw, ["contractId", "releaseId", "files"]);
    const id = identity(ownData(releaseRaw, "contractId"), ownData(releaseRaw, "releaseId"));
    if (id.key <= priorRelease) throw new RangeError("canonical release order or duplicate");
    priorRelease = id.key;
    const filesRaw = ownData(releaseRaw, "files"); exactArray(filesRaw);
    if (filesRaw.length < 1) throw new RangeError("file count");
    const files: { path: string; sha256: string; bytes: Uint8Array }[] = [];
    for (const fileRaw of filesRaw) {
      exactRecord(fileRaw, ["path", "sha256", "bytes"]);
      const path = portablePath(ownData(fileRaw, "path"));
      // Binding contract says duplicate inputs reject; strict global rejection is intentional.
      if (path <= priorGlobalPath) throw new RangeError("canonical global path order or duplicate");
      priorGlobalPath = path;
      const digest = ownData(fileRaw, "sha256"); const source = ownData(fileRaw, "bytes");
      if (typeof digest !== "string" || !HASH.test(digest) || !(source instanceof Uint8Array)
        || Object.getPrototypeOf(source) !== Uint8Array.prototype
        || Object.getPrototypeOf(source.buffer) !== ArrayBuffer.prototype
        || source.byteLength < 1 || source.byteLength > MAX_FILE) throw new RangeError("file bytes");
      const buffer = source.buffer as ArrayBuffer & { resizable?: boolean };
      if (buffer.resizable === true) throw new RangeError("resizable bytes unsupported");
      rows = checkedAdd(rows, 1, MAX_ROWS); bytes = checkedAdd(bytes, source.byteLength, MAX_BYTES);
      files.push({ path, sha256: digest, bytes: source });
    }
    manifest.push({ contractId: id.contractId, releaseId: id.releaseId, files });
  }
  const evidence: EvidenceInput[] = []; let priorEvidence = "";
  for (const evidenceRow of evidenceRaw) {
    exactRecord(evidenceRow, ["contractId", "releaseId", "evidenceSha256"]);
    const id = identity(ownData(evidenceRow, "contractId"), ownData(evidenceRow, "releaseId"));
    const digest = ownData(evidenceRow, "evidenceSha256");
    if (id.key <= priorEvidence || typeof digest !== "string" || !HASH.test(digest)) throw new RangeError("canonical evidence");
    priorEvidence = id.key; evidence.push({ contractId: id.contractId, releaseId: id.releaseId, evidenceSha256: digest });
  }
  exactRecord(snapshotRaw, ["releaseSetId", "members", "files"]);
  const releaseSetId = ownData(snapshotRaw, "releaseSetId"); const memberRaw = ownData(snapshotRaw, "members");
  const snapshotFilesRaw = ownData(snapshotRaw, "files"); exactArray(memberRaw); exactArray(snapshotFilesRaw);
  if (typeof releaseSetId !== "string" || !UUID7.test(releaseSetId) || memberRaw.length !== manifest.length
    || snapshotFilesRaw.length !== rows) throw new RangeError("snapshot limits");
  const members: { contractId: string; releaseId: string }[] = []; let priorMember = "";
  for (const member of memberRaw) {
    exactRecord(member, ["contractId", "releaseId"]);
    const id = identity(ownData(member, "contractId"), ownData(member, "releaseId"));
    if (id.key <= priorMember) throw new RangeError("canonical members"); priorMember = id.key;
    members.push({ contractId: id.contractId, releaseId: id.releaseId });
  }
  const snapshotFiles: SnapshotFileInput[] = []; let priorPath = "", snapshotBytes = 0;
  for (const fileRow of snapshotFilesRaw) {
    exactRecord(fileRow, ["path", "sha256", "length"]);
    const path = portablePath(ownData(fileRow, "path")); const digest = ownData(fileRow, "sha256"); const length = ownData(fileRow, "length");
    if (path <= priorPath || typeof digest !== "string" || !HASH.test(digest) || !Number.isSafeInteger(length)
      || (length as number) < 1 || (length as number) > MAX_FILE) throw new RangeError("canonical snapshot files");
    priorPath = path; snapshotBytes = checkedAdd(snapshotBytes, length as number, MAX_BYTES);
    snapshotFiles.push({ path, sha256: digest, length: length as number });
  }
  if (snapshotBytes !== bytes) throw new RangeError("snapshot byte total mismatch");
  exactRecord(lockRaw, ["projectId", "revision", "pins"]);
  const projectId = ownData(lockRaw, "projectId"); const revision = ownData(lockRaw, "revision"); const pinRaw = ownData(lockRaw, "pins");
  exactArray(pinRaw);
  if (typeof projectId !== "string" || !UUID7.test(projectId) || !Number.isSafeInteger(revision) || (revision as number) < 0
    || pinRaw.length !== manifest.length) throw new RangeError("lock identity");
  const pins: PinInput[] = []; let priorPin = "";
  for (const pin of pinRaw) {
    exactRecord(pin, ["contractId", "releaseId", "evidenceSha256"]);
    const id = identity(ownData(pin, "contractId"), ownData(pin, "releaseId")); const digest = ownData(pin, "evidenceSha256");
    if (id.key <= priorPin || typeof digest !== "string" || !HASH.test(digest)) throw new RangeError("canonical pins");
    priorPin = id.key; pins.push({ contractId: id.contractId, releaseId: id.releaseId, evidenceSha256: digest });
  }
  return { manifest, evidence, snapshot: { releaseSetId, members, files: snapshotFiles },
    lock: { projectId, revision: revision as number, pins }, rows, bytes };
}

function commitExperimentalAcquisitionInternal(owner: AcquisitionOwner, raw: AcquisitionBundle): Readonly<{
  manifest: ExperimentalManifestOwner;
  evidence: ExperimentalEvidenceOwner;
  snapshot: ExperimentalSnapshotOwner;
  projectLock: ExperimentalProjectLockOwner;
  receipt: AcquisitionCommitReceipt;
}> {
  const acquisition = acquisitions.get(owner as object);
  if (!acquisition || acquisition.status !== "reserved") throw new TypeError("foreign or settled acquisition");
  const s = ensureGeneration(acquisition.factory, acquisition.generation);
  if (acquisition.pendingBytes !== 0) throw new TypeError("failed acquisition must be cancelled");
  const prepared = preflightBundle(raw);
  const releases: Omit<Release, "evidenceSha256">[] = []; let copiedBytes = 0;
  for (const release of prepared.manifest) {
    const files: FileRow[] = [];
    for (const file of release.files) {
      const bytes = Uint8Array.prototype.slice.call(file.bytes) as Uint8Array;
      acquisition.pendingCopies.push(bytes);
      acquisition.pendingBytes = checkedAdd(acquisition.pendingBytes, bytes.byteLength, MAX_BYTES);
      s.acquisitionBytes = checkedAdd(s.acquisitionBytes, bytes.byteLength, MAX_BYTES);
      if (shaBytes(bytes) !== file.sha256) throw new RangeError("file hash stale");
      copiedBytes = checkedAdd(copiedBytes, bytes.byteLength, MAX_BYTES);
      files.push(token({ path: file.path, sha256: file.sha256, length: bytes.length, bytes, uniqueOutputIndex: files.length }));
    }
    releases.push(token({ contractId: release.contractId, releaseId: release.releaseId, files: token(files) }));
  }
  trip(s, "acquisition-after-copy");
  const manifest = token({ kind: "manifest-stand-in" as const });
  const evidence = token({ kind: "evidence-stand-in" as const });
  const snapshot = token({ kind: "snapshot-stand-in" as const });
  const projectLock = token({ kind: "project-lock-stand-in" as const });
  const subordinateIdentities = token(["manifest", "evidence", "snapshot", "project-lock"]
    .map((kind) => shaText(`${acquisition.acquisitionId}|${kind}`)));
  const subordinateSetSha256 = shaText(subordinateIdentities
    .map((value) => `${value.length}:${value}`).join("|"));
  registerReceiptOwner(manifest); registerReceiptOwner(evidence);
  registerReceiptOwner(snapshot); registerReceiptOwner(projectLock);
  const manifestSlot: Slot<ManifestValue> = {
    factory: acquisition.factory, generation: acquisition.generation,
    value: token(releases), status: "available", reservation: null, identity: subordinateIdentities[0]!,
  };
  const evidenceSlot: Slot<EvidenceValue> = {
    factory: acquisition.factory, generation: acquisition.generation,
    value: token(prepared.evidence.map((row) => token({ ...row }))),
    status: "available", reservation: null, identity: subordinateIdentities[1]!,
  };
  const snapshotSlot: Slot<SnapshotValue> = {
    factory: acquisition.factory, generation: acquisition.generation,
    value: token({
      releaseSetId: prepared.snapshot.releaseSetId,
      members: token(prepared.snapshot.members.map((row) => token({ ...row }))),
      files: token(prepared.snapshot.files.map((row) => token({ ...row }))),
    }), status: "available", reservation: null, identity: subordinateIdentities[2]!,
  };
  const lockSlot: Slot<LockValue> = {
    factory: acquisition.factory, generation: acquisition.generation,
    value: token({ projectId: prepared.lock.projectId, revision: prepared.lock.revision,
      pins: token(prepared.lock.pins.map((row) => token({ ...row }))) }),
    status: "available", reservation: null, identity: subordinateIdentities[3]!,
  };
  const next = {
    acquisitionReservations: checkedSub(s.acquisitionReservations, 1),
    acquisitionBytes: checkedSub(s.acquisitionBytes, acquisition.pendingBytes),
    manifestOwners: checkedAdd(s.manifestOwners, 1),
    evidenceOwners: checkedAdd(s.evidenceOwners, 1), snapshotOwners: checkedAdd(s.snapshotOwners, 1), lockOwners: checkedAdd(s.lockOwners, 1),
    leases: checkedAdd(s.leases, prepared.rows), leasedBytes: checkedAdd(s.leasedBytes, prepared.bytes), copiedBytes: checkedAdd(s.copiedBytes, copiedBytes),
  };
  const ledgerBefore = ledgerProjection(s); const ledgerAfter = ledgerProjection(s, next);
  const commitReceipt = token({ operation: "acquisition-commit" as const,
    operationId: reserveReceiptOccurrence(s, "acquisition-commit", acquisition.acquisitionId),
    factoryId: acquisition.factory.factoryId,
    acquisitionId: acquisition.acquisitionId, generation: s.generation, subordinateSetSha256,
    copiedBytes, leases: prepared.rows, ledgerBefore, ledgerAfter,
    ledgerBeforeSha256: shaText(ledgerProjectionText(ledgerBefore)), ledgerAfterSha256: shaText(ledgerProjectionText(ledgerAfter)) });
  const result = token({ manifest, evidence, snapshot, projectLock, receipt: commitReceipt });
  const clearedCopies: Uint8Array[] = [];
  trip(s, "acquisition-before-commit");
  manifests.set(manifest, manifestSlot); trip(s, "acquisition-after-manifest-registration");
  evidences.set(evidence, evidenceSlot); trip(s, "acquisition-after-evidence-registration");
  snapshots.set(snapshot, snapshotSlot); trip(s, "acquisition-after-snapshot-registration");
  locks.set(projectLock, lockSlot); trip(s, "acquisition-after-lock-registration");
  const receiptEntry = stageReceipt(owner as object, commitReceipt);
  trip(s, "acquisition-after-receipt-registration");
  // From activation through status/counter settlement this tail is owned scalar assignment only.
  activateReceipt(s, receiptEntry);
  s.acquisitionReservations = next.acquisitionReservations;
  s.acquisitionBytes = next.acquisitionBytes; s.manifestOwners = next.manifestOwners;
  s.evidenceOwners = next.evidenceOwners; s.snapshotOwners = next.snapshotOwners;
  s.lockOwners = next.lockOwners; s.leases = next.leases; s.leasedBytes = next.leasedBytes;
  s.copiedBytes = next.copiedBytes; acquisition.status = "committed";
  acquisition.pendingCopies = clearedCopies; acquisition.pendingBytes = 0;
  return result;
}
export function commitExperimentalAcquisition(owner: AcquisitionOwner, raw: AcquisitionBundle): ReturnType<typeof commitExperimentalAcquisitionInternal> {
  prepareReceiptAdmission(owner as object, 2);
  try { return commitExperimentalAcquisitionInternal(owner, raw); }
  catch (error) {
    const acquisition = acquisitions.get(owner as object);
    if (acquisition) {
      const s = state(acquisition.factory); const ledger = ledgerProjection(s);
      prepareReceiptAdmission(owner as object);
      const failure = token({ operation: "failure" as const,
        operationId: reserveReceiptOccurrence(s, "failure:acquisition", acquisition.acquisitionId),
        factoryId: acquisition.factory.factoryId,
        generation: acquisition.generation, identity: acquisition.acquisitionId, phase: "acquisition",
        reason: error instanceof Error ? error.message : "unknown failure", ledger,
        ledgerSha256: shaText(ledgerProjectionText(ledger)) });
      activateReceipt(s, stageReceipt(owner as object, failure));
    }
    throw error;
  }
}

export function cancelExperimentalAcquisition(owner: AcquisitionOwner): SettlementReceipt {
  const acquisition = acquisitions.get(owner as object);
  if (!acquisition || acquisition.status !== "reserved") throw new TypeError("foreign or settled acquisition");
  prepareReceiptAdmission(owner as object);
  const s = state(acquisition.factory); const nextReservations = checkedSub(s.acquisitionReservations, 1);
  const nextAcquisitionBytes = checkedSub(s.acquisitionBytes, acquisition.pendingBytes);
  const nextReleasedBytes = checkedAdd(s.releasedBytes, acquisition.pendingBytes);
  const result = preparedReceipt(s, "acquisition-cancel", acquisition.acquisitionId, "reserved", 0,
    acquisition.pendingBytes, "cancelled", { acquisitionReservations: nextReservations,
      acquisitionBytes: nextAcquisitionBytes, releasedBytes: nextReleasedBytes });
  const clearedCopies: Uint8Array[] = [];
  const receiptEntry = stageReceipt(owner as object, result);
  trip(s, "acquisition-cancel-after-receipt-registration");
  activateReceipt(s, receiptEntry);
  s.acquisitionReservations = nextReservations; s.acquisitionBytes = nextAcquisitionBytes;
  s.releasedBytes = nextReleasedBytes;
  acquisition.status = "cancelled";
  acquisition.pendingCopies = clearedCopies; acquisition.pendingBytes = 0;
  return result;
}

type OwnerCounter = keyof Pick<Ledger,
"manifestOwners" | "evidenceOwners" | "snapshotOwners" | "lockOwners">;
function findSlot(owner: object): { slot: Slot<unknown>; kind: OwnerCounter } | null {
  const manifest = manifests.get(owner); if (manifest) return { slot: manifest as Slot<unknown>, kind: "manifestOwners" };
  const evidence = evidences.get(owner); if (evidence) return { slot: evidence as Slot<unknown>, kind: "evidenceOwners" };
  const snapshot = snapshots.get(owner); if (snapshot) return { slot: snapshot as Slot<unknown>, kind: "snapshotOwners" };
  const lock = locks.get(owner); if (lock) return { slot: lock as Slot<unknown>, kind: "lockOwners" };
  return null;
}
function manifestTotals(value: ManifestValue): { leases: number; bytes: number } {
  let leases = 0, bytes = 0;
  for (const release of value) for (const file of release.files) { leases++; bytes += file.length; }
  return { leases, bytes };
}
export function teardownExperimentalAuthority(
  owner: ExperimentalManifestOwner | ExperimentalEvidenceOwner
  | ExperimentalSnapshotOwner | ExperimentalProjectLockOwner,
): SettlementReceipt {
  const found = findSlot(owner as object);
  if (!found || found.slot.status !== "available") throw new TypeError("foreign reserved consumed or released authority");
  const s = state(found.slot.factory); let leases = 0, bytes = 0;
  prepareReceiptAdmission(owner as object);
  let nextLeases = s.leases, nextLeasedBytes = s.leasedBytes, nextReleasedBytes = s.releasedBytes;
  if (found.kind === "manifestOwners") {
    ({ leases, bytes } = manifestTotals((found.slot as Slot<ManifestValue>).value));
    nextLeases = checkedSub(s.leases, leases); nextLeasedBytes = checkedSub(s.leasedBytes, bytes);
    nextReleasedBytes = checkedAdd(s.releasedBytes, bytes);
  }
  const nextKind = checkedSub(s[found.kind], 1);
  const result = preparedReceipt(s, "authority-teardown", found.slot.identity, "available", leases, bytes, "released",
    { [found.kind]: nextKind, leases: nextLeases, leasedBytes: nextLeasedBytes, releasedBytes: nextReleasedBytes });
  const receiptEntry = stageReceipt(owner as object, result);
  trip(s, "authority-teardown-after-receipt-registration");
  activateReceipt(s, receiptEntry);
  s.leases = nextLeases; s.leasedBytes = nextLeasedBytes; s.releasedBytes = nextReleasedBytes;
  s[found.kind] = nextKind; found.slot.status = "released";
  return result;
}

function reserveSlots(factory: ExperimentalFactory, owners: readonly [object, object, object, object]): {
  nonce: object; slots: readonly Slot<unknown>[]; failureEntries: readonly ReceiptEntry[];
} {
  const s = state(factory);
  const slots: readonly (Slot<unknown> | undefined)[] = [manifests.get(owners[0]) as Slot<unknown> | undefined,
    evidences.get(owners[1]) as Slot<unknown> | undefined, snapshots.get(owners[2]) as Slot<unknown> | undefined,
    locks.get(owners[3]) as Slot<unknown> | undefined];
  if (new Set(slots).size !== 4) throw new TypeError("four distinct positional authorities required");
  if (slots.some((slot) => !slot || slot.factory !== factory || slot.generation !== s.generation || slot.status !== "available")) {
    throw new TypeError("foreign stale reserved consumed or released authority");
  }
  // Reserve one final slot so a failure storm can never prevent teardown.
  for (const owner of owners) prepareReceiptAdmission(owner, 2);
  const subordinateIdentities = token((slots as Slot<unknown>[]).map((slot) => slot.identity));
  const subordinateSetSha256 = shaText(subordinateIdentities
    .map((value) => `${value.length}:${value}`).join("|"));
  const operationId = reserveReceiptOccurrence(s, "failure:composition", subordinateSetSha256);
  const before = ledgerProjection(s);
  const failure = token({ operation: "failure" as const, operationId,
    factoryId: factory.factoryId, generation: s.generation, identity: operationId,
    phase: "composition", reason: "composition rolled back", ledger: before,
    ledgerSha256: shaText(ledgerProjectionText(before)), subordinateSetSha256,
    subordinateIdentities, ledgerBefore: before, ledgerAfter: before,
    ledgerBeforeSha256: shaText(ledgerProjectionText(before)),
    ledgerAfterSha256: shaText(ledgerProjectionText(before)) });
  const failureEntries = owners.map((owner) => stageReceipt(owner, failure));
  trip(s, "inventory-after-receipt-registration");
  const nonce = token({ operationId });
  const nextReserved = checkedAdd(s.reservedSubordinates, 4);
  for (const slot of slots as Slot<unknown>[]) { slot.status = "reserved"; slot.reservation = nonce; }
  s.reservedSubordinates = nextReserved;
  return { nonce, slots: slots as Slot<unknown>[], failureEntries };
}
function rollbackReservation(s: State, slots: readonly Slot<unknown>[], nonce: object): void {
  const nextReserved = checkedSub(s.reservedSubordinates, 4);
  for (const slot of slots) {
    if (slot.status !== "reserved" || slot.reservation !== nonce) throw new Error("reservation integrity failure");
  }
  for (const slot of slots) {
    slot.status = "available"; slot.reservation = null;
  }
  s.reservedSubordinates = nextReserved;
}
export function createCompleteInventory(
  factory: ExperimentalFactory,
  manifest: ExperimentalManifestOwner,
  evidence: ExperimentalEvidenceOwner,
  snapshot: ExperimentalSnapshotOwner,
  lock: ExperimentalProjectLockOwner,
): CompleteInventoryOwner {
  const s = state(factory); const reserved = reserveSlots(factory, [manifest, evidence, snapshot, lock]);
  try {
    const m = reserved.slots[0] as Slot<ManifestValue>; const e = reserved.slots[1] as Slot<EvidenceValue>;
    const p = reserved.slots[2] as Slot<SnapshotValue>; const l = reserved.slots[3] as Slot<LockValue>;
    if (m.value.length !== e.value.length || m.value.length !== p.value.members.length
      || m.value.length !== l.value.pins.length) throw new RangeError("partial membership");
    const releases: Release[] = []; let leases = 0, bytes = 0, flatIndex = 0;
    for (let index = 0; index < m.value.length; index++) {
      const a = m.value[index]!, b = e.value[index]!, member = p.value.members[index]!, pin = l.value.pins[index]!;
      const key = `${a.contractId}\0${a.releaseId}`;
      if (key !== `${b.contractId}\0${b.releaseId}` || key !== `${member.contractId}\0${member.releaseId}`
        || key !== `${pin.contractId}\0${pin.releaseId}` || b.evidenceSha256 !== pin.evidenceSha256) throw new RangeError("membership mismatch");
      const files: FileRow[] = [];
      for (const file of a.files) {
        const expected = p.value.files[flatIndex];
        if (!expected || expected.path !== file.path || expected.sha256 !== file.sha256
          || expected.length !== file.length) throw new RangeError("publication snapshot incomplete");
        files.push(token({ ...file, uniqueOutputIndex: flatIndex })); flatIndex++; leases++; bytes += file.length;
      }
      releases.push(token({ contractId: a.contractId, releaseId: a.releaseId, evidenceSha256: b.evidenceSha256, files: token(files) }));
    }
    if (flatIndex !== p.value.files.length) throw new RangeError("publication snapshot incomplete");
    const membershipSha256 = shaText(fixedMembership(s.generation, p.value.releaseSetId, releases, l.value.projectId, l.value.revision));
    const inventoryId = shaText(`PUBINV01|${factory.factoryId}|${s.generation}|${membershipSha256}`);
    const lockSha256 = shaText(fixedMembership(s.generation, p.value.releaseSetId, releases, l.value.projectId, l.value.revision) + "|LOCK");
    const subordinateSetSha256 = shaText(reserved.slots
      .map((slot) => `${slot.identity.length}:${slot.identity}`).join("|"));
    const owner = token({ inventoryId, generation: s.generation, membershipSha256 });
    registerReceiptOwner(owner);
    const inventory: Inventory = { factory, generation: s.generation, releases: token(releases), releaseSetId: p.value.releaseSetId,
      projectId: l.value.projectId, revision: l.value.revision, inventoryId, membershipSha256,
      subordinateSetSha256, lockSha256, leases, bytes, status: "owned" };
    const nextOwners = [checkedSub(s.manifestOwners, 1), checkedSub(s.evidenceOwners, 1), checkedSub(s.snapshotOwners, 1), checkedSub(s.lockOwners, 1)];
    const nextReserved = checkedSub(s.reservedSubordinates, 4); const nextConsumed = checkedAdd(s.consumedSubordinates, 4);
    const nextInventoryOwners = checkedAdd(s.inventoryOwners, 1);
    trip(s, "inventory-before-commit"); inventories.set(owner, inventory);
    trip(s, "inventory-after-owner-registration");
    for (const slot of reserved.slots) { slot.status = "consumed"; slot.reservation = null; }
    [s.manifestOwners, s.evidenceOwners, s.snapshotOwners, s.lockOwners] = nextOwners;
    s.reservedSubordinates = nextReserved; s.consumedSubordinates = nextConsumed; s.inventoryOwners = nextInventoryOwners;
    return owner;
  } catch (error) {
    if (reserved.slots.every((slot) => slot.status === "reserved"
      && slot.reservation === reserved.nonce)) rollbackReservation(s, reserved.slots, reserved.nonce);
    for (const entry of reserved.failureEntries) activateReceipt(s, entry);
    throw error;
  }
}

type SettlementValues = Pick<Ledger,
"leases" | "leasedBytes" | "releasedBytes" | "consumedSubordinates" | "inventoryOwners">;
function settlementValues(value: Inventory, ownerCount: boolean): SettlementValues {
  const s = state(value.factory);
  return { leases: checkedSub(s.leases, value.leases), leasedBytes: checkedSub(s.leasedBytes, value.bytes),
    releasedBytes: checkedAdd(s.releasedBytes, value.bytes), consumedSubordinates: checkedSub(s.consumedSubordinates, 4),
    inventoryOwners: ownerCount ? checkedSub(s.inventoryOwners, 1) : s.inventoryOwners };
}
function commitSettlement(value: Inventory, next: ReturnType<typeof settlementValues>): void {
  const s = state(value.factory);
  s.leases = next.leases; s.leasedBytes = next.leasedBytes;
  s.releasedBytes = next.releasedBytes;
  s.consumedSubordinates = next.consumedSubordinates;
  s.inventoryOwners = next.inventoryOwners; value.status = "released";
}
export function abandonCompleteInventory(owner: CompleteInventoryOwner): SettlementReceipt {
  const value = inventories.get(owner as object);
  if (!value || value.status !== "owned") throw new TypeError("foreign consumed or released inventory");
  prepareReceiptAdmission(owner as object);
  const s = state(value.factory); const next = settlementValues(value, true);
  const result = preparedReceipt(s, "inventory-abandon", value.inventoryId, "owned", value.leases,
    value.bytes, "released", next, value.subordinateSetSha256);
  const receiptEntry = stageReceipt(owner as object, result);
  trip(s, "inventory-abandon-after-receipt-registration");
  activateReceipt(s, receiptEntry); commitSettlement(value, next); return result;
}

export function consumeCompleteInventory(owner: CompleteInventoryOwner): Readonly<{
  session: InventoryReaderSession;
}> {
  const value = inventories.get(owner as object);
  if (!value || value.status !== "owned" || value.generation !== state(value.factory).generation) {
    throw new TypeError("foreign stale consumed or released inventory");
  }
  const s = state(value.factory); const ordinal = checkedAdd(s.nextOrdinal, 1);
  const registry = sessionRegistries.get(value.factory as object)!;
  const activeIndex = registry.activeCells.indexOf(null);
  if (activeIndex < 0) {
    throw new RangeError("active reader session capacity exhausted");
  }
  const sessionId = shaText(`${value.inventoryId}|session|${ordinal}`);
  const sessionOwner = token({ sessionId });
  const tombstone: SessionTombstone = { sessionId, owner: sessionOwner };
  const session: Session = { inventory: owner, active: false, released: false, activeIndex, tombstone };
  registerReceiptOwner(sessionOwner);
  const result = token({ session: sessionOwner });
  const nextOwners = checkedSub(s.inventoryOwners, 1); const nextSessions = checkedAdd(s.readerSessions, 1);
  trip(s, "reader-before-commit");
  sessions.set(sessionOwner, session); trip(s, "reader-after-session-registration");
  registry.activeCells[activeIndex] = sessionOwner;
  try {
    trip(s, "reader-after-registry-registration");
  } catch (error) {
    registry.activeCells[activeIndex] = null;
    throw error;
  }
  session.active = true; value.status = "session"; s.nextOrdinal = ordinal;
  s.inventoryOwners = nextOwners; s.readerSessions = nextSessions;
  return result;
}
function activeSession(owner: InventoryReaderSession): { session: Session; inventory: Inventory } {
  const session = sessions.get(owner as object);
  if (!session || !session.active || session.released) throw new TypeError("foreign or released reader session");
  const inventory = inventories.get(session.inventory as object)!;
  if (inventory.status !== "session" || inventory.generation !== state(inventory.factory).generation) throw new TypeError("stale reader session");
  return { session, inventory };
}
type PreparedSessionSettlement = {
  readonly activeIndex: number;
  readonly targetIndex: number;
  readonly nextCount: number;
  readonly nextCursor: number;
  readonly tombstone: SessionTombstone;
};
function findSessionOwner(registry: SessionRegistry, sessionId: string): InventoryReaderSession | undefined {
  for (const owner of registry.activeCells) if (owner?.sessionId === sessionId) return owner;
  for (const cell of registry.settledCells) if (cell?.sessionId === sessionId) return cell.owner;
  return undefined;
}
function prepareSessionSettlement(
  factory: ExperimentalFactory,
  owner: InventoryReaderSession,
): PreparedSessionSettlement {
  const registry = sessionRegistries.get(factory as object)!;
  const registered = sessions.get(owner as object);
  if (!registered) throw new TypeError("settled reader session");
  if (registry.activeCells[registered.activeIndex] !== owner) throw new TypeError("settled reader session");
  const s = state(factory);
  trip(s, "reader-settle-before-cell-selection");
  const targetIndex = registry.settledCursor;
  const nextCount = Math.min(registry.settledCount + 1, MAX_SETTLED_SESSION_TOMBSTONES);
  const nextCursor = (targetIndex + 1) % MAX_SETTLED_SESSION_TOMBSTONES;
  trip(s, "reader-settle-before-cell-activation");
  return { activeIndex: registered.activeIndex, targetIndex, nextCount, nextCursor,
    tombstone: registered.tombstone };
}
function commitSessionSettlement(registry: SessionRegistry, prepared: PreparedSessionSettlement): void {
  registry.settledCells[prepared.targetIndex] = prepared.tombstone;
  registry.activeCells[prepared.activeIndex] = null;
  registry.settledCount = prepared.nextCount;
  registry.settledCursor = prepared.nextCursor;
}
function boundedIndex(index: number, length: number): number {
  if (!Number.isSafeInteger(index) || index < 0 || index >= length) throw new RangeError("reader index");
  return index;
}
export function readInventorySummary(sessionOwner: InventoryReaderSession) {
  const { inventory } = activeSession(sessionOwner);
  return token({ inventoryId: inventory.inventoryId, membershipSha256: inventory.membershipSha256,
    generation: inventory.generation, releaseSetId: inventory.releaseSetId, releaseCount: inventory.releases.length,
    fileCount: inventory.leases, uniqueOutputCount: inventory.leases, byteCount: inventory.bytes });
}
export function readRelease(sessionOwner: InventoryReaderSession, releaseIndex: number) {
  const { inventory } = activeSession(sessionOwner); const release = inventory.releases[boundedIndex(releaseIndex, inventory.releases.length)]!;
  return token({ contractId: release.contractId, releaseId: release.releaseId, evidenceSha256: release.evidenceSha256, fileCount: release.files.length });
}
export function readFile(sessionOwner: InventoryReaderSession, releaseIndex: number, fileIndex: number) {
  const { inventory } = activeSession(sessionOwner); const release = inventory.releases[boundedIndex(releaseIndex, inventory.releases.length)]!;
  const file = release.files[boundedIndex(fileIndex, release.files.length)]!;
  return token({ path: file.path, sha256: file.sha256, length: file.length, uniqueOutputIndex: file.uniqueOutputIndex });
}
export function copyLease(sessionOwner: InventoryReaderSession, releaseIndex: number, fileIndex: number): Uint8Array {
  const { inventory } = activeSession(sessionOwner); const release = inventory.releases[boundedIndex(releaseIndex, inventory.releases.length)]!;
  const file = release.files[boundedIndex(fileIndex, release.files.length)]!;
  return Uint8Array.prototype.slice.call(file.bytes) as Uint8Array;
}
export function readProjectLock(sessionOwner: InventoryReaderSession) {
  const { inventory } = activeSession(sessionOwner);
  return token({ projectId: inventory.projectId, revision: inventory.revision, releaseSetId: inventory.releaseSetId,
    generation: inventory.generation, inventoryId: inventory.inventoryId, membershipSha256: inventory.membershipSha256,
    lockSha256: inventory.lockSha256, releaseCount: inventory.releases.length });
}
export function readProjectLockPin(sessionOwner: InventoryReaderSession, releaseIndex: number) {
  const { inventory } = activeSession(sessionOwner); const release = inventory.releases[boundedIndex(releaseIndex, inventory.releases.length)]!;
  return token({ contractId: release.contractId, releaseId: release.releaseId, evidenceSha256: release.evidenceSha256 });
}
export function releaseReaderSession(sessionOwner: InventoryReaderSession): SettlementReceipt {
  const { session, inventory } = activeSession(sessionOwner); const s = state(inventory.factory);
  prepareReceiptAdmission(sessionOwner as object);
  const next = settlementValues(inventory, false); const nextReaders = checkedSub(s.readerSessions, 1);
  const result = preparedReceipt(s, "reader-release", sessionOwner.sessionId, "session", inventory.leases, inventory.bytes, "released",
    { ...next, readerSessions: nextReaders }, inventory.subordinateSetSha256);
  const receiptEntry = stageReceipt(sessionOwner as object, result);
  trip(s, "reader-release-after-receipt-registration");
  const registry = sessionRegistries.get(inventory.factory as object)!;
  const prepared = prepareSessionSettlement(inventory.factory, sessionOwner);
  trip(s, "reader-release-after-registry-delete");
  activateReceipt(s, receiptEntry); commitSessionSettlement(registry, prepared);
  s.readerSessions = nextReaders;
  session.released = true; commitSettlement(inventory, next); return result;
}
export function reconcileReaderSession(factory: ExperimentalFactory, sessionId: string): SettlementReceipt {
  if (!HASH.test(sessionId)) throw new TypeError("session identity");
  const registry = sessionRegistries.get(factory as object);
  const owner = registry === undefined ? undefined : findSessionOwner(registry, sessionId);
  if (!owner) throw new TypeError("foreign or settled reader session");
  const registered = sessions.get(owner as object);
  if (!registered?.active || registered.released) throw new TypeError("settled reader session");
  const active = activeSession(owner); const s = state(factory);
  if (active.inventory.factory !== factory) throw new TypeError("foreign reader session");
  prepareReceiptAdmission(owner as object);
  const next = settlementValues(active.inventory, false); const nextReaders = checkedSub(s.readerSessions, 1);
  const result = preparedReceipt(s, "reader-reconcile", sessionId, "session", active.inventory.leases,
    active.inventory.bytes, "released", { ...next, readerSessions: nextReaders },
    active.inventory.subordinateSetSha256);
  const receiptEntry = stageReceipt(owner as object, result);
  trip(s, "reader-reconcile-after-receipt-registration");
  const prepared = prepareSessionSettlement(factory, owner);
  trip(s, "reader-reconcile-after-registry-delete");
  activateReceipt(s, receiptEntry); commitSessionSettlement(registry!, prepared);
  s.readerSessions = nextReaders;
  active.session.released = true; commitSettlement(active.inventory, next);
  return result;
}
export function readTerminalReceipt(owner: object): Readonly<SettlementReceipt | AcquisitionCommitReceipt | FailureReceipt> {
  const receipt = terminalReceiptCells.get(owner)?.receipt;
  if (receipt !== null && receipt !== undefined) return receipt;
  throw new TypeError("no terminal receipt");
}
export function readReceiptHistory(owner: object): readonly Receipt[] {
  const history = receiptHistories.get(owner);
  if (!history) throw new TypeError("foreign receipt owner");
  return token(history.filter((entry) => entry.active).map((entry) => entry.receipt));
}
export function inspectLedger(factory: ExperimentalFactory): Readonly<State> {
  const s = state(factory);
  return token({ ...s, failpoint: s.failpoint });
}
export function inspectEvidenceRetention(factory: ExperimentalFactory, owner?: object) {
  const registry = sessionRegistries.get(factory as object);
  if (!registry) throw new TypeError("foreign factory");
  const history = owner === undefined ? undefined : receiptHistories.get(owner);
  if (owner !== undefined && !history) throw new TypeError("foreign receipt owner");
  const settledSessionIds: string[] = [];
  const oldest = registry.settledCount < MAX_SETTLED_SESSION_TOMBSTONES ? 0 : registry.settledCursor;
  for (let offset = 0; offset < registry.settledCount; offset++) {
    const cell = registry.settledCells[(oldest + offset) % MAX_SETTLED_SESSION_TOMBSTONES];
    if (cell === null) throw new Error("session tombstone ring integrity failure");
    settledSessionIds.push(cell.sessionId);
  }
  return token({ activeSessions: registry.activeCells.reduce((count, entry) => count + (entry === null ? 0 : 1), 0),
    settledSessionTombstones: registry.settledCount,
    settledSessionIds: token(settledSessionIds),
    activeReceipts: history?.reduce((count, entry) => count + (entry.active ? 1 : 0), 0) ?? 0,
    inactiveReceipts: history?.reduce((count, entry) => count + (entry.active ? 0 : 1), 0) ?? 0 });
}
