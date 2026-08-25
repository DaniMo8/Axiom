import { hash as cryptoHash } from "node:crypto";

/* Experimental raw terminal adapter. It is not approved and cannot establish
 * production authenticity. It exists only to exercise the RELSET01 contract. */
export interface ExperimentalRawTerminalAdapterFactory {
  readonly kind: "experimental-raw-terminal-adapter-factory";
}
export interface PublicationJournalAuthority {
  readonly kind: "experimental-publication-journal-authority";
}
export interface CompletePublicationReleaseSetOwner {
  readonly kind: "complete-publication-release-set-owner";
}
export interface CompletePublicationReleaseSetReader {
  readonly kind: "complete-publication-release-set-reader";
}
export type ReleaseRow = Readonly<{ contractId: string; version: string; releaseId: string }>;
export type TargetRow = Readonly<{
  releaseId: string; kind: string; target: string; sha256: string; byteLength: number;
}>;
export type SettlementReceipt = Readonly<{
  acquisitionId: string; releaseSetId: string; generation: number; outcome: "released";
}>;

export class ReleaseSetFailure extends Error {
  readonly code: string;
  constructor(code: string) { super(code); this.name = "ReleaseSetFailure"; this.code = code; }
}

type TerminalInput = Readonly<{
  journalLineageId: string;
  terminalRecordHash: string;
  generation: number;
  outcome: "committed" | "planned" | "active" | "interrupted" | "rolled-back" | "ambiguous";
  releaseSetId: string;
  publicationId: string;
  acquisitionId: string;
  epoch: number;
  declaredReleaseCount: number;
  declaredTargetCount: number;
  membershipDigest: string;
  releases: readonly ReleaseRow[];
  targets: readonly TargetRow[];
}>;
type Snapshot = TerminalInput & { releases: readonly ReleaseRow[]; targets: readonly TargetRow[] };
type FactoryState = {
  generation: number; epoch: number; acquisitions: number; owners: number; readers: number;
  reconciliations: number; spent: Set<string>;
};
type AuthorityState = { factory: ExperimentalRawTerminalAdapterFactory; snapshot: Snapshot; live: boolean };
type OwnerState = { factory: ExperimentalRawTerminalAdapterFactory; snapshot: Snapshot; live: boolean };
type ReaderState = { factory: ExperimentalRawTerminalAdapterFactory; snapshot: Snapshot; live: boolean };

const factories = new WeakMap<object, FactoryState>();
const authorities = new WeakMap<object, AuthorityState>();
const owners = new WeakMap<object, OwnerState>();
const readers = new WeakMap<object, ReaderState>();
const ASCII_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const CONTRACT = /^AX-(?:[A-Z]+-)+[0-9]+$/u;
const VERSION = /^(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})$/u;
const HASH = /^[a-f0-9]{64}$/u;
const KIND = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const encoder = new TextEncoder();

function fail(code: string): never { throw new ReleaseSetFailure(code); }
function state(factory: ExperimentalRawTerminalAdapterFactory): FactoryState {
  const value = factories.get(factory as object); if (!value) fail("FOREIGN_FACTORY"); return value;
}
function token<T extends object>(value: T): Readonly<T> { return Object.freeze(value); }
function bytes(value: string): number { return encoder.encode(value).byteLength; }
function validId(value: unknown): value is string {
  return typeof value === "string" && bytes(value) <= 128 && ASCII_ID.test(value);
}
function compare(...parts: [string, string][]): number {
  for (const [a, b] of parts) { const aa = encoder.encode(a), bb = encoder.encode(b); const n = Math.min(aa.length, bb.length);
    for (let i = 0; i < n; i++) { if (aa[i] !== bb[i]) return aa[i]! - bb[i]!; }
    if (aa.length !== bb.length) return aa.length - bb.length;
  } return 0;
}
function validVersion(value: unknown): value is string {
  if (typeof value !== "string") return false; const match = VERSION.exec(value); if (!match) return false;
  return match.slice(1).every((part) => Number(part) <= 4_294_967_295);
}
function validTarget(value: unknown): value is string {
  if (typeof value !== "string" || value !== value.normalize("NFC") || bytes(value) < 1 || bytes(value) > 512 ||
      value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.endsWith("/") ||
      /^[A-Za-z]:/u.test(value) || /[\0-\x1f\x7f]/u.test(value) || /%2f|%5c/iu.test(value)) return false;
  return value.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}
function field(value: unknown, name: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value as object, name);
  if (!descriptor || !("value" in descriptor)) fail("INVALID_AUTHORITY"); return descriptor.value;
}
// The adapter has checked every property descriptor before this dynamic record is used.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function exact(value: unknown, names: readonly string[], code: string): any {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.getOwnPropertySymbols(value).length !== 0 || Object.getOwnPropertyNames(value).length !== names.length ||
      names.some((name) => !Object.prototype.hasOwnProperty.call(value, name))) fail(code);
  for (const name of names) field(value, name); return value as Record<string, unknown>;
}
function dense(value: unknown, max: number, code: string): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || Object.getOwnPropertySymbols(value).length ||
      !Number.isSafeInteger(value.length) || value.length < 1 || value.length > max ||
      Object.getOwnPropertyNames(value).length !== value.length + 1) fail(code);
  for (let i = 0; i < value.length; i++) field(value, String(i)); return value;
}
function append(parts: Uint8Array[], value: string | number): void {
  const body = encoder.encode(String(value)); const size = new Uint8Array(4); new DataView(size.buffer).setUint32(0, body.length);
  parts.push(size, body);
}
export function computeExperimentalMembershipDigest(input: {
  journalLineageId: string; generation: number; releaseSetId: string; publicationId: string;
  releases: readonly ReleaseRow[]; targets: readonly TargetRow[];
}): string {
  const parts: Uint8Array[] = []; append(parts, "AXIOM:COMPLETE-PUBLICATION-RELEASE-SET:1");
  append(parts, input.journalLineageId); append(parts, input.generation); append(parts, input.releaseSetId);
  append(parts, input.publicationId); append(parts, input.releases.length); append(parts, input.targets.length);
  for (const row of input.releases) { append(parts, row.contractId); append(parts, row.version); append(parts, row.releaseId); }
  for (const row of input.targets) { append(parts, row.releaseId); append(parts, row.kind); append(parts, row.target);
    append(parts, row.sha256); append(parts, row.byteLength); }
  const length = parts.reduce((sum, part) => sum + part.length, 0); const joined = new Uint8Array(length); let offset = 0;
  for (const part of parts) { joined.set(part, offset); offset += part.length; }
  return cryptoHash("sha256", joined, "hex");
}

export function createExperimentalRawTerminalAdapterFactory(generation = 1): ExperimentalRawTerminalAdapterFactory {
  if (!Number.isSafeInteger(generation) || generation < 1) fail("STALE_GENERATION");
  const factory = token({ kind: "experimental-raw-terminal-adapter-factory" as const });
  factories.set(factory, { generation, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0, spent: new Set() });
  return factory;
}

export function issueExperimentalRawTerminalAuthority(factory: ExperimentalRawTerminalAdapterFactory,
  raw: unknown): PublicationJournalAuthority {
  const f = state(factory); const root = exact(raw, ["journalLineageId", "terminalRecordHash", "generation", "outcome",
    "releaseSetId", "publicationId", "acquisitionId", "epoch", "declaredReleaseCount", "declaredTargetCount",
    "membershipDigest", "releases", "targets"], "INVALID_AUTHORITY");
  const releaseInput = dense(root.releases, 256, "LIMIT_EXCEEDED"); const targetInput = dense(root.targets, 4096, "LIMIT_EXCEEDED");
  if (!validId(root.journalLineageId) || !validId(root.releaseSetId) || !validId(root.publicationId) ||
      !validId(root.acquisitionId) || typeof root.terminalRecordHash !== "string" || !HASH.test(root.terminalRecordHash) ||
      typeof root.membershipDigest !== "string" || !HASH.test(root.membershipDigest)) fail("INVALID_AUTHORITY");
  if (root.outcome !== "committed") {
    if (root.outcome === "rolled-back") fail("ROLLED_BACK"); if (root.outcome === "ambiguous") fail("AMBIGUOUS_JOURNAL"); fail("NON_TERMINAL");
  }
  if (root.generation !== f.generation) fail("STALE_GENERATION"); if (root.epoch !== f.epoch) fail("GENERATION_ADVANCED");
  if (root.declaredReleaseCount !== releaseInput.length || root.declaredTargetCount !== targetInput.length) fail("INVALID_AUTHORITY");
  if (f.spent.has(root.acquisitionId)) fail("REPLAYED_AUTHORITY");
  const releases: ReleaseRow[] = []; const releaseIds = new Set<string>(); const contracts = new Set<string>();
  let priorRelease: ReleaseRow | undefined;
  for (const item of releaseInput) {
    const row = exact(item, ["contractId", "version", "releaseId"], "INVALID_RELEASE");
    if (typeof row.contractId !== "string" || !CONTRACT.test(row.contractId) || !validVersion(row.version) || !validId(row.releaseId)) fail("INVALID_RELEASE");
    const contractVersion = `${row.contractId}\0${row.version}`; if (releaseIds.has(row.releaseId) || contracts.has(contractVersion)) fail("DUPLICATE_RELEASE");
    const frozen = token({ contractId: row.contractId, version: row.version, releaseId: row.releaseId });
    if (priorRelease && compare(
      [priorRelease.contractId, frozen.contractId],
      [priorRelease.version, frozen.version],
      [priorRelease.releaseId, frozen.releaseId],
    ) >= 0) fail("NON_CANONICAL_ORDER");
    releases.push(frozen); releaseIds.add(frozen.releaseId); contracts.add(contractVersion); priorRelease = frozen;
  }
  const targets: TargetRow[] = []; const paths = new Set<string>();
  const counts = new Map<string, number>(); let priorTarget: TargetRow | undefined; let total = 0;
  for (const item of targetInput) {
    const row = exact(item, ["releaseId", "kind", "target", "sha256", "byteLength"], "INVALID_TARGET");
    if (!validId(row.releaseId) || typeof row.kind !== "string" || bytes(row.kind) > 64 || !KIND.test(row.kind) ||
        !validTarget(row.target) || typeof row.sha256 !== "string" || !HASH.test(row.sha256) ||
        !Number.isSafeInteger(row.byteLength) || (row.byteLength as number) < 0 || (row.byteLength as number) > 67_108_864) fail("INVALID_TARGET");
    if (!releaseIds.has(row.releaseId)) fail("ORPHAN_TARGET"); if (paths.has(row.target)) fail("DUPLICATE_TARGET");
    const frozen = token({ releaseId: row.releaseId, kind: row.kind, target: row.target, sha256: row.sha256, byteLength: row.byteLength as number });
    if (priorTarget && compare(
      [priorTarget.releaseId, frozen.releaseId],
      [priorTarget.target, frozen.target],
      [priorTarget.kind, frozen.kind],
    ) >= 0) fail("NON_CANONICAL_ORDER");
    total += frozen.byteLength; if (!Number.isSafeInteger(total) || total > 274_877_906_944) fail("ARITHMETIC_OVERFLOW");
    targets.push(frozen); paths.add(frozen.target); counts.set(frozen.releaseId, (counts.get(frozen.releaseId) ?? 0) + 1); priorTarget = frozen;
  }
  if (releases.some((row) => !counts.has(row.releaseId))) fail("EMPTY_RELEASE");
  const digest = computeExperimentalMembershipDigest({ journalLineageId: root.journalLineageId, generation: root.generation as number,
    releaseSetId: root.releaseSetId, publicationId: root.publicationId, releases, targets });
  if (digest !== root.membershipDigest) fail("MEMBERSHIP_DIGEST_MISMATCH"); if (root.epoch !== f.epoch) fail("GENERATION_ADVANCED");
  const snapshot = token({ ...root, releases: Object.freeze(releases), targets: Object.freeze(targets) }) as Snapshot;
  const authority = token({ kind: "experimental-publication-journal-authority" as const });
  authorities.set(authority, { factory, snapshot, live: true }); f.acquisitions++; return authority;
}

export function cancelExperimentalRawTerminalAuthority(factory: ExperimentalRawTerminalAdapterFactory,
  authority: PublicationJournalAuthority): Readonly<{ acquisitionId: string; outcome: "cancelled" }> {
  const value = authorities.get(authority as object); if (!value || value.factory !== factory) fail("FOREIGN_FACTORY");
  if (!value.live) fail("REPLAYED_AUTHORITY"); value.live = false; const f = state(factory); f.acquisitions--;
  return token({ acquisitionId: value.snapshot.acquisitionId, outcome: "cancelled" as const });
}

function independentlyVerifySnapshot(snapshot: Snapshot): void {
  if (snapshot.declaredReleaseCount !== snapshot.releases.length ||
      snapshot.declaredTargetCount !== snapshot.targets.length) fail("INVALID_AUTHORITY");
  const releaseIds = new Set<string>(); const contractVersions = new Set<string>();
  for (let i = 0; i < snapshot.releases.length; i++) {
    const row = snapshot.releases[i]!; const key = `${row.contractId}\0${row.version}`;
    if (releaseIds.has(row.releaseId) || contractVersions.has(key)) fail("DUPLICATE_RELEASE");
    const prior = snapshot.releases[i - 1];
    if (prior && compare([prior.contractId, row.contractId], [prior.version, row.version],
      [prior.releaseId, row.releaseId]) >= 0) fail("NON_CANONICAL_ORDER");
    releaseIds.add(row.releaseId); contractVersions.add(key);
  }
  const paths = new Set<string>(); const populated = new Set<string>(); let aggregate = 0;
  for (let i = 0; i < snapshot.targets.length; i++) {
    const row = snapshot.targets[i]!; if (!releaseIds.has(row.releaseId)) fail("ORPHAN_TARGET");
    if (paths.has(row.target)) fail("DUPLICATE_TARGET"); const prior = snapshot.targets[i - 1];
    if (prior && compare([prior.releaseId, row.releaseId], [prior.target, row.target],
      [prior.kind, row.kind]) >= 0) fail("NON_CANONICAL_ORDER");
    aggregate += row.byteLength; if (!Number.isSafeInteger(aggregate) || aggregate > 274_877_906_944) {
      fail("ARITHMETIC_OVERFLOW");
    }
    paths.add(row.target); populated.add(row.releaseId);
  }
  if (snapshot.releases.some((row) => !populated.has(row.releaseId))) fail("EMPTY_RELEASE");
  const digest = computeExperimentalMembershipDigest(snapshot);
  if (digest !== snapshot.membershipDigest) fail("MEMBERSHIP_DIGEST_MISMATCH");
}

export function resolveCompletePublicationReleaseSetOwner(factory: ExperimentalRawTerminalAdapterFactory,
  authority: PublicationJournalAuthority, expectedGeneration: number): CompletePublicationReleaseSetOwner {
  const f = state(factory); const value = authorities.get(authority as object);
  if (!value) fail("INVALID_AUTHORITY"); if (value.factory !== factory) fail("FOREIGN_FACTORY"); if (!value.live) fail("REPLAYED_AUTHORITY");
  if (expectedGeneration !== f.generation || value.snapshot.generation !== f.generation) fail("STALE_GENERATION");
  if (value.snapshot.epoch !== f.epoch) fail("GENERATION_ADVANCED");
  const sampledEpoch = f.epoch; independentlyVerifySnapshot(value.snapshot);
  if (sampledEpoch !== f.epoch || value.snapshot.epoch !== f.epoch) fail("GENERATION_ADVANCED");
  const owner = token({ kind: "complete-publication-release-set-owner" as const });
  owners.set(owner, { factory, snapshot: value.snapshot, live: true }); value.live = false; f.acquisitions--; f.owners++;
  f.spent.add(value.snapshot.acquisitionId); return owner;
}

export function abandonCompletePublicationReleaseSetOwner(
  owner: CompletePublicationReleaseSetOwner,
): Readonly<{ acquisitionId: string; outcome: "abandoned" }> {
  const value = owners.get(owner as object); if (!value) fail("INVALID_AUTHORITY"); if (!value.live) fail("ALREADY_CONSUMED");
  value.live = false; state(value.factory).owners--; return token({ acquisitionId: value.snapshot.acquisitionId, outcome: "abandoned" as const });
}

export function consumeCompletePublicationReleaseSet(owner: CompletePublicationReleaseSetOwner): CompletePublicationReleaseSetReader {
  const value = owners.get(owner as object); if (!value) fail("INVALID_AUTHORITY"); if (!value.live) fail("ALREADY_CONSUMED");
  const f = state(value.factory); if (value.snapshot.generation !== f.generation || value.snapshot.epoch !== f.epoch) fail("STALE_GENERATION");
  const reader = token({ kind: "complete-publication-release-set-reader" as const });
  readers.set(reader, { factory: value.factory, snapshot: value.snapshot, live: true }); value.live = false; f.owners--; f.readers++; return reader;
}
function reader(reader: CompletePublicationReleaseSetReader): ReaderState {
  const value = readers.get(reader as object); if (!value) fail("INVALID_AUTHORITY"); if (!value.live) fail("READER_RELEASED"); return value;
}
export function readCompletePublicationReleaseSetIdentity(value: CompletePublicationReleaseSetReader) {
  const s = reader(value).snapshot; return token({ journalLineageId: s.journalLineageId, terminalRecordHash: s.terminalRecordHash,
    adapterEpoch: s.epoch, generation: s.generation, releaseSetId: s.releaseSetId, publicationId: s.publicationId,
    releaseCount: s.releases.length, targetCount: s.targets.length, aggregateByteLength: s.targets.reduce((n, x) => n + x.byteLength, 0),
    membershipDigest: s.membershipDigest });
}
export function readCompletePublicationRelease(value: CompletePublicationReleaseSetReader, index: number): ReleaseRow {
  const rows = reader(value).snapshot.releases; if (!Number.isSafeInteger(index) || index < 0 || index >= rows.length) fail("INVALID_RELEASE");
  const row = rows[index]!; return token({ contractId: row.contractId, version: row.version, releaseId: row.releaseId });
}
export function readCompletePublicationTarget(value: CompletePublicationReleaseSetReader, index: number): TargetRow {
  const rows = reader(value).snapshot.targets; if (!Number.isSafeInteger(index) || index < 0 || index >= rows.length) fail("INVALID_TARGET");
  const row = rows[index]!; return token({ releaseId: row.releaseId, kind: row.kind, target: row.target, sha256: row.sha256, byteLength: row.byteLength });
}
export function releaseCompletePublicationReleaseSetReader(value: CompletePublicationReleaseSetReader): SettlementReceipt {
  const r = reader(value); r.live = false; state(r.factory).readers--; return token({ acquisitionId: r.snapshot.acquisitionId,
    releaseSetId: r.snapshot.releaseSetId, generation: r.snapshot.generation, outcome: "released" as const });
}
export function advanceExperimentalPublicationGeneration(factory: ExperimentalRawTerminalAdapterFactory, expected: number): number {
  const f = state(factory); if (expected !== f.generation) fail("STALE_GENERATION");
  if (f.acquisitions || f.owners || f.readers || f.reconciliations) fail("RECONCILIATION_REQUIRED");
  if (f.generation === Number.MAX_SAFE_INTEGER) fail("ARITHMETIC_OVERFLOW"); f.generation++; f.epoch++; return f.generation;
}
export function inspectExperimentalReleaseSetLedger(factory: ExperimentalRawTerminalAdapterFactory) {
  const f = state(factory); return token({ generation: f.generation, epoch: f.epoch, acquisitions: f.acquisitions,
    owners: f.owners, readers: f.readers, reconciliations: f.reconciliations });
}
