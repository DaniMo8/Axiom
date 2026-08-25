import { hash as cryptoHash } from "node:crypto";

export interface ExperimentalRawJournalFactory { readonly kind: "experimental-raw-journal-factory" }
export interface ExperimentalJournalIssuer { readonly kind: "experimental-journal-issuer" }
export interface PublicationGenerationOwner { readonly kind: "publication-generation-owner" }
export interface PublicationJournalAuthority { readonly kind: "publication-journal-authority" }
export interface CompletePublicationReleaseSetOwner { readonly kind: "complete-publication-release-set-owner" }
export interface CompletePublicationReleaseSetReader { readonly kind: "complete-publication-release-set-reader" }
export type ReleaseRow = Readonly<{ contractId: string; version: string; releaseId: string }>;
export type TargetRow = Readonly<{ releaseId: string; kind: string; target: string; sha256: string; byteLength: number }>;
export type Outcome = "resolved" | "cancelled" | "abandoned" | "consumed" | "released" | "reconciliation-required";
export type OperationReceipt = Readonly<{ operationId: string; acquisitionId: string; generation: number;
  outcome: Outcome; beforeLedgerHash: string; afterLedgerHash: string }>;
export type ReconciliationRecord = Readonly<{ operationId: string; acquisitionId: string; generation: number;
  stage: string; beforeLedgerHash: string; expectedAfterLedgerHash: string }>;

export class ReleaseSetFailure extends Error {
  readonly code: string;
  constructor(code: string) { super(code); this.name = "ReleaseSetFailure"; this.code = code; }
}

type TerminalInput = Readonly<{ journalLineageId: string; generation: number; outcome: "committed";
  releaseSetId: string; publicationId: string; acquisitionId: string; declaredReleaseCount: number;
  declaredTargetCount: number; membershipDigest: string; releases: readonly ReleaseRow[]; targets: readonly TargetRow[] }>;
type Snapshot = TerminalInput & Readonly<{ terminalRecordBytes: Uint8Array; terminalRecordHash: string;
  epoch: number; aggregateByteLength: number; releases: readonly ReleaseRow[]; targets: readonly TargetRow[] }>;
type AcquisitionState = "reserved" | "committed" | "cancelled" | "settled" | "reconciliation-required";
type FactoryState = { generation: number; epoch: number; acquisitions: number; owners: number; readers: number;
  reconciliations: number; identities: Map<string, AcquisitionState>; operations: Map<string, OperationReceipt>;
  recovery: Map<string, { record: ReconciliationRecord; settle: () => void }>; failpoint: string | undefined;
  issuerLive: boolean; generationOwnerLive: boolean };
type AuthorityState = { factory: ExperimentalRawJournalFactory; snapshot: Snapshot; live: boolean };
type OwnerState = { factory: ExperimentalRawJournalFactory; snapshot: Snapshot; live: boolean };
type ReaderState = { factory: ExperimentalRawJournalFactory; snapshot: Snapshot; live: boolean };

const factories = new WeakMap<object, FactoryState>();
const issuers = new WeakMap<object, ExperimentalRawJournalFactory>();
const generationOwners = new WeakMap<object, ExperimentalRawJournalFactory>();
const authorities = new WeakMap<object, AuthorityState>();
const owners = new WeakMap<object, OwnerState>();
const readers = new WeakMap<object, ReaderState>();
const encoder = new TextEncoder();
const ASCII_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const CONTRACT = /^AX-(?:[A-Z]+-)+[0-9]+$/u;
const VERSION = /^(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})$/u;
const HASH = /^[a-f0-9]{64}$/u;
const KIND = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

function fail(code: string): never { throw new ReleaseSetFailure(code); }
function frozen<T extends object>(value: T): Readonly<T> { return Object.freeze(value); }
function state(factory: ExperimentalRawJournalFactory): FactoryState {
  const value = factories.get(factory as object); if (!value) fail("FOREIGN_FACTORY"); return value;
}
function byteLength(value: string): number { return encoder.encode(value).byteLength; }
function validId(value: unknown): value is string { return typeof value === "string" && byteLength(value) <= 128 && ASCII_ID.test(value); }
function append(parts: Uint8Array[], value: string | number): void {
  const body = encoder.encode(String(value)); const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, body.length); parts.push(size, body);
}
function join(parts: readonly Uint8Array[]): Uint8Array {
  const size = parts.reduce((n, part) => n + part.length, 0); const result = new Uint8Array(size); let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; } return result;
}
function sha(bytes: Uint8Array): string { return cryptoHash("sha256", bytes, "hex"); }
function compare(a: readonly string[], b: readonly string[]): number {
  for (let p = 0; p < a.length; p++) { const aa = encoder.encode(a[p]!); const bb = encoder.encode(b[p]!);
    const n = Math.min(aa.length, bb.length); for (let i = 0; i < n; i++) if (aa[i] !== bb[i]) return aa[i]! - bb[i]!;
    if (aa.length !== bb.length) return aa.length - bb.length; } return 0;
}
// The raw stand-in verifies all descriptors before allowing dynamic field access.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function exact(value: unknown, names: readonly string[], code: string): any {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.getOwnPropertySymbols(value).length || Object.getOwnPropertyNames(value).length !== names.length ||
      names.some((name) => !Object.prototype.hasOwnProperty.call(value, name))) fail(code);
  for (const name of names) { const d = Object.getOwnPropertyDescriptor(value, name); if (!d || !("value" in d)) fail(code); }
  return value;
}
function dense(value: unknown, max: number): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || Object.getOwnPropertySymbols(value).length ||
      value.length < 1 || value.length > max || Object.getOwnPropertyNames(value).length !== value.length + 1) fail("LIMIT_EXCEEDED");
  for (let i = 0; i < value.length; i++) { const d = Object.getOwnPropertyDescriptor(value, String(i)); if (!d || !("value" in d)) fail("INVALID_AUTHORITY"); }
  return value;
}
function validTarget(value: unknown): value is string {
  return typeof value === "string" && value === value.normalize("NFC") && byteLength(value) >= 1 && byteLength(value) <= 512 &&
    !value.startsWith("/") && !value.includes("\\") && !value.endsWith("/") && !/^[A-Za-z]:/u.test(value) &&
    !/[\0-\x1f\x7f]/u.test(value) && !/%2f|%5c/iu.test(value) && value.split("/").every((part) => part && part !== "." && part !== "..");
}
function ledgerHash(f: FactoryState): string {
  const parts: Uint8Array[] = []; append(parts, "AXIOM:RELSET01:LEDGER:1"); append(parts, f.generation); append(parts, f.epoch);
  append(parts, f.acquisitions); append(parts, f.owners); append(parts, f.readers); append(parts, f.reconciliations);
  return sha(join(parts));
}
function receipt(operationId: string, acquisitionId: string, generation: number, outcome: Outcome,
  beforeLedgerHash: string, afterLedgerHash: string): OperationReceipt {
  return frozen({ operationId, acquisitionId, generation, outcome, beforeLedgerHash, afterLedgerHash });
}
function operationPreflight(f: FactoryState, operationId: string): void {
  if (!validId(operationId)) fail("INVALID_AUTHORITY"); if (f.operations.has(operationId) || f.recovery.has(operationId)) fail("REPLAYED_AUTHORITY");
}
function trip(f: FactoryState, point: string): void { if (f.failpoint === point) { f.failpoint = undefined; fail("INJECTED_FAILURE"); } }

export function computeExperimentalMembershipDigest(input: Pick<TerminalInput, "journalLineageId" | "generation" |
  "releaseSetId" | "publicationId" | "releases" | "targets">): string {
  const parts: Uint8Array[] = []; append(parts, "AXIOM:COMPLETE-PUBLICATION-RELEASE-SET:1"); append(parts, input.journalLineageId);
  append(parts, input.generation); append(parts, input.releaseSetId); append(parts, input.publicationId);
  append(parts, input.releases.length); append(parts, input.targets.length);
  for (const row of input.releases) { append(parts, row.contractId); append(parts, row.version); append(parts, row.releaseId); }
  for (const row of input.targets) {
    append(parts, row.releaseId); append(parts, row.kind); append(parts, row.target);
    append(parts, row.sha256); append(parts, row.byteLength);
  }
  return sha(join(parts));
}
function terminalBytes(input: TerminalInput, epoch: number, aggregate: number): Uint8Array {
  const parts: Uint8Array[] = []; append(parts, "AXIOM:RELSET01:COMMITTED-TERMINAL:1"); append(parts, input.journalLineageId);
  append(parts, input.generation); append(parts, epoch); append(parts, input.releaseSetId); append(parts, input.publicationId);
  append(parts, input.acquisitionId); append(parts, input.declaredReleaseCount); append(parts, input.declaredTargetCount);
  append(parts, aggregate); append(parts, input.membershipDigest);
  for (const row of input.releases) { append(parts, row.contractId); append(parts, row.version); append(parts, row.releaseId); }
  for (const row of input.targets) {
    append(parts, row.releaseId); append(parts, row.kind); append(parts, row.target);
    append(parts, row.sha256); append(parts, row.byteLength);
  }
  return join(parts);
}

export function createExperimentalRawJournalFactory(generation = 1): ExperimentalRawJournalFactory {
  if (!Number.isSafeInteger(generation) || generation < 1) fail("STALE_GENERATION");
  const factory = frozen({ kind: "experimental-raw-journal-factory" as const });
  factories.set(factory, { generation, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0,
    identities: new Map(), operations: new Map(), recovery: new Map(), failpoint: undefined,
    issuerLive: false, generationOwnerLive: false }); return factory;
}
export function acquireExperimentalJournalIssuer(factory: ExperimentalRawJournalFactory): ExperimentalJournalIssuer {
  const f = state(factory); if (f.issuerLive) fail("REPLAYED_AUTHORITY"); const issuer = frozen({ kind: "experimental-journal-issuer" as const });
  issuers.set(issuer, factory); f.issuerLive = true; return issuer;
}
export function releaseExperimentalJournalIssuer(issuer: ExperimentalJournalIssuer): void {
  const factory = issuers.get(issuer as object); if (!factory) fail("INVALID_AUTHORITY"); const f = state(factory);
  if (!f.issuerLive) fail("REPLAYED_AUTHORITY"); f.issuerLive = false;
}
export function acquirePublicationGenerationOwner(factory: ExperimentalRawJournalFactory): PublicationGenerationOwner {
  const f = state(factory); if (f.generationOwnerLive) fail("REPLAYED_AUTHORITY"); const owner = frozen({ kind: "publication-generation-owner" as const });
  generationOwners.set(owner, factory); f.generationOwnerLive = true; return owner;
}
export function releasePublicationGenerationOwner(owner: PublicationGenerationOwner): void {
  const factory = generationOwners.get(owner as object); if (!factory) fail("INVALID_AUTHORITY"); const f = state(factory);
  if (!f.generationOwnerLive) fail("REPLAYED_AUTHORITY"); f.generationOwnerLive = false;
}

function validate(raw: unknown, f: FactoryState): Omit<Snapshot, "terminalRecordBytes" | "terminalRecordHash" | "epoch"> {
  const root = exact(raw, ["journalLineageId", "generation", "outcome", "releaseSetId", "publicationId", "acquisitionId",
    "declaredReleaseCount", "declaredTargetCount", "membershipDigest", "releases", "targets"], "INVALID_AUTHORITY");
  if (!validId(root.journalLineageId) || !validId(root.releaseSetId) || !validId(root.publicationId) || !validId(root.acquisitionId) ||
      root.outcome !== "committed" || root.generation !== f.generation ||
      typeof root.membershipDigest !== "string" || !HASH.test(root.membershipDigest)) fail("INVALID_AUTHORITY");
  const releaseInput = dense(root.releases, 256), targetInput = dense(root.targets, 4096);
  if (root.declaredReleaseCount !== releaseInput.length || root.declaredTargetCount !== targetInput.length) fail("INVALID_AUTHORITY");
  const releases: ReleaseRow[] = []; const ids = new Set<string>(); const contracts = new Set<string>();
  for (const value of releaseInput) { const row = exact(value, ["contractId", "version", "releaseId"], "INVALID_RELEASE");
    if (typeof row.contractId !== "string" || !CONTRACT.test(row.contractId) ||
        typeof row.version !== "string" || !VERSION.test(row.version) ||
        !validId(row.releaseId)) fail("INVALID_RELEASE");
    const numeric = row.version.split(".").every((part: string) => Number(part) <= 4_294_967_295);
    if (!numeric) fail("INVALID_RELEASE");
    const item = frozen({ contractId: row.contractId, version: row.version, releaseId: row.releaseId }); const cv = `${item.contractId}\0${item.version}`;
    if (ids.has(item.releaseId) || contracts.has(cv)) fail("DUPLICATE_RELEASE"); if (releases.length && compare(
      [releases.at(-1)!.contractId, releases.at(-1)!.version, releases.at(-1)!.releaseId],
      [item.contractId, item.version, item.releaseId]) >= 0) fail("NON_CANONICAL_ORDER");
    releases.push(item); ids.add(item.releaseId); contracts.add(cv); }
  const targets: TargetRow[] = []; const paths = new Set<string>(); const populated = new Set<string>(); let aggregateByteLength = 0;
  for (const value of targetInput) { const row = exact(value, ["releaseId", "kind", "target", "sha256", "byteLength"], "INVALID_TARGET");
    if (!validId(row.releaseId) || typeof row.kind !== "string" || byteLength(row.kind) > 64 || !KIND.test(row.kind) || !validTarget(row.target) ||
        typeof row.sha256 !== "string" || !HASH.test(row.sha256) ||
        !Number.isSafeInteger(row.byteLength) || Number(row.byteLength) < 0 ||
        Number(row.byteLength) > 67_108_864) fail("INVALID_TARGET");
    if (!ids.has(row.releaseId)) fail("ORPHAN_TARGET"); if (paths.has(row.target)) fail("DUPLICATE_TARGET");
    const item = frozen({ releaseId: row.releaseId, kind: row.kind, target: row.target, sha256: row.sha256, byteLength: Number(row.byteLength) });
    if (targets.length && compare(
      [targets.at(-1)!.releaseId, targets.at(-1)!.target, targets.at(-1)!.kind],
      [item.releaseId, item.target, item.kind]) >= 0) fail("NON_CANONICAL_ORDER");
    aggregateByteLength += item.byteLength;
    if (!Number.isSafeInteger(aggregateByteLength) ||
        aggregateByteLength > 274_877_906_944) fail("ARITHMETIC_OVERFLOW");
    targets.push(item); paths.add(item.target); populated.add(item.releaseId); }
  if (releases.some((row) => !populated.has(row.releaseId))) fail("EMPTY_RELEASE");
  const stable = { journalLineageId: root.journalLineageId, generation: Number(root.generation), outcome: "committed" as const,
    releaseSetId: root.releaseSetId, publicationId: root.publicationId, acquisitionId: root.acquisitionId,
    declaredReleaseCount: releases.length, declaredTargetCount: targets.length, membershipDigest: root.membershipDigest,
    releases: Object.freeze(releases), targets: Object.freeze(targets), aggregateByteLength };
  if (computeExperimentalMembershipDigest(stable) !== stable.membershipDigest) fail("MEMBERSHIP_DIGEST_MISMATCH"); return stable;
}

export function issueExperimentalCommittedTerminal(issuer: ExperimentalJournalIssuer, raw: unknown): PublicationJournalAuthority {
  const factory = issuers.get(issuer as object); if (!factory) fail("INVALID_AUTHORITY");
  const f = state(factory); if (!f.issuerLive) fail("REPLAYED_AUTHORITY");
  const stable = validate(raw, f); if (f.identities.has(stable.acquisitionId)) fail("REPLAYED_AUTHORITY");
  const bytes = terminalBytes(stable, f.epoch, stable.aggregateByteLength); const snapshot = frozen({ ...stable, epoch: f.epoch,
    terminalRecordBytes: new Uint8Array(bytes), terminalRecordHash: sha(bytes) });
  const authority = frozen({ kind: "publication-journal-authority" as const });
  // All fallible registrations precede the scalar commit tail.
  f.identities.set(stable.acquisitionId, "reserved"); try { authorities.set(authority, { factory, snapshot, live: true }); trip(f, "issue-after-register"); }
  catch (error) { f.identities.delete(stable.acquisitionId); throw error; }
  f.acquisitions++; return authority;
}

function terminal(factory: ExperimentalRawJournalFactory, acquisitionId: string, operationId: string, outcome: Outcome,
  before: string, afterCounts: readonly [number, number, number, number]): OperationReceipt {
  const f = state(factory); operationPreflight(f, operationId); const shadow = { ...f, acquisitions: afterCounts[0], owners: afterCounts[1],
    readers: afterCounts[2], reconciliations: afterCounts[3] } as FactoryState;
  return receipt(operationId, acquisitionId, f.generation, outcome, before, ledgerHash(shadow));
}
function reconcileFor(f: FactoryState, receiptValue: OperationReceipt, stage: string, settle: () => void): never {
  const record = frozen({ operationId: receiptValue.operationId, acquisitionId: receiptValue.acquisitionId,
    generation: receiptValue.generation, stage, beforeLedgerHash: receiptValue.beforeLedgerHash,
    expectedAfterLedgerHash: receiptValue.afterLedgerHash });
  f.recovery.set(record.operationId, { record, settle }); f.identities.set(record.acquisitionId, "reconciliation-required"); f.reconciliations++;
  throw new ReleaseSetFailure("RECONCILIATION_REQUIRED");
}

export function cancelExperimentalCommittedTerminal(factory: ExperimentalRawJournalFactory, authority: PublicationJournalAuthority,
  operationId: string): OperationReceipt {
  const f = state(factory), a = authorities.get(authority as object); if (!a) fail("INVALID_AUTHORITY"); if (a.factory !== factory) fail("FOREIGN_FACTORY");
  if (!a.live || f.identities.get(a.snapshot.acquisitionId) !== "reserved") fail("REPLAYED_AUTHORITY"); const before = ledgerHash(f);
  const r = terminal(factory, a.snapshot.acquisitionId, operationId, "cancelled", before, [f.acquisitions - 1, f.owners, f.readers, f.reconciliations]);
  f.operations.set(operationId, r); try { trip(f, "cancel-after-register"); } catch { return reconcileFor(f, r, "cancel", () => {
    a.live = false; f.identities.set(a.snapshot.acquisitionId, "cancelled"); f.acquisitions--;
  }); }
  a.live = false; f.identities.set(a.snapshot.acquisitionId, "cancelled"); f.acquisitions--; return r;
}
export function resolveCompletePublicationReleaseSetOwner(factory: ExperimentalRawJournalFactory, authority: PublicationJournalAuthority,
  generationOwner: PublicationGenerationOwner, expectedGeneration: number, operationId: string): CompletePublicationReleaseSetOwner {
  const f = state(factory), a = authorities.get(authority as object); if (!a) fail("INVALID_AUTHORITY"); if (a.factory !== factory) fail("FOREIGN_FACTORY");
  if (generationOwners.get(generationOwner as object) !== factory || !f.generationOwnerLive) fail("INVALID_AUTHORITY");
  if (!a.live || f.identities.get(a.snapshot.acquisitionId) !== "reserved") fail("REPLAYED_AUTHORITY");
  if (expectedGeneration !== f.generation || a.snapshot.generation !== f.generation || a.snapshot.epoch !== f.epoch) fail("STALE_GENERATION");
  if (sha(a.snapshot.terminalRecordBytes) !== a.snapshot.terminalRecordHash) fail("TERMINAL_HASH_MISMATCH");
  const before = ledgerHash(f), r = terminal(factory, a.snapshot.acquisitionId, operationId, "resolved", before,
    [f.acquisitions - 1, f.owners + 1, f.readers, f.reconciliations]);
  const owner = frozen({ kind: "complete-publication-release-set-owner" as const });
  owners.set(owner, { factory, snapshot: a.snapshot, live: false }); f.operations.set(operationId, r);
  try { trip(f, "resolve-after-register"); } catch { return reconcileFor(f, r, "resolve", () => {
    a.live = false; f.identities.set(a.snapshot.acquisitionId, "cancelled"); f.acquisitions--;
  }); }
  owners.get(owner)!.live = true; a.live = false; f.identities.set(a.snapshot.acquisitionId, "committed"); f.acquisitions--; f.owners++; return owner;
}
export function abandonCompletePublicationReleaseSetOwner(owner: CompletePublicationReleaseSetOwner, operationId: string): OperationReceipt {
  const o = owners.get(owner as object); if (!o || !o.live) fail("ALREADY_CONSUMED"); const f = state(o.factory), before = ledgerHash(f);
  const r = terminal(o.factory, o.snapshot.acquisitionId, operationId, "abandoned", before, [f.acquisitions, f.owners - 1, f.readers, f.reconciliations]);
  f.operations.set(operationId, r); try { trip(f, "abandon-after-register"); } catch { return reconcileFor(f, r, "abandon", () => {
    o.live = false; f.identities.set(o.snapshot.acquisitionId, "settled"); f.owners--;
  }); }
  o.live = false; f.identities.set(o.snapshot.acquisitionId, "settled"); f.owners--; return r;
}
export function consumeCompletePublicationReleaseSet(owner: CompletePublicationReleaseSetOwner, operationId: string): CompletePublicationReleaseSetReader {
  const o = owners.get(owner as object); if (!o || !o.live) fail("ALREADY_CONSUMED"); const f = state(o.factory), before = ledgerHash(f);
  const r = terminal(o.factory, o.snapshot.acquisitionId, operationId, "consumed", before, [f.acquisitions, f.owners - 1, f.readers + 1, f.reconciliations]);
  const reader = frozen({ kind: "complete-publication-release-set-reader" as const });
  readers.set(reader, { factory: o.factory, snapshot: o.snapshot, live: false });
  f.operations.set(operationId, r); try { trip(f, "consume-after-register"); } catch { return reconcileFor(f, r, "consume", () => {
    o.live = false; f.identities.set(o.snapshot.acquisitionId, "settled"); f.owners--;
  }); }
  readers.get(reader)!.live = true; o.live = false; f.owners--; f.readers++; return reader;
}
function reader(value: CompletePublicationReleaseSetReader): ReaderState {
  const r = readers.get(value as object); if (!r) fail("INVALID_AUTHORITY");
  if (!r.live) fail("READER_RELEASED"); return r;
}
export function readCompletePublicationReleaseSetIdentity(value: CompletePublicationReleaseSetReader) {
  const s = reader(value).snapshot; return frozen({ journalLineageId: s.journalLineageId, terminalRecordHash: s.terminalRecordHash,
    terminalRecordBytes: new Uint8Array(s.terminalRecordBytes), adapterEpoch: s.epoch, generation: s.generation, releaseSetId: s.releaseSetId,
    publicationId: s.publicationId, releaseCount: s.releases.length, targetCount: s.targets.length,
    aggregateByteLength: s.aggregateByteLength, membershipDigest: s.membershipDigest });
}
export function readCompletePublicationRelease(value: CompletePublicationReleaseSetReader, index: number): ReleaseRow {
  const rows = reader(value).snapshot.releases;
  if (!Number.isSafeInteger(index) || index < 0 || index >= rows.length) fail("INVALID_RELEASE");
  return frozen({ ...rows[index]! });
}
export function readCompletePublicationTarget(value: CompletePublicationReleaseSetReader, index: number): TargetRow {
  const rows = reader(value).snapshot.targets;
  if (!Number.isSafeInteger(index) || index < 0 || index >= rows.length) fail("INVALID_TARGET");
  return frozen({ ...rows[index]! });
}
export function releaseCompletePublicationReleaseSetReader(value: CompletePublicationReleaseSetReader, operationId: string): OperationReceipt {
  const rstate = reader(value), f = state(rstate.factory), before = ledgerHash(f); const r = terminal(rstate.factory,
    rstate.snapshot.acquisitionId, operationId, "released", before, [f.acquisitions, f.owners, f.readers - 1, f.reconciliations]);
  f.operations.set(operationId, r); try { trip(f, "release-after-register"); } catch { return reconcileFor(f, r, "release", () => {
    rstate.live = false; f.identities.set(rstate.snapshot.acquisitionId, "settled"); f.readers--;
  }); }
  rstate.live = false; f.identities.set(rstate.snapshot.acquisitionId, "settled"); f.readers--; return r;
}
export function inspectExperimentalOperation(factory: ExperimentalRawJournalFactory,
  operationId: string): OperationReceipt | undefined {
  return state(factory).operations.get(operationId);
}
export function inspectExperimentalReconciliation(factory: ExperimentalRawJournalFactory,
  operationId: string): ReconciliationRecord | undefined {
  return state(factory).recovery.get(operationId)?.record;
}
export function settleExperimentalReconciliation(factory: ExperimentalRawJournalFactory, operationId: string): ReconciliationRecord {
  const f = state(factory), recovery = f.recovery.get(operationId); if (!recovery) fail("INVALID_AUTHORITY");
  recovery.settle(); f.recovery.delete(operationId); f.reconciliations--; return recovery.record;
}
export function armExperimentalFailpoint(factory: ExperimentalRawJournalFactory, point: string): void {
  const f = state(factory); if (f.failpoint) fail("REPLAYED_AUTHORITY"); f.failpoint = point;
}
export function advanceExperimentalPublicationGeneration(factory: ExperimentalRawJournalFactory, owner: PublicationGenerationOwner, expected: number): number {
  const f = state(factory); if (generationOwners.get(owner as object) !== factory || !f.generationOwnerLive) fail("INVALID_AUTHORITY");
  if (expected !== f.generation) fail("STALE_GENERATION"); if (f.acquisitions || f.owners || f.readers || f.reconciliations) fail("RECONCILIATION_REQUIRED");
  if (f.generation === Number.MAX_SAFE_INTEGER) fail("ARITHMETIC_OVERFLOW"); f.generation++; f.epoch++; return f.generation;
}
export function inspectExperimentalReleaseSetLedger(factory: ExperimentalRawJournalFactory) { const f = state(factory); return frozen({
  generation: f.generation, epoch: f.epoch, acquisitions: f.acquisitions, owners: f.owners, readers: f.readers,
  reconciliations: f.reconciliations, ledgerHash: ledgerHash(f) }); }
