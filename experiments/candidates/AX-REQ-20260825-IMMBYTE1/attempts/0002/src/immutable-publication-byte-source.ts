import { createHash } from "node:crypto";

export const IMMBYTE_LIMITS = Object.freeze({ targets: 4096, targetBytes: 67_108_864, aggregateBytes: 1_073_741_824 });
export type Failpoint = "source-token" | "source-register" | "lease-token" | "lease-register"
  | "closing-receipt" | "terminal-receipt" | "copy-token";

export class ImmbyteError extends Error {
  public readonly code: string;
  public readonly targetId: string | undefined;
  public constructor(code: string, targetId?: string) {
    super(targetId ? `${code}: ${targetId}` : code); this.name = "ImmbyteError";
    this.code = code; this.targetId = targetId;
  }
}

export interface CanonicalTarget {
  readonly ordinal: number; readonly releaseId: string; readonly targetId: string;
  readonly path: string; readonly offset: number; readonly byteLength: number;
  readonly sha256: string; readonly aliasGroup?: string;
}
export interface ReleaseSetFixture {
  readonly releaseSetId: string; readonly generation: number;
  readonly packageId: string; readonly packageByteLength: number; readonly packageSha256: string;
  readonly targets: readonly CanonicalTarget[];
}
export interface PackageFixture {
  readonly packageId: string; readonly generation: number; readonly bytes: Uint8Array;
}
export interface CompleteReleaseSetOwner { readonly kind: "experimental-complete-release-set"; readonly id: string; readonly generation: number }
export interface ImmutablePackageOwner { readonly kind: "experimental-immutable-package"; readonly id: string; readonly generation: number }
export interface SourceOwner { readonly sourceId: string; readonly generation: number; readonly targetCount: number; readonly closed: boolean }
export interface LeaseOwner { readonly sourceId: string; readonly targetId: string; readonly released: boolean }
export interface SettlementReceipt {
  readonly sourceId: string; readonly generation: number; readonly status: "closing" | "settled";
  readonly outstandingLeases: number; readonly releasedBytes: number;
}
export interface Ledger {
  readonly releaseAuthorities: number; readonly packageAuthorities: number;
  readonly packageReservations: number; readonly sources: number; readonly leases: number;
  readonly authorityBytes: number; readonly retainedBytes: number; readonly copyBytes: number;
  readonly quarantines: number;
}

interface ReleaseState { consumed: boolean; fixture: Readonly<ReleaseSetFixture> }
interface PackageState { consumed: boolean; bytes: Uint8Array; id: string; generation: number; digest: string }
interface TargetState { row: Readonly<CanonicalTarget>; bytes: Uint8Array; leased: boolean }
interface SourceState {
  closing: boolean; settled?: SettlementReceipt; closingReceipt?: SettlementReceipt;
  targets: Map<string, TargetState>; reservation: boolean;
}
interface LeaseState { released: boolean; sourceOwner: SourceOwner; target: TargetState }

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/u;
const DIGEST = /^[0-9a-f]{64}$/u;
const SEGMENT = /^(?!\.\.?$)(?![A-Za-z0-9 ]+[. ]$)(?!(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$))[A-Za-z0-9][A-Za-z0-9._ -]*$/iu;
const hash = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const fail = (code: string, targetId?: string): never => { throw new ImmbyteError(code, targetId); };
const safe = (value: number): boolean => Number.isSafeInteger(value) && value >= 0;
const pathOk = (value: string): boolean => value.length > 0 && value.length <= 1024 && !value.includes("\\")
  && new TextEncoder().encode(value).length <= 4096 && value.split("/").every((part) => SEGMENT.test(part));
const copy = (value: Uint8Array): Uint8Array => {
  if (Object.getPrototypeOf(value) !== Uint8Array.prototype || value.buffer instanceof SharedArrayBuffer) fail("AX_IMMBYTE_INVALID_INPUT");
  return Uint8Array.from(value);
};

export function sha256(bytes: Uint8Array): string { return hash(bytes); }

export function createImmutablePublicationByteAttempt2Factory() {
  const releaseStates = new WeakMap<object, ReleaseState>();
  const packageStates = new WeakMap<object, PackageState>();
  const sourceStates = new WeakMap<object, SourceState>();
  const leaseStates = new WeakMap<object, LeaseState>();
  const ledger = {
    releaseAuthorities: 0, packageAuthorities: 0, packageReservations: 0,
    sources: 0, leases: 0, authorityBytes: 0, retainedBytes: 0,
    copyBytes: 0, quarantines: 0,
  };
  let generation = 1;

  const snapshotLedger = (): Ledger => Object.freeze({ ...ledger });
  const isZero = (): boolean => Object.values(ledger).every((value) => value === 0);
  const subtract = (key: keyof Ledger, amount: number): void => {
    if (!safe(amount) || ledger[key] < amount) fail("AX_IMMBYTE_RESOURCE_FAILURE"); ledger[key] -= amount;
  };
  const add = (key: keyof Ledger, amount: number): void => {
    if (!safe(amount) || !Number.isSafeInteger(ledger[key] + amount)) fail("AX_IMMBYTE_RESOURCE_FAILURE"); ledger[key] += amount;
  };

  function issueCompleteReleaseSet(fixture: ReleaseSetFixture): CompleteReleaseSetOwner {
    if (fixture.generation !== generation || !ID.test(fixture.releaseSetId) || !ID.test(fixture.packageId)
      || !DIGEST.test(fixture.packageSha256) || !safe(fixture.packageByteLength)
      || fixture.targets.length < 1 || fixture.targets.length > IMMBYTE_LIMITS.targets) fail("AX_IMMBYTE_INVALID_INPUT");
    const rows: Readonly<CanonicalTarget>[] = []; const ids = new Set<string>(); const paths = new Set<string>(); let total = 0;
    for (const candidate of fixture.targets) {
      const row = Object.freeze({ ...candidate });
      if (row.ordinal !== rows.length || !ID.test(row.releaseId) || !ID.test(row.targetId) || ids.has(row.targetId)
        || !pathOk(row.path) || paths.has(row.path) || !safe(row.offset) || !safe(row.byteLength)
        || row.byteLength > IMMBYTE_LIMITS.targetBytes || !DIGEST.test(row.sha256)
        || (row.aliasGroup !== undefined && !ID.test(row.aliasGroup))) fail("AX_IMMBYTE_INVALID_INPUT", row.targetId);
      const end = row.offset + row.byteLength; total += row.byteLength;
      if (!safe(end) || end > fixture.packageByteLength) fail("AX_IMMBYTE_SPAN_INVALID", row.targetId);
      if (!safe(total) || total > IMMBYTE_LIMITS.aggregateBytes) fail("AX_IMMBYTE_LIMIT_EXCEEDED", row.targetId);
      rows.push(row); ids.add(row.targetId); paths.add(row.path);
    }
    const bySpan = [...rows].sort((left, right) => left.offset - right.offset || left.byteLength - right.byteLength || left.ordinal - right.ordinal);
    for (let index = 1; index < bySpan.length; index += 1) {
      const previous = bySpan[index - 1]!; const current = bySpan[index]!; const previousEnd = previous.offset + previous.byteLength;
      if (current.offset < previousEnd || (current.offset === previous.offset && (current.byteLength === 0 || previous.byteLength === 0))) {
        const alias = previous.aliasGroup !== undefined && previous.aliasGroup === current.aliasGroup
          && previous.offset === current.offset && previous.byteLength === current.byteLength && previous.sha256 === current.sha256;
        if (!alias) fail("AX_IMMBYTE_SPAN_INVALID", current.targetId);
      }
    }
    const frozen = Object.freeze({ ...fixture, targets: Object.freeze(rows) });
    const owner = Object.freeze({ kind: "experimental-complete-release-set" as const, id: fixture.releaseSetId, generation });
    releaseStates.set(owner, { consumed: false, fixture: frozen }); add("releaseAuthorities", 1); return owner;
  }

  function issueImmutablePackage(fixture: PackageFixture): ImmutablePackageOwner {
    if (fixture.generation !== generation || !ID.test(fixture.packageId)) fail("AX_IMMBYTE_INVALID_INPUT");
    const bytes = copy(fixture.bytes); const digest = hash(bytes);
    const owner = Object.freeze({ kind: "experimental-immutable-package" as const, id: fixture.packageId, generation });
    packageStates.set(owner, { consumed: false, bytes, id: fixture.packageId, generation, digest });
    add("packageAuthorities", 1); add("authorityBytes", bytes.byteLength); return owner;
  }

  function settleRelease(owner: CompleteReleaseSetOwner): void {
    const state = releaseStates.get(owner as object)!; if (!state) fail("AX_IMMBYTE_INVALID_INPUT");
    if (state.consumed) fail("AX_IMMBYTE_REPLAYED_AUTHORITY"); state.consumed = true; subtract("releaseAuthorities", 1);
  }
  function settlePackage(owner: ImmutablePackageOwner): void {
    const state = packageStates.get(owner as object)!; if (!state) fail("AX_IMMBYTE_INVALID_INPUT");
    if (state.consumed) fail("AX_IMMBYTE_REPLAYED_AUTHORITY"); state.consumed = true;
    state.bytes.fill(0); subtract("authorityBytes", state.bytes.byteLength); subtract("packageAuthorities", 1);
  }

  function acquire(
    packageOwner: ImmutablePackageOwner,
    releaseOwner: CompleteReleaseSetOwner,
    failpoint?: Failpoint,
  ): SourceOwner {
    const release = releaseStates.get(releaseOwner as object)!; const pkg = packageStates.get(packageOwner as object)!;
    if (!release || !pkg) fail("AX_IMMBYTE_INVALID_INPUT");
    if (release.consumed || pkg.consumed) fail("AX_IMMBYTE_REPLAYED_AUTHORITY");
    const expected = release.fixture;
    if (expected.generation !== generation || pkg.generation !== generation) fail("AX_IMMBYTE_STALE_GENERATION");
    if (expected.packageId !== pkg.id || expected.packageByteLength !== pkg.bytes.byteLength
      || expected.packageSha256 !== pkg.digest) fail("AX_IMMBYTE_REPLACED");
    const targets = new Map<string, TargetState>(); let retained = 0;
    try {
      for (const row of expected.targets) {
        const bytes = pkg.bytes.slice(row.offset, row.offset + row.byteLength);
        if (hash(bytes) !== row.sha256) fail("AX_IMMBYTE_DIGEST_MISMATCH", row.targetId);
        targets.set(row.targetId, { row, bytes, leased: false }); retained += bytes.byteLength;
      }
      const identity = JSON.stringify(["AX_IMMBYTE1/v2", expected.releaseSetId, generation, expected.packageId,
        expected.targets.map((row) => [row.ordinal, row.releaseId, row.targetId, row.byteLength, row.sha256])]);
      if (failpoint === "source-token") fail("AX_IMMBYTE_RESOURCE_FAILURE");
      let owner!: SourceOwner;
      owner = Object.freeze({ sourceId: createHash("sha256").update(identity).digest("hex"), generation,
        targetCount: targets.size, get closed() { return sourceStates.get(owner as object)?.closing ?? true; } });
      const state: SourceState = { closing: false, targets, reservation: true };
      if (failpoint === "source-register") fail("AX_IMMBYTE_RESOURCE_FAILURE");
      sourceStates.set(owner, state);
      add("sources", 1); add("retainedBytes", retained); add("packageReservations", 1);
      release.consumed = true; pkg.consumed = true; subtract("releaseAuthorities", 1);
      pkg.bytes.fill(0); subtract("authorityBytes", pkg.bytes.byteLength); subtract("packageAuthorities", 1);
      return owner;
    } catch (error) { for (const target of targets.values()) target.bytes.fill(0); throw error; }
  }

  function acquireLease(owner: SourceOwner, targetId: string, failpoint?: Failpoint): LeaseOwner {
    const source = sourceStates.get(owner as object)!; if (!source) fail("AX_IMMBYTE_INVALID_INPUT");
    if (source.closing) fail("AX_IMMBYTE_CLOSED"); const target = source.targets.get(targetId)!;
    if (!target) fail("AX_IMMBYTE_INVALID_INPUT", targetId); if (target.leased) fail("AX_IMMBYTE_REPLAYED_AUTHORITY", targetId);
    if (failpoint === "lease-token") fail("AX_IMMBYTE_RESOURCE_FAILURE", targetId);
    let lease!: LeaseOwner;
    lease = Object.freeze({ sourceId: owner.sourceId, targetId, get released() { return leaseStates.get(lease as object)?.released ?? true; } });
    const state: LeaseState = { released: false, sourceOwner: owner, target };
    if (failpoint === "lease-register") fail("AX_IMMBYTE_RESOURCE_FAILURE", targetId);
    leaseStates.set(lease, state); target.leased = true; add("leases", 1); return lease;
  }

  function copyLease(owner: LeaseOwner, offset = 0, length?: number, failpoint?: Failpoint): Readonly<{ targetId: string; offset: number; bytes: Uint8Array }> {
    const lease = leaseStates.get(owner as object)!; if (!lease) fail("AX_IMMBYTE_INVALID_INPUT"); if (lease.released) fail("AX_IMMBYTE_CLOSED");
    const requested = length ?? lease.target.bytes.byteLength - offset;
    if (!safe(offset) || !safe(requested) || !safe(offset + requested)
      || offset + requested > lease.target.bytes.byteLength) {
      fail("AX_IMMBYTE_INVALID_INPUT", lease.target.row.targetId);
    }
    add("copyBytes", requested);
    try {
      if (failpoint === "copy-token") fail("AX_IMMBYTE_RESOURCE_FAILURE", lease.target.row.targetId);
      const bytes = lease.target.bytes.slice(offset, offset + requested);
      return Object.freeze({ targetId: lease.target.row.targetId, offset, bytes });
    } finally { subtract("copyBytes", requested); }
  }

  function makeTerminal(owner: SourceOwner, source: SourceState, failpoint?: Failpoint): SettlementReceipt {
    const releasedBytes = [...source.targets.values()].reduce((sum, target) => sum + target.bytes.byteLength, 0);
    if (failpoint === "terminal-receipt") fail("AX_IMMBYTE_RESOURCE_FAILURE");
    const receipt = Object.freeze({ sourceId: owner.sourceId, generation: owner.generation, status: "settled" as const, outstandingLeases: 0, releasedBytes });
    source.settled = receipt;
    for (const target of source.targets.values()) target.bytes.fill(0);
    subtract("retainedBytes", releasedBytes); subtract("sources", 1);
    if (source.reservation) { source.reservation = false; subtract("packageReservations", 1); }
    return receipt;
  }

  function releaseSource(owner: SourceOwner, failpoint?: Failpoint): SettlementReceipt {
    const source = sourceStates.get(owner as object)!; if (!source) fail("AX_IMMBYTE_INVALID_INPUT"); if (source.settled) return source.settled;
    const outstanding = [...source.targets.values()].filter((target) => target.leased).length;
    if (outstanding > 0) {
      if (source.closingReceipt) return source.closingReceipt;
      if (failpoint === "closing-receipt") fail("AX_IMMBYTE_RESOURCE_FAILURE");
      const receipt = Object.freeze({
        sourceId: owner.sourceId, generation: owner.generation,
        status: "closing" as const, outstandingLeases: outstanding, releasedBytes: 0,
      });
      source.closingReceipt = receipt; source.closing = true; return receipt;
    }
    const receipt = makeTerminal(owner, source, failpoint); source.closing = true; return receipt;
  }

  function releaseLease(owner: LeaseOwner, terminalFailpoint?: Failpoint): void {
    const lease = leaseStates.get(owner as object)!; if (!lease) fail("AX_IMMBYTE_INVALID_INPUT"); if (lease.released) return;
    const source = sourceStates.get(lease.sourceOwner as object)!;
    if (source.closing && ![...source.targets.values()].some((target) => target !== lease.target && target.leased)) {
      makeTerminal(lease.sourceOwner, source, terminalFailpoint);
    }
    lease.released = true; lease.target.leased = false; subtract("leases", 1);
  }

  function advanceGeneration(): number {
    if (!isZero()) fail("AX_IMMBYTE_RESOURCE_FAILURE"); generation += 1; return generation;
  }
  const currentGeneration = (): number => generation;

  return Object.freeze({ issueCompleteReleaseSet, issueImmutablePackage, settleRelease, settlePackage, acquire,
    acquireLease, copyLease, releaseLease, releaseSource, snapshotLedger, advanceGeneration, currentGeneration });
}
