import { hash as cryptoHash } from "node:crypto";

export interface ExperimentalRawJournalFactory { readonly kind: "experimental-raw-journal-factory" }
export interface ExperimentalJournalIssuer { readonly kind: "experimental-journal-issuer" }
export interface PublicationGenerationOwner { readonly kind: "publication-generation-owner" }
export interface PublicationJournalAuthority { readonly kind: "publication-journal-authority" }
export interface CompletePublicationReleaseSetOwner { readonly kind: "complete-publication-release-set-owner" }
export interface CompletePublicationReleaseSetReader { readonly kind: "complete-publication-release-set-reader" }
export type ReleaseRow = Readonly<{ contractId: string; version: string; releaseId: string }>;
export type TargetRow = Readonly<{ releaseId: string; kind: string; target: string; sha256: string; byteLength: number }>;
export type Ledger = Readonly<{ generation: number; epoch: number; acquisitions: number; owners: number;
  readers: number; reconciliations: number; reservedOperations: number;
  identities: number; operations: number; identityLimit: number; operationLimit: number;
  ledgerHash: string }>;
export type Outcome = "resolved" | "cancelled" | "abandoned" | "consumed" | "released";
export type OperationReceipt = Readonly<{ operationId: string; acquisitionId: string; generation: number;
  outcome: Outcome; journalLineageId: string; terminalRecordHash: string;
  releaseSetId: string; publicationId: string; membershipDigest: string;
  beforeLedger: Ledger; afterLedger: Ledger; beforeLedgerHash: string; afterLedgerHash: string }>;
export type ReconciliationRecord = Readonly<{ operationId: string; acquisitionId: string; generation: number;
  stage: string; recoveryOutcome: "cancelled-to-prior" | "abandoned-to-prior" | "released-to-prior";
  reconciledBefore: Ledger; reconciledAfter: Ledger }>;
export type CapacityRefusalReceipt = Readonly<{ format: "AXRELSETCAPACITYREFUSAL1";
  generation: number; epoch: number; identities: number; identityLimit: number;
  operations: number; reservedOperations: number; operationLimit: number;
  retryable: false; requiredAction: "governed-archive-or-replacement-factory" }>;

export class ReleaseSetFailure extends Error {
  readonly code: string;
  constructor(code: string) { super(code); this.name = "ReleaseSetFailure"; this.code = code; }
}

type TerminalInput = Readonly<{ journalLineageId: string; generation: number; outcome: "committed";
  releaseSetId: string; publicationId: string; acquisitionId: string; declaredReleaseCount: number;
  declaredTargetCount: number; membershipDigest: string; releases: readonly ReleaseRow[]; targets: readonly TargetRow[] }>;
type Snapshot = TerminalInput & Readonly<{ terminalRecordHash: string; terminalRecordLength: number;
  epoch: number; aggregateByteLength: number }>;
type IdentityState = "reserved" | "owner-active" | "reader-active" | "cancelled" | "settled" | "reconciliation-required";
type IdentityCell = { state: IdentityState; reservedOperations: number };
type AuthorityState = { factory: ExperimentalRawJournalFactory; snapshot: Snapshot; identity: IdentityCell; live: boolean };
type OwnerState = { factory: ExperimentalRawJournalFactory; snapshot: Snapshot; identity: IdentityCell; live: boolean };
type ReaderState = { factory: ExperimentalRawJournalFactory; snapshot: Snapshot; identity: IdentityCell; live: boolean };
type RecoveryCell = { mode: "inactive" | "active" | "settled"; record: ReconciliationRecord;
  settle: () => void; settlementPrepared: boolean };
type OperationCell = { receipt: OperationReceipt; recovery: RecoveryCell };
type FactoryState = { generation: number; epoch: number; acquisitions: number; owners: number; readers: number;
  reconciliations: number; identities: Map<string, IdentityCell>; operations: Map<string, OperationCell>;
  reservedOperations: number; identityLimit: number; operationLimit: number; failpoint: string | undefined;
  issuerLive: boolean; generationOwnerLive: boolean };

const MAX_IDENTITIES = 64;
const MAX_OPERATIONS = 256;
const factories = new WeakMap<object, FactoryState>();
const issuers = new WeakMap<object, ExperimentalRawJournalFactory>();
const generationOwners = new WeakMap<object, {
  factory: ExperimentalRawJournalFactory; generation: number; epoch: number; live: boolean;
}>();
const authorities = new WeakMap<object, AuthorityState>();
const owners = new WeakMap<object, OwnerState>();
const readers = new WeakMap<object, ReaderState>();
const encoder = new TextEncoder();
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const CONTRACT = /^AX-(?:[A-Z]+-)+[0-9]+$/u;
const VERSION = /^(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})\.(0|[1-9][0-9]{0,9})$/u;
const HASH = /^[a-f0-9]{64}$/u;
const KIND = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

function fail(code: string): never { throw new ReleaseSetFailure(code); }
function frozen<T extends object>(value: T): Readonly<T> { return Object.freeze(value); }
function state(factory: ExperimentalRawJournalFactory): FactoryState {
  const value = factories.get(factory as object); if (!value) fail("FOREIGN_FACTORY"); return value;
}
function bytes(value: string): number { return encoder.encode(value).byteLength; }
function validId(value: unknown): value is string {
  return typeof value === "string" && bytes(value) <= 128 && ID.test(value);
}
function append(parts: Uint8Array[], value: string | number): void {
  const body = encoder.encode(String(value)); const prefix = new Uint8Array(4);
  new DataView(prefix.buffer).setUint32(0, body.length); parts.push(prefix, body);
}
function join(parts: readonly Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0); const result = new Uint8Array(length); let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; } return result;
}
function sha(value: Uint8Array): string { return cryptoHash("sha256", value, "hex"); }
function compare(left: readonly string[], right: readonly string[]): number {
  for (let part = 0; part < left.length; part++) {
    const a = encoder.encode(left[part]!); const b = encoder.encode(right[part]!); const length = Math.min(a.length, b.length);
    for (let index = 0; index < length; index++) if (a[index] !== b[index]) return a[index]! - b[index]!;
    if (a.length !== b.length) return a.length - b.length;
  }
  return 0;
}
// Raw reflection is deliberately confined to this unauthentic experimental adapter.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function exact(value: unknown, names: readonly string[], code: string): any {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.getOwnPropertySymbols(value).length || Object.getOwnPropertyNames(value).length !== names.length ||
      names.some((name) => !Object.prototype.hasOwnProperty.call(value, name))) fail(code);
  for (const name of names) {
    const descriptor = Object.getOwnPropertyDescriptor(value, name); if (!descriptor || !("value" in descriptor)) fail(code);
  }
  return value;
}
function dense(value: unknown, maximum: number): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || Object.getOwnPropertySymbols(value).length ||
      value.length < 1 || value.length > maximum || Object.getOwnPropertyNames(value).length !== value.length + 1) fail("LIMIT_EXCEEDED");
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor)) fail("INVALID_AUTHORITY");
  }
  return value;
}
function validTarget(value: unknown): value is string {
  return typeof value === "string" && value === value.normalize("NFC") && bytes(value) >= 1 && bytes(value) <= 512 &&
    !value.startsWith("/") && !value.includes("\\") && !value.endsWith("/") && !/^[A-Za-z]:/u.test(value) &&
    !/[\0-\x1f\x7f]/u.test(value) && !/%2f|%5c/iu.test(value) &&
    value.split("/").every((part) => part && part !== "." && part !== "..");
}
function ledgerFrom(f: FactoryState, counts?: readonly [number, number, number, number],
  evidence?: readonly [number, number, number]): Ledger {
  const values = counts ?? [f.acquisitions, f.owners, f.readers, f.reconciliations];
  const evidenceValues = evidence ?? [f.reservedOperations, f.identities.size, f.operations.size];
  if (values.some((value) => !Number.isSafeInteger(value) || value < 0)) fail("ARITHMETIC_OVERFLOW");
  if (evidenceValues.some((value) => !Number.isSafeInteger(value) || value < 0)) fail("ARITHMETIC_OVERFLOW");
  const parts: Uint8Array[] = []; append(parts, "AXIOM:RELSET01:LEDGER:1"); append(parts, f.generation); append(parts, f.epoch);
  for (const value of values) append(parts, value);
  for (const value of evidenceValues) append(parts, value);
  append(parts, f.identityLimit); append(parts, f.operationLimit);
  return frozen({ generation: f.generation, epoch: f.epoch, acquisitions: values[0]!, owners: values[1]!,
    readers: values[2]!, reconciliations: values[3]!, reservedOperations: evidenceValues[0]!,
    identities: evidenceValues[1]!, operations: evidenceValues[2]!, identityLimit: f.identityLimit,
    operationLimit: f.operationLimit, ledgerHash: sha(join(parts)) });
}
function trip(f: FactoryState, point: string): void {
  if (f.failpoint === point) { f.failpoint = undefined; fail("INJECTED_FAILURE"); }
}

export function computeExperimentalMembershipDigest(input: Pick<TerminalInput, "journalLineageId" | "generation" |
  "releaseSetId" | "publicationId" | "releases" | "targets">): string {
  const parts: Uint8Array[] = []; append(parts, "AXIOM:COMPLETE-PUBLICATION-RELEASE-SET:1"); append(parts, input.journalLineageId);
  append(parts, input.generation); append(parts, input.releaseSetId); append(parts, input.publicationId);
  append(parts, input.releases.length); append(parts, input.targets.length);
  for (const row of input.releases) { append(parts, row.contractId); append(parts, row.version); append(parts, row.releaseId); }
  for (const row of input.targets) {
    append(parts, row.releaseId); append(parts, row.kind); append(parts, row.target); append(parts, row.sha256); append(parts, row.byteLength);
  }
  return sha(join(parts));
}
function terminalProjection(input: TerminalInput, epoch: number, aggregate: number): Uint8Array {
  const parts: Uint8Array[] = []; append(parts, "AXIOM:RELSET01:COMMITTED-TERMINAL:1"); append(parts, input.journalLineageId);
  append(parts, input.generation); append(parts, epoch); append(parts, input.releaseSetId); append(parts, input.publicationId);
  append(parts, input.acquisitionId); append(parts, input.declaredReleaseCount); append(parts, input.declaredTargetCount);
  append(parts, aggregate); append(parts, input.membershipDigest);
  for (const row of input.releases) { append(parts, row.contractId); append(parts, row.version); append(parts, row.releaseId); }
  for (const row of input.targets) {
    append(parts, row.releaseId); append(parts, row.kind); append(parts, row.target); append(parts, row.sha256); append(parts, row.byteLength);
  }
  return join(parts);
}

export function createExperimentalRawJournalFactory(generation = 1,
  limits: Readonly<{ identityLimit: number; operationLimit: number }> =
    { identityLimit: MAX_IDENTITIES, operationLimit: MAX_OPERATIONS }): ExperimentalRawJournalFactory {
  if (!Number.isSafeInteger(generation) || generation < 1) fail("STALE_GENERATION");
  if (!Number.isSafeInteger(limits.identityLimit) || limits.identityLimit < 1 || limits.identityLimit > MAX_IDENTITIES ||
      !Number.isSafeInteger(limits.operationLimit) || limits.operationLimit < 3 || limits.operationLimit > MAX_OPERATIONS) {
    fail("LIMIT_EXCEEDED");
  }
  const factory = frozen({ kind: "experimental-raw-journal-factory" as const });
  factories.set(factory, { generation, epoch: 1, acquisitions: 0, owners: 0, readers: 0, reconciliations: 0,
    identities: new Map(), operations: new Map(), reservedOperations: 0, identityLimit: limits.identityLimit,
    operationLimit: limits.operationLimit, failpoint: undefined, issuerLive: false, generationOwnerLive: false });
  return factory;
}
export function acquireExperimentalJournalIssuer(factory: ExperimentalRawJournalFactory): ExperimentalJournalIssuer {
  const f = state(factory); if (f.issuerLive) fail("REPLAYED_AUTHORITY");
  const issuer = frozen({ kind: "experimental-journal-issuer" as const }); issuers.set(issuer, factory); f.issuerLive = true; return issuer;
}
export function releaseExperimentalJournalIssuer(issuer: ExperimentalJournalIssuer): void {
  const factory = issuers.get(issuer as object); if (!factory) fail("INVALID_AUTHORITY"); const f = state(factory);
  if (!f.issuerLive) fail("REPLAYED_AUTHORITY"); f.issuerLive = false;
}
export function acquirePublicationGenerationOwner(factory: ExperimentalRawJournalFactory): PublicationGenerationOwner {
  const f = state(factory); if (f.generationOwnerLive) fail("REPLAYED_AUTHORITY");
  const owner = frozen({ kind: "publication-generation-owner" as const });
  generationOwners.set(owner, { factory, generation: f.generation, epoch: f.epoch, live: true });
  f.generationOwnerLive = true; return owner;
}
export function releasePublicationGenerationOwner(owner: PublicationGenerationOwner): void {
  const binding = generationOwners.get(owner as object); if (!binding) fail("INVALID_AUTHORITY");
  const f = state(binding.factory);
  if (!binding.live || !f.generationOwnerLive) fail("REPLAYED_AUTHORITY");
  binding.live = false; f.generationOwnerLive = false;
}

function validate(raw: unknown, f: FactoryState): Omit<Snapshot, "terminalRecordHash" | "terminalRecordLength" | "epoch"> {
  const root = exact(raw, ["journalLineageId", "generation", "outcome", "releaseSetId", "publicationId", "acquisitionId",
    "declaredReleaseCount", "declaredTargetCount", "membershipDigest", "releases", "targets"], "INVALID_AUTHORITY");
  if (root.outcome !== "committed") {
    if (root.outcome === "rolled-back") fail("ROLLED_BACK");
    if (root.outcome === "ambiguous") fail("AMBIGUOUS_JOURNAL");
    fail("NON_TERMINAL");
  }
  if (!validId(root.journalLineageId) || !validId(root.releaseSetId) || !validId(root.publicationId) || !validId(root.acquisitionId) ||
      root.generation !== f.generation || typeof root.membershipDigest !== "string" ||
      !HASH.test(root.membershipDigest)) fail("INVALID_AUTHORITY");
  const releaseInput = dense(root.releases, 256); const targetInput = dense(root.targets, 4096);
  if (root.declaredReleaseCount !== releaseInput.length || root.declaredTargetCount !== targetInput.length) fail("INVALID_AUTHORITY");
  const releases: ReleaseRow[] = []; const ids = new Set<string>(); const contracts = new Set<string>();
  for (const value of releaseInput) {
    const row = exact(value, ["contractId", "version", "releaseId"], "INVALID_RELEASE");
    if (typeof row.contractId !== "string" || !CONTRACT.test(row.contractId) || typeof row.version !== "string" ||
        !VERSION.test(row.version) || !validId(row.releaseId) ||
        !row.version.split(".").every((part: string) => Number(part) <= 4_294_967_295)) fail("INVALID_RELEASE");
    const item = frozen({ contractId: row.contractId, version: row.version, releaseId: row.releaseId });
    const contractVersion = `${item.contractId}\0${item.version}`;
    if (ids.has(item.releaseId) || contracts.has(contractVersion)) fail("DUPLICATE_RELEASE");
    if (releases.length && compare([releases.at(-1)!.contractId, releases.at(-1)!.version, releases.at(-1)!.releaseId],
      [item.contractId, item.version, item.releaseId]) >= 0) fail("NON_CANONICAL_ORDER");
    releases.push(item); ids.add(item.releaseId); contracts.add(contractVersion);
  }
  const targets: TargetRow[] = []; const paths = new Set<string>(); const populated = new Set<string>(); let aggregateByteLength = 0;
  for (const value of targetInput) {
    const row = exact(value, ["releaseId", "kind", "target", "sha256", "byteLength"], "INVALID_TARGET");
    if (!validId(row.releaseId) || typeof row.kind !== "string" || bytes(row.kind) > 64 || !KIND.test(row.kind) ||
        !validTarget(row.target) || typeof row.sha256 !== "string" || !HASH.test(row.sha256) ||
        !Number.isSafeInteger(row.byteLength) || Number(row.byteLength) < 0 || Number(row.byteLength) > 67_108_864) fail("INVALID_TARGET");
    if (!ids.has(row.releaseId)) fail("ORPHAN_TARGET"); if (paths.has(row.target)) fail("DUPLICATE_TARGET");
    const item = frozen({ releaseId: row.releaseId, kind: row.kind, target: row.target,
      sha256: row.sha256, byteLength: Number(row.byteLength) });
    if (targets.length && compare([targets.at(-1)!.releaseId, targets.at(-1)!.target, targets.at(-1)!.kind],
      [item.releaseId, item.target, item.kind]) >= 0) fail("NON_CANONICAL_ORDER");
    aggregateByteLength += item.byteLength;
    if (!Number.isSafeInteger(aggregateByteLength) || aggregateByteLength > 274_877_906_944) fail("ARITHMETIC_OVERFLOW");
    targets.push(item); paths.add(item.target); populated.add(item.releaseId);
  }
  if (releases.some((row) => !populated.has(row.releaseId))) fail("EMPTY_RELEASE");
  const stable = { journalLineageId: root.journalLineageId, generation: Number(root.generation), outcome: "committed" as const,
    releaseSetId: root.releaseSetId, publicationId: root.publicationId, acquisitionId: root.acquisitionId,
    declaredReleaseCount: releases.length, declaredTargetCount: targets.length, membershipDigest: root.membershipDigest,
    releases: Object.freeze(releases), targets: Object.freeze(targets), aggregateByteLength };
  if (computeExperimentalMembershipDigest(stable) !== stable.membershipDigest) fail("MEMBERSHIP_DIGEST_MISMATCH"); return stable;
}

export function issueExperimentalCommittedTerminal(issuer: ExperimentalJournalIssuer, raw: unknown): PublicationJournalAuthority {
  const factory = issuers.get(issuer as object); if (!factory) fail("INVALID_AUTHORITY"); const f = state(factory);
  if (!f.issuerLive) fail("REPLAYED_AUTHORITY");
  // Capacity admission precedes validation/copying and every mutation, reserving operation cleanup separately.
  if (f.identities.size >= f.identityLimit || f.operations.size + f.reservedOperations + 3 > f.operationLimit) {
    fail("EVIDENCE_CAPACITY_EXHAUSTED");
  }
  const stable = validate(raw, f); if (f.identities.has(stable.acquisitionId)) fail("REPLAYED_AUTHORITY");
  const projection = terminalProjection(stable, f.epoch, stable.aggregateByteLength);
  const snapshot = frozen({ ...stable, epoch: f.epoch, terminalRecordHash: sha(projection), terminalRecordLength: projection.length });
  const identity: IdentityCell = { state: "reserved", reservedOperations: 3 };
  const authority = frozen({ kind: "publication-journal-authority" as const });
  f.identities.set(stable.acquisitionId, identity);
  try { authorities.set(authority, { factory, snapshot, identity, live: true }); trip(f, "issue-after-register"); }
  catch (error) { f.identities.delete(stable.acquisitionId); throw error; }
  f.reservedOperations += 3; f.acquisitions++; return authority;
}

function operationAdmission(f: FactoryState, operationId: string): void {
  if (!validId(operationId)) fail("INVALID_AUTHORITY");
  if (f.operations.has(operationId)) fail("REPLAYED_AUTHORITY");
  if (f.operations.size >= f.operationLimit) fail("EVIDENCE_CAPACITY_EXHAUSTED");
}
function prepareOperation(f: FactoryState, identity: IdentityCell, snapshot: Snapshot, operationId: string, outcome: Outcome,
  successCounts: readonly [number, number, number, number], recoveryCounts: readonly [number, number, number, number],
  stage: string, recoveryOutcome: ReconciliationRecord["recoveryOutcome"], settle: () => void): OperationCell {
  operationAdmission(f, operationId); if (identity.reservedOperations < 1) fail("LIMIT_EXCEEDED");
  const before = ledgerFrom(f);
  const terminal = outcome !== "resolved" && outcome !== "consumed";
  const successReserved = f.reservedOperations - (terminal ? identity.reservedOperations : 1);
  const success = ledgerFrom(f, successCounts, [successReserved, f.identities.size, f.operations.size + 1]);
  const recoveryBefore = ledgerFrom(f, [f.acquisitions, f.owners, f.readers, f.reconciliations + 1],
    [f.reservedOperations - 1, f.identities.size, f.operations.size + 1]);
  const recoveryAfter = ledgerFrom(f, recoveryCounts,
    [f.reservedOperations - identity.reservedOperations, f.identities.size, f.operations.size + 1]);
  const receipt = frozen({ operationId, acquisitionId: snapshot.acquisitionId, generation: f.generation, outcome,
    journalLineageId: snapshot.journalLineageId, terminalRecordHash: snapshot.terminalRecordHash,
    releaseSetId: snapshot.releaseSetId, publicationId: snapshot.publicationId,
    membershipDigest: snapshot.membershipDigest, beforeLedger: before, afterLedger: success,
    beforeLedgerHash: before.ledgerHash, afterLedgerHash: success.ledgerHash });
  const record = frozen({ operationId, acquisitionId: snapshot.acquisitionId, generation: f.generation, stage, recoveryOutcome,
    reconciledBefore: recoveryBefore, reconciledAfter: recoveryAfter });
  const cell: OperationCell = { receipt, recovery: { mode: "inactive", record, settle, settlementPrepared: true } };
  f.operations.set(operationId, cell);
  try { trip(f, `${stage}-after-register`); }
  catch (error) { f.operations.delete(operationId); throw error; }
  return cell;
}
function consumeReservedOperation(f: FactoryState, identity: IdentityCell): void {
  identity.reservedOperations--; f.reservedOperations--;
}
function clearReservedOperations(f: FactoryState, identity: IdentityCell): void {
  f.reservedOperations -= identity.reservedOperations; identity.reservedOperations = 0;
}
function activateReconciliation(f: FactoryState, identity: IdentityCell, cell: OperationCell, stage: string): never {
  if (f.failpoint === `${stage}-before-activation`) {
    f.failpoint = undefined; f.operations.delete(cell.receipt.operationId); fail("INJECTED_FAILURE");
  }
  if (f.failpoint === `${stage}-ambiguous`) f.failpoint = undefined;
  // No collection work follows this scalar-only activation tail.
  consumeReservedOperation(f, identity); identity.state = "reconciliation-required";
  cell.recovery.mode = "active"; f.reconciliations++;
  throw new ReleaseSetFailure("RECONCILIATION_REQUIRED");
}

export function cancelExperimentalCommittedTerminal(factory: ExperimentalRawJournalFactory,
  authority: PublicationJournalAuthority, operationId: string): OperationReceipt {
  const f = state(factory); const authorityState = authorities.get(authority as object); if (!authorityState) fail("INVALID_AUTHORITY");
  if (authorityState.factory !== factory) fail("FOREIGN_FACTORY");
  if (!authorityState.live || authorityState.identity.state !== "reserved") fail("REPLAYED_AUTHORITY");
  const cell = prepareOperation(f, authorityState.identity, authorityState.snapshot, operationId, "cancelled",
    [f.acquisitions - 1, f.owners, f.readers, f.reconciliations], [f.acquisitions - 1, f.owners, f.readers, f.reconciliations],
    "cancel", "cancelled-to-prior", () => { authorityState.live = false; authorityState.identity.state = "cancelled";
      clearReservedOperations(f, authorityState.identity); f.acquisitions--; });
  if (f.failpoint === "cancel-ambiguous" || f.failpoint === "cancel-before-activation") {
    return activateReconciliation(f, authorityState.identity, cell, "cancel");
  }
  consumeReservedOperation(f, authorityState.identity); clearReservedOperations(f, authorityState.identity);
  authorityState.live = false; authorityState.identity.state = "cancelled"; f.acquisitions--; return cell.receipt;
}
export function resolveCompletePublicationReleaseSetOwner(factory: ExperimentalRawJournalFactory,
  authority: PublicationJournalAuthority, generationOwner: PublicationGenerationOwner, expectedGeneration: number,
  operationId: string): CompletePublicationReleaseSetOwner {
  const f = state(factory); const authorityState = authorities.get(authority as object); if (!authorityState) fail("INVALID_AUTHORITY");
  if (authorityState.factory !== factory) fail("FOREIGN_FACTORY");
  const generationBinding = generationOwners.get(generationOwner as object);
  if (!generationBinding || generationBinding.factory !== factory) fail("INVALID_AUTHORITY");
  if (generationBinding.generation !== f.generation || generationBinding.epoch !== f.epoch) fail("STALE_GENERATION");
  if (!generationBinding.live || !f.generationOwnerLive) fail("INVALID_AUTHORITY");
  if (!authorityState.live || authorityState.identity.state !== "reserved") fail("REPLAYED_AUTHORITY");
  if (expectedGeneration !== f.generation || authorityState.snapshot.generation !== f.generation ||
      authorityState.snapshot.epoch !== f.epoch) fail("STALE_GENERATION");
  operationAdmission(f, operationId);
  const owner = frozen({ kind: "complete-publication-release-set-owner" as const });
  const ownerState: OwnerState = { factory, snapshot: authorityState.snapshot, identity: authorityState.identity, live: false };
  owners.set(owner, ownerState); try { trip(f, "resolve-after-owner-register"); }
  catch (error) { owners.delete(owner); throw error; }
  const cell = prepareOperation(f, authorityState.identity, authorityState.snapshot, operationId, "resolved",
    [f.acquisitions - 1, f.owners + 1, f.readers, f.reconciliations], [f.acquisitions - 1, f.owners, f.readers, f.reconciliations],
    "resolve", "cancelled-to-prior", () => { authorityState.live = false; authorityState.identity.state = "cancelled";
      clearReservedOperations(f, authorityState.identity); f.acquisitions--; });
  if (f.failpoint === "resolve-ambiguous" || f.failpoint === "resolve-before-activation") {
    return activateReconciliation(f, authorityState.identity, cell, "resolve");
  }
  consumeReservedOperation(f, authorityState.identity); ownerState.live = true; authorityState.live = false;
  authorityState.identity.state = "owner-active";
  f.acquisitions--; f.owners++; return owner;
}
export function abandonCompletePublicationReleaseSetOwner(owner: CompletePublicationReleaseSetOwner,
  operationId: string): OperationReceipt {
  const ownerState = owners.get(owner as object); if (!ownerState || !ownerState.live) fail("ALREADY_CONSUMED");
  const f = state(ownerState.factory);
  const cell = prepareOperation(f, ownerState.identity, ownerState.snapshot, operationId, "abandoned",
    [f.acquisitions, f.owners - 1, f.readers, f.reconciliations], [f.acquisitions, f.owners - 1, f.readers, f.reconciliations],
    "abandon", "abandoned-to-prior", () => { ownerState.live = false; ownerState.identity.state = "settled";
      clearReservedOperations(f, ownerState.identity); f.owners--; });
  if (f.failpoint === "abandon-ambiguous" || f.failpoint === "abandon-before-activation") {
    return activateReconciliation(f, ownerState.identity, cell, "abandon");
  }
  consumeReservedOperation(f, ownerState.identity); clearReservedOperations(f, ownerState.identity);
  ownerState.live = false; ownerState.identity.state = "settled"; f.owners--; return cell.receipt;
}
export function consumeCompletePublicationReleaseSet(owner: CompletePublicationReleaseSetOwner,
  operationId: string): CompletePublicationReleaseSetReader {
  const ownerState = owners.get(owner as object); if (!ownerState || !ownerState.live) fail("ALREADY_CONSUMED");
  const f = state(ownerState.factory); operationAdmission(f, operationId);
  const nominalReader = frozen({ kind: "complete-publication-release-set-reader" as const });
  const readerState: ReaderState = { factory: ownerState.factory, snapshot: ownerState.snapshot,
    identity: ownerState.identity, live: false };
  readers.set(nominalReader, readerState); try { trip(f, "consume-after-reader-register"); }
  catch (error) { readers.delete(nominalReader); throw error; }
  const cell = prepareOperation(f, ownerState.identity, ownerState.snapshot, operationId, "consumed",
    [f.acquisitions, f.owners - 1, f.readers + 1, f.reconciliations], [f.acquisitions, f.owners - 1, f.readers, f.reconciliations],
    "consume", "abandoned-to-prior", () => { ownerState.live = false; ownerState.identity.state = "settled";
      clearReservedOperations(f, ownerState.identity); f.owners--; });
  if (f.failpoint === "consume-ambiguous" || f.failpoint === "consume-before-activation") {
    return activateReconciliation(f, ownerState.identity, cell, "consume");
  }
  consumeReservedOperation(f, ownerState.identity); readerState.live = true; ownerState.live = false;
  ownerState.identity.state = "reader-active";
  f.owners--; f.readers++; return nominalReader;
}
function liveReader(value: CompletePublicationReleaseSetReader): ReaderState {
  const readerState = readers.get(value as object); if (!readerState) fail("INVALID_AUTHORITY");
  if (!readerState.live) fail("READER_RELEASED"); return readerState;
}
export function readCompletePublicationReleaseSetIdentity(value: CompletePublicationReleaseSetReader) {
  const snapshot = liveReader(value).snapshot;
  return frozen({ journalLineageId: snapshot.journalLineageId, terminalEncoderId: "AXIOM:RELSET01:COMMITTED-TERMINAL:1",
    terminalRecordHash: snapshot.terminalRecordHash, terminalRecordLength: snapshot.terminalRecordLength,
    adapterEpoch: snapshot.epoch, generation: snapshot.generation, releaseSetId: snapshot.releaseSetId,
    publicationId: snapshot.publicationId, releaseCount: snapshot.releases.length, targetCount: snapshot.targets.length,
    aggregateByteLength: snapshot.aggregateByteLength, membershipDigest: snapshot.membershipDigest });
}
export function readCompletePublicationRelease(value: CompletePublicationReleaseSetReader, index: number): ReleaseRow {
  const rows = liveReader(value).snapshot.releases;
  if (!Number.isSafeInteger(index) || index < 0 || index >= rows.length) fail("INVALID_RELEASE");
  return frozen({ ...rows[index]! });
}
export function readCompletePublicationTarget(value: CompletePublicationReleaseSetReader, index: number): TargetRow {
  const rows = liveReader(value).snapshot.targets;
  if (!Number.isSafeInteger(index) || index < 0 || index >= rows.length) fail("INVALID_TARGET");
  return frozen({ ...rows[index]! });
}
export function releaseCompletePublicationReleaseSetReader(value: CompletePublicationReleaseSetReader,
  operationId: string): OperationReceipt {
  const readerState = liveReader(value); const f = state(readerState.factory);
  const cell = prepareOperation(f, readerState.identity, readerState.snapshot, operationId, "released",
    [f.acquisitions, f.owners, f.readers - 1, f.reconciliations], [f.acquisitions, f.owners, f.readers - 1, f.reconciliations],
    "release", "released-to-prior", () => { readerState.live = false; readerState.identity.state = "settled";
      clearReservedOperations(f, readerState.identity); f.readers--; });
  if (f.failpoint === "release-ambiguous" || f.failpoint === "release-before-activation") {
    return activateReconciliation(f, readerState.identity, cell, "release");
  }
  consumeReservedOperation(f, readerState.identity); clearReservedOperations(f, readerState.identity);
  readerState.live = false; readerState.identity.state = "settled"; f.readers--; return cell.receipt;
}
export function inspectExperimentalOperation(factory: ExperimentalRawJournalFactory,
  operationId: string): OperationReceipt | undefined { return state(factory).operations.get(operationId)?.receipt; }
export function inspectExperimentalReconciliation(factory: ExperimentalRawJournalFactory,
  operationId: string): ReconciliationRecord | undefined {
  const recovery = state(factory).operations.get(operationId)?.recovery;
  return recovery?.mode === "active" ? recovery.record : undefined;
}
export function settleExperimentalReconciliation(factory: ExperimentalRawJournalFactory,
  operationId: string): ReconciliationRecord {
  const f = state(factory); const recovery = f.operations.get(operationId)?.recovery;
  if (!recovery || recovery.mode !== "active" || !recovery.settlementPrepared) fail("INVALID_AUTHORITY");
  trip(f, "settle-before-transition");
  // Receipt and registry cell already exist. This terminal tail is scalar-only and no-throw.
  recovery.settle(); f.reconciliations--; recovery.mode = "settled"; return recovery.record;
}
export function armExperimentalFailpoint(factory: ExperimentalRawJournalFactory, point: string): void {
  const f = state(factory); if (f.failpoint) fail("REPLAYED_AUTHORITY"); f.failpoint = point;
}
export function advanceExperimentalPublicationGeneration(factory: ExperimentalRawJournalFactory,
  owner: PublicationGenerationOwner, expected: number): number {
  const f = state(factory); const binding = generationOwners.get(owner as object);
  if (!binding || binding.factory !== factory || !binding.live || !f.generationOwnerLive) fail("INVALID_AUTHORITY");
  if (binding.generation !== f.generation || binding.epoch !== f.epoch) fail("STALE_GENERATION");
  if (expected !== f.generation) fail("STALE_GENERATION");
  if (f.acquisitions || f.owners || f.readers || f.reconciliations || f.reservedOperations) {
    fail("RECONCILIATION_REQUIRED");
  }
  if (f.generation === Number.MAX_SAFE_INTEGER) fail("ARITHMETIC_OVERFLOW");
  binding.live = false; f.generationOwnerLive = false; f.generation++; f.epoch++; return f.generation;
}
export function inspectExperimentalReleaseSetLedger(factory: ExperimentalRawJournalFactory): Ledger {
  return ledgerFrom(state(factory));
}
export function inspectExperimentalEvidenceCapacity(factory: ExperimentalRawJournalFactory) {
  const f = state(factory); return frozen({ identities: f.identities.size, identityLimit: f.identityLimit,
    operations: f.operations.size, reservedOperations: f.reservedOperations, operationLimit: f.operationLimit });
}
export function inspectExperimentalCapacityRefusal(factory: ExperimentalRawJournalFactory): CapacityRefusalReceipt {
  const f = state(factory);
  return frozen({ format: "AXRELSETCAPACITYREFUSAL1" as const, generation: f.generation, epoch: f.epoch,
    identities: f.identities.size, identityLimit: f.identityLimit, operations: f.operations.size,
    reservedOperations: f.reservedOperations, operationLimit: f.operationLimit, retryable: false as const,
    requiredAction: "governed-archive-or-replacement-factory" as const });
}
