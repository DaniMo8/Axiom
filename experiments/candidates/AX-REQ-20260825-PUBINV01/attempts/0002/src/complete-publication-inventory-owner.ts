import { hash } from "node:crypto";

const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const CONTRACT = /^AX-[A-Z0-9]+-\d{3}$/u;
const HASH = /^[a-f0-9]{64}$/u;
const DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;
const FORBIDDEN = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufffe\uffff]/u;
const MAX_RELEASES = 256, MAX_ROWS = 4096, MAX_FILE = 64 * 1024 * 1024, MAX_BYTES = 1024 * 1024 * 1024;
const encoder = new TextEncoder();

export interface ExperimentalFactory { readonly factoryId: string }
export interface ExperimentalManifestOwner { readonly kind: "manifest-stand-in" }
export interface ExperimentalEvidenceOwner { readonly kind: "evidence-stand-in" }
export interface ExperimentalSnapshotOwner { readonly kind: "snapshot-stand-in" }
export interface ExperimentalProjectLockOwner { readonly kind: "project-lock-stand-in" }
export interface CompleteInventoryOwner { readonly inventoryId: string; readonly generation: number; readonly membershipSha256
:
string }
export interface CompleteInventoryReader { readonly inventoryId: string; readonly membershipSha256: string }
export interface ProjectLockReader { readonly projectId: string; readonly revision: number }

type FileRow = { path: string; sha256: string; length: number; bytes: Uint8Array };
type Release = { contractId: string; releaseId: string; evidenceSha256: string; files: readonly FileRow[] };
type Slot<T> = { factory: ExperimentalFactory; generation: number; value: T; status: "available" | "consumed" | "released"
};
type State = { generation: number; leases: number; leasedBytes: number; owners: number; readers: number; lockReaders: number
;
releasedBytes: number };
type Inventory = { factory: ExperimentalFactory; generation: number; releases: readonly Release[]; releaseSetId: string
;
projectId: string; revision: number; inventoryId: string; membershipSha256: string; leases: number; bytes: number; status
:
"owned" | "consumed" | "released" };

const states = new WeakMap<object, State>();
const manifests = new WeakMap<object, Slot<readonly Omit<Release, "evidenceSha256">[]>>();
const evidences = new WeakMap<object, Slot<readonly { contractId: string; releaseId: string; evidenceSha256: string }[]
>>();
const snapshots = new WeakMap<object, Slot<{ releaseSetId: string; members: readonly { contractId: string; releaseId: string
}[]; files: readonly Omit<FileRow, "bytes">[] }>>();
const locks = new WeakMap<object, Slot<{ projectId: string; revision: number; pins: readonly { contractId: string; releaseId
:
string; evidenceSha256: string }[] }>>();
const inventories = new WeakMap<object, Inventory>();
const readers = new WeakMap<object, { inventory: CompleteInventoryOwner; released: boolean }>();
const lockReaders = new WeakMap<object, { inventory: CompleteInventoryOwner; released: boolean }>();

const token = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const sha = (value: Uint8Array): string => hash("sha256", value, "hex");
function state(factory: ExperimentalFactory): State { const result = states.get(factory as object); if (!result) throw new
TypeError("foreign factory"); return result; }
function checkedAdd(a: number, b: number, limit = Number.MAX_SAFE_INTEGER): number { const n = a + b; if (!Number.isSafeInteger
(n)
|| n > limit) throw new RangeError("checked ledger overflow"); return n; }
function checkedSub(a: number, b: number): number { if (!Number.isSafeInteger(b) || b < 0 || b > a) throw new RangeError
("checked ledger underflow");
return a - b; }
function portablePath(value: unknown): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 512 || value !== value.normalize("NFC") || value.
startsWith("/")
|| value.includes("\\") || value.includes(":") || FORBIDDEN.test(value)) throw new RangeError("portable path");
  const parts = value.split("/");
  if (parts.some((part) => !part || part === "." || part === ".." || /[. ]$/u.test(part) || DEVICE.test(part) || [...part
].some((c) => { const n = c.codePointAt(0)!; return (n & 0xffff) === 0xfffe || (n & 0xffff) === 0xffff; }))) throw new
RangeError("portable path");
  return value;
}
function releaseKey(v: { contractId: string; releaseId: string }): string { return `${v.contractId}\0${v.releaseId}`; }
function ensureIdentity(v: { contractId: string; releaseId: string }): void {
  if (!CONTRACT.test(v.contractId) || !UUID7.test(v.releaseId)) throw new RangeError("release identity");
}
function ensureGeneration(factory: ExperimentalFactory, generation: number): State {
  const s = state(factory);
  if (!Number.isSafeInteger(generation) || generation !== s.generation) throw new RangeError("generation stale");
  return s;
}

export function createExperimentalFactory(factoryId: string, generation = 0): ExperimentalFactory {
  if (!UUID7.test(factoryId) || !Number.isSafeInteger(generation) || generation < 0) throw new RangeError("factory identity");
  const result = token({ factoryId });
  states.set(result, {
    generation, leases: 0, leasedBytes: 0, owners: 0, readers: 0, lockReaders: 0, releasedBytes: 0,
  });
  return result;
}
export function advanceExperimentalGeneration(factory: ExperimentalFactory, expected: number): number {
  const s = state(factory); if (s.generation !== expected || expected === Number.MAX_SAFE_INTEGER) throw new RangeError("generation stale");
  if (s.leases || s.leasedBytes || s.owners || s.readers || s.lockReaders) throw new RangeError("generation has live authority");
  return ++s.generation;
}

export function issueExperimentalManifest(
  factory: ExperimentalFactory,
  generation: number,
  raw: readonly {
    contractId: string;
    releaseId: string;
    files: readonly { path: string; sha256: string; bytes: Uint8Array }[];
  }[],
): ExperimentalManifestOwner {
  const s = ensureGeneration(factory, generation);
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_RELEASES) {
    throw new RangeError("release count");
  }
  let total = 0, rows = 0, priorRelease = "", priorPath = ""; const releases: Omit<Release, "evidenceSha256">[] = [];
  for (const release of raw) {
    ensureIdentity(release); const key = releaseKey(release);
    if (key <= priorRelease) throw new RangeError("canonical release order or duplicate"); priorRelease = key;
    if (!Array.isArray(release.files) || !release.files.length) throw new RangeError("file count"); const files: FileRow[] = [];
    for (const file of release.files) {
      const path = portablePath(file.path); if (path <= priorPath) throw new RangeError("canonical path order or duplicate conflict"); priorPath = path;
      if (!(file.bytes instanceof Uint8Array)
        || Object.getPrototypeOf(file.bytes) !== Uint8Array.prototype
        || Object.getPrototypeOf(file.bytes.buffer) !== ArrayBuffer.prototype
        || file.bytes.byteLength < 1
        || file.bytes.byteLength > MAX_FILE
        || !HASH.test(file.sha256)) throw new RangeError("file bytes");
      rows = checkedAdd(rows, 1, MAX_ROWS); total = checkedAdd(total, file.bytes.byteLength, MAX_BYTES);
      const bytes = Uint8Array.prototype.slice.call(file.bytes) as Uint8Array;
      if (sha(bytes) !== file.sha256) throw new RangeError("file hash stale");
      files.push(token({ path, sha256: file.sha256, length: bytes.length, bytes }));
    }
    releases.push(token({ contractId: release.contractId, releaseId: release.releaseId, files: token(files) }));
  }
  s.leases = checkedAdd(s.leases, rows); s.leasedBytes = checkedAdd(s.leasedBytes, total);
  const owner = token({ kind: "manifest-stand-in" as const });
  manifests.set(owner, { factory, generation, value: token(releases), status: "available" });
  return owner;
}
export function issueExperimentalEvidence(
  factory: ExperimentalFactory,
  generation: number,
  raw: readonly { contractId: string; releaseId: string; evidenceSha256: string }[],
): ExperimentalEvidenceOwner {
  ensureGeneration(factory, generation);
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_RELEASES) throw new RangeError("evidence count");
  let prior = "";
  const value: { contractId: string; releaseId: string; evidenceSha256: string }[] = raw.map((r: {
    contractId: string; releaseId: string; evidenceSha256: string;
  }) => {
    ensureIdentity(r); const key = releaseKey(r);
    if (key <= prior || !HASH.test(r.evidenceSha256)) throw new RangeError("canonical evidence");
    prior = key; return token({ ...r });
  });
  const owner = token({ kind: "evidence-stand-in" as const });
  evidences.set(owner, { factory, generation, value: token(value), status: "available" });
  return owner;
}
export function issueExperimentalSnapshot(
  factory: ExperimentalFactory,
  generation: number,
  releaseSetId: string,
  members: readonly { contractId: string; releaseId: string }[],
  files: readonly { path: string; sha256: string; length: number }[],
): ExperimentalSnapshotOwner {
  ensureGeneration(factory, generation);
  if (!UUID7.test(releaseSetId) || members.length < 1 || members.length > MAX_RELEASES
    || files.length < 1 || files.length > MAX_ROWS) throw new RangeError("snapshot limits");
  let priorMember = "", priorPath = "";
  const m = members.map((r) => {
    ensureIdentity(r); const key = releaseKey(r);
    if (key <= priorMember) throw new RangeError("canonical members");
    priorMember = key; return token({ ...r });
  });
  const f = files.map((r) => {
    const path = portablePath(r.path);
    if (path <= priorPath || !HASH.test(r.sha256) || !Number.isSafeInteger(r.length)
      || r.length < 1 || r.length > MAX_FILE) throw new RangeError("canonical snapshot files");
    priorPath = path; return token({ path, sha256: r.sha256, length: r.length });
  });
  const owner = token({ kind: "snapshot-stand-in" as const });
  snapshots.set(owner, {
    factory, generation, value: { releaseSetId, members: token(m), files: token(f) }, status: "available",
  });
  return owner;
}
export function issueExperimentalProjectLock(
  factory: ExperimentalFactory,
  generation: number,
  projectId: string,
  revision: number,
  raw: readonly { contractId: string; releaseId: string; evidenceSha256: string }[],
): ExperimentalProjectLockOwner {
  ensureGeneration(factory, generation);
  if (!UUID7.test(projectId) || !Number.isSafeInteger(revision) || revision < 0
    || raw.length < 1 || raw.length > MAX_RELEASES) throw new RangeError("lock identity");
  let prior = "";
  const pins = raw.map((r) => {
    ensureIdentity(r); const key = releaseKey(r);
    if (key <= prior || !HASH.test(r.evidenceSha256)) throw new RangeError("canonical pins");
    prior = key; return token({ ...r });
  });
  const owner = token({ kind: "project-lock-stand-in" as const });
  locks.set(owner, {
    factory, generation, value: { projectId, revision, pins: token(pins) }, status: "available",
  });
  return owner;
}

function releaseManifestSlot(slot: Slot<readonly Omit<Release, "evidenceSha256">[]>): void {
  const s = state(slot.factory); let count = 0, bytes = 0;
  for (const r of slot.value) for (const f of r.files) {
    count = checkedAdd(count, 1); bytes = checkedAdd(bytes, f.length);
  }
  s.leases = checkedSub(s.leases, count); s.leasedBytes = checkedSub(s.leasedBytes, bytes);
  s.releasedBytes = checkedAdd(s.releasedBytes, bytes);
}
export function teardownExperimentalAuthority(
  owner: ExperimentalManifestOwner | ExperimentalEvidenceOwner
    | ExperimentalSnapshotOwner | ExperimentalProjectLockOwner,
): void {
  const slot = manifests.get(owner as object) ?? evidences.get(owner as object)
    ?? snapshots.get(owner as object) ?? locks.get(owner as object);
  if (!slot || slot.status !== "available") throw new TypeError("foreign consumed or released authority");
  if (manifests.has(owner as object)) {
    releaseManifestSlot(slot as Slot<readonly Omit<Release, "evidenceSha256">[]>);
  }
  slot.status = "released";
}

export function createCompleteInventory(
  factory: ExperimentalFactory,
  manifest: ExperimentalManifestOwner,
  evidence: ExperimentalEvidenceOwner,
  snapshot: ExperimentalSnapshotOwner,
  lock: ExperimentalProjectLockOwner,
): CompleteInventoryOwner {
  const s = state(factory), m = manifests.get(manifest as object), e = evidences.get(evidence as object);
  const p = snapshots.get(snapshot as object), l = locks.get(lock as object); const all = [m, e, p, l];
  if (all.some((x) => !x || x.factory !== factory || x.generation !== s.generation
    || x.status !== "available")) throw new TypeError("foreign stale consumed or released authority");
  if (m!.value.length !== e!.value.length || m!.value.length !== p!.value.members.length
    || m!.value.length !== l!.value.pins.length) throw new RangeError("partial membership");
  const releases: Release[] = [], flat: Omit<FileRow, "bytes">[] = []; let leases = 0, bytes = 0;
  for (let i = 0; i < m!.value.length; i++) { const a = m!.value[i]!, b = e!.value[i]!, member = p!.value.members[i]!, pin = l!.value.pins[i]!;
    if (releaseKey(a) !== releaseKey(b) || releaseKey(a) !== releaseKey(member)
      || releaseKey(a) !== releaseKey(pin) || b.evidenceSha256 !== pin.evidenceSha256) {
      throw new RangeError("membership mismatch");
    }
    releases.push(token({ ...a, evidenceSha256: b.evidenceSha256 }));
    for (const f of a.files) {
      flat.push(token({ path: f.path, sha256: f.sha256, length: f.length }));
      leases = checkedAdd(leases, 1); bytes = checkedAdd(bytes, f.length, MAX_BYTES);
    }
  }
  if (JSON.stringify(flat) !== JSON.stringify(p!.value.files)) throw new RangeError("publication snapshot incomplete");
  const canonical = token({
    generation: s.generation,
    releaseSetId: p!.value.releaseSetId,
    releases: releases.map((r) => ({
      contractId: r.contractId,
      releaseId: r.releaseId,
      evidenceSha256: r.evidenceSha256,
      files: r.files.map(({ path, sha256, length }) => ({ path, sha256, length })),
    })),
    project: { projectId: l!.value.projectId, revision: l!.value.revision },
  });
  const membershipSha256 = sha(encoder.encode(JSON.stringify(canonical))), inventoryId = sha(encoder.encode(`${factory.
factoryId}\0${s.generation}\0${membershipSha256}`));
  // Commit is deliberately last: validation failures leave every subordinate available for retry or teardown.
  for (const slot of all as Slot<unknown>[]) slot.status = "consumed";
  const owner = token({ inventoryId, generation: s.generation, membershipSha256 });
  inventories.set(owner, {
    factory, generation: s.generation, releases: token(releases), releaseSetId: p!.value.releaseSetId,
    projectId: l!.value.projectId, revision: l!.value.revision, inventoryId, membershipSha256,
    leases, bytes, status: "owned",
  });
  s.owners = checkedAdd(s.owners, 1); return owner;
}
export function abandonCompleteInventory(owner: CompleteInventoryOwner): void {
  const v = inventories.get(owner as object);
  if (!v || v.status !== "owned") throw new TypeError("foreign consumed or released inventory");
  settle(v);
}
function settle(v: Inventory): void {
  const s = state(v.factory); s.leases = checkedSub(s.leases, v.leases);
  s.leasedBytes = checkedSub(s.leasedBytes, v.bytes); s.owners = checkedSub(s.owners, 1);
  s.releasedBytes = checkedAdd(s.releasedBytes, v.bytes); v.status = "released";
}
export function consumeCompleteInventory(
  owner: CompleteInventoryOwner,
): { reader: CompleteInventoryReader; projectLock: ProjectLockReader } {
  const v = inventories.get(owner as object);
  if (!v || v.status !== "owned" || v.generation !== state(v.factory).generation) {
    throw new TypeError("foreign stale consumed or released inventory");
  }
  const reader = token({ inventoryId: v.inventoryId, membershipSha256: v.membershipSha256 });
  const projectLock = token({ projectId: v.projectId, revision: v.revision });
  readers.set(reader, { inventory: owner, released: false });
  lockReaders.set(projectLock, { inventory: owner, released: false });
  v.status = "consumed"; const s = state(v.factory);
  s.readers = checkedAdd(s.readers, 1); s.lockReaders = checkedAdd(s.lockReaders, 1);
  return { reader, projectLock };
}
export function readCompleteInventory(reader: CompleteInventoryReader) {
  const r = readers.get(reader as object);
  if (!r || r.released) throw new TypeError("foreign or released reader");
  const v = inventories.get(r.inventory as object)!;
  return token({
    inventoryId: v.inventoryId,
    membershipSha256: v.membershipSha256,
    generation: v.generation,
    releaseSetId: v.releaseSetId,
    releaseCount: v.releases.length,
    fileCount: v.leases,
    byteCount: v.bytes,
    releases: token(v.releases.map((x) => token({
      contractId: x.contractId,
      releaseId: x.releaseId,
      evidenceSha256: x.evidenceSha256,
      files: token(x.files.map((f) => token({ path: f.path, sha256: f.sha256, length: f.length }))),
    }))),
  });
}
export function readProjectLock(reader: ProjectLockReader) {
  const r = lockReaders.get(reader as object);
  if (!r || r.released) throw new TypeError("foreign or released Project lock reader");
  const v = inventories.get(r.inventory as object)!;
  return token({
    projectId: v.projectId,
    revision: v.revision,
    releases: token(v.releases.map((x) => token({
      contractId: x.contractId, releaseId: x.releaseId, evidenceSha256: x.evidenceSha256,
    }))),
  });
}
export function copyLease(
  reader: CompleteInventoryReader,
  releaseIndex: number,
  fileIndex: number,
): Uint8Array {
  const r = readers.get(reader as object);
  if (!r || r.released) throw new TypeError("foreign or released reader");
  const f = inventories.get(r.inventory as object)!.releases[releaseIndex]?.files[fileIndex];
  if (!Number.isSafeInteger(releaseIndex) || !Number.isSafeInteger(fileIndex) || !f) {
    throw new RangeError("lease index");
  }
  return Uint8Array.prototype.slice.call(f.bytes) as Uint8Array;
}
export function releaseConsumedInventory(reader: CompleteInventoryReader, projectLock: ProjectLockReader): void {
  const r = readers.get(reader as object), l = lockReaders.get(projectLock as object);
  if (!r || !l || r.released || l.released || r.inventory !== l.inventory) {
    throw new TypeError("foreign mixed or released readers");
  }
  const v = inventories.get(r.inventory as object)!; const s = state(v.factory);
  r.released = true; l.released = true;
  s.readers = checkedSub(s.readers, 1); s.lockReaders = checkedSub(s.lockReaders, 1); settle(v);
}
export function inspectLedger(factory: ExperimentalFactory) { const s = state(factory); return token({ ...s }); }
