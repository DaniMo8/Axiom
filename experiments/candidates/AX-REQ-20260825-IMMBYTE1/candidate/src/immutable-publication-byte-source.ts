import { createHash } from "node:crypto";

export const IMMBYTE_LIMITS = Object.freeze({
  releases: 256,
  targets: 4096,
  targetBytes: 67_108_864,
  aggregateBytes: 1_073_741_824,
  pathCodeUnits: 1024,
});

export type AdapterKind = "editor-defensive-copy" | "standalone-package";

export interface ReleaseTargetInput {
  readonly targetId: string;
  readonly path: string;
  readonly offset: number;
  readonly byteLength: number;
  readonly sha256: string;
  readonly aliasGroup?: string;
}

export interface ReleaseSetInput {
  readonly releaseSetId: string;
  readonly generation: number;
  readonly releaseCount: number;
  readonly targets: readonly ReleaseTargetInput[];
}

export interface StandalonePackageInput {
  readonly packageId: string;
  readonly generation: number;
  readonly bytes: Uint8Array;
  readonly sha256: string;
}

export interface EditorRootInput {
  readonly rootId: string;
  readonly generation: number;
  readonly files: ReadonlyMap<string, Uint8Array>;
}

export interface FactoryLedger {
  readonly releaseSets: number;
  readonly authorities: number;
  readonly sources: number;
  readonly leases: number;
  readonly retainedBytes: number;
}

export class ImmbyteError extends Error {
  public readonly code: string;
  public readonly targetId: string | undefined;

  public constructor(code: string, targetId?: string) {
    super(targetId === undefined ? code : `${code}: ${targetId}`);
    this.name = "ImmbyteError";
    this.code = code;
    this.targetId = targetId;
  }
}

const DIGEST = /^[0-9a-f]{64}$/u;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/u;
const PATH_SEGMENT = /^(?!\.\.?$)[A-Za-z0-9][A-Za-z0-9._ -]*$/u;

function hash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function hashMatches(actual: string, expected: string): boolean {
  if (!DIGEST.test(expected)) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

function fail(code: string, targetId?: string): never {
  throw new ImmbyteError(code, targetId);
}

function exactInteger(value: number, maximum: number, code = "AX_IMMBYTE_LIMIT_EXCEEDED"): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > maximum) fail(code);
}

function portablePath(value: string): boolean {
  if (value.length === 0 || value.length > IMMBYTE_LIMITS.pathCodeUnits || value.includes("\\")) return false;
  return value.split("/").every((part) => PATH_SEGMENT.test(part));
}

function immutableCopy(value: Uint8Array): Uint8Array {
  if (Object.getPrototypeOf(value) !== Uint8Array.prototype || value.buffer instanceof SharedArrayBuffer) {
    fail("AX_IMMBYTE_INVALID_INPUT");
  }
  return Uint8Array.from(value);
}

interface ReleaseState { used: boolean; input: Readonly<ReleaseSetInput> }
interface AuthorityState {
  used: boolean;
  kind: AdapterKind;
  id: string;
  generation: number;
  bytes?: Uint8Array;
  files?: ReadonlyMap<string, Uint8Array>;
  digest?: string;
}
interface TargetState { readonly row: Readonly<ReleaseTargetInput>; readonly bytes: Uint8Array; liveLease: boolean }
interface SourceState {
  closing: boolean;
  settled?: SettlementReceipt;
  readonly targets: Map<string, TargetState>;
  readonly adapterKind: AdapterKind;
}
interface LeaseState { released: boolean; readonly source: ImmutablePublicationByteSourceOwner; readonly target: TargetState }

export interface CompleteReleaseSetOwner { readonly releaseSetId: string; readonly generation: number; readonly targetCount: number }
export interface PublicationAuthority { readonly kind: AdapterKind; readonly id: string; readonly generation: number }
export interface ImmutablePublicationByteSourceOwner {
  readonly sourceId: string;
  readonly releaseSetId: string;
  readonly generation: number;
  readonly targetCount: number;
  readonly byteLength: number;
  readonly adapterKind: AdapterKind;
  readonly closed: boolean;
}
export interface PublicationByteLeaseOwner {
  readonly sourceId: string;
  readonly targetId: string;
  readonly byteLength: number;
  readonly sha256: string;
  readonly released: boolean;
}
export interface SettlementReceipt {
  readonly sourceId: string;
  readonly releaseSetId: string;
  readonly generation: number;
  readonly targetCount: number;
  readonly releasedHandles: number;
  readonly releasedPackageReservations: number;
  readonly releasedRetainedBytes: number;
  readonly outstandingLeases: number;
  readonly status: "settled" | "closing-leases-outstanding";
}
export interface CancellationReceipt {
  readonly kind: "release-set" | "byte-authority";
  readonly status: "cancelled";
}

export interface ExperimentFailpoints { readonly afterTarget?: number; readonly beforePublish?: boolean; readonly signal?: AbortSignal }

export function createImmutablePublicationByteExperimentFactory() {
  const releases = new WeakMap<object, ReleaseState>();
  const authorities = new WeakMap<object, AuthorityState>();
  const sources = new WeakMap<object, SourceState>();
  const leases = new WeakMap<object, LeaseState>();
  const ledger = { releaseSets: 0, authorities: 0, sources: 0, leases: 0, retainedBytes: 0 };

  function snapshotLedger(): FactoryLedger { return Object.freeze({ ...ledger }); }

  function cancelReleaseSet(owner: CompleteReleaseSetOwner): CancellationReceipt {
    const state = releases.get(owner as object);
    if (!state) fail("AX_IMMBYTE_INVALID_INPUT");
    if (state.used) fail("AX_IMMBYTE_REPLAYED_AUTHORITY");
    state.used = true;
    ledger.releaseSets -= 1;
    return Object.freeze({ kind: "release-set", status: "cancelled" });
  }

  function cancelAuthority(owner: PublicationAuthority): CancellationReceipt {
    const state = authorities.get(owner as object);
    if (!state) fail("AX_IMMBYTE_INVALID_INPUT");
    if (state.used) fail("AX_IMMBYTE_REPLAYED_AUTHORITY");
    state.used = true;
    clearAuthorityBytes(state);
    ledger.authorities -= 1;
    return Object.freeze({ kind: "byte-authority", status: "cancelled" });
  }

  function createReleaseSetOwner(input: ReleaseSetInput): CompleteReleaseSetOwner {
    if (!ID.test(input.releaseSetId) || !Number.isSafeInteger(input.generation) || input.generation < 0) fail("AX_IMMBYTE_INVALID_INPUT");
    if (!Number.isInteger(input.releaseCount) || input.releaseCount < 1
      || input.releaseCount > IMMBYTE_LIMITS.releases || input.targets.length < 1
      || input.targets.length > IMMBYTE_LIMITS.targets) {
      fail("AX_IMMBYTE_LIMIT_EXCEEDED");
    }
    const ids = new Set<string>(); const paths = new Set<string>(); let total = 0;
    const targets = input.targets.map((target) => {
      if (!ID.test(target.targetId) || !portablePath(target.path)
        || !DIGEST.test(target.sha256) || ids.has(target.targetId)
        || paths.has(target.path)) fail("AX_IMMBYTE_INVALID_INPUT", target.targetId);
      exactInteger(target.offset, Number.MAX_SAFE_INTEGER, "AX_IMMBYTE_SPAN_INVALID");
      exactInteger(target.byteLength, IMMBYTE_LIMITS.targetBytes);
      const end = target.offset + target.byteLength; if (!Number.isSafeInteger(end)) fail("AX_IMMBYTE_SPAN_INVALID", target.targetId);
      total += target.byteLength;
      if (!Number.isSafeInteger(total) || total > IMMBYTE_LIMITS.aggregateBytes) {
        fail("AX_IMMBYTE_LIMIT_EXCEEDED", target.targetId);
      }
      ids.add(target.targetId); paths.add(target.path); return Object.freeze({ ...target });
    });
    for (let index = 1; index < targets.length; index += 1) {
      const previous = targets[index - 1]!; const current = targets[index]!;
      const previousEnd = previous.offset + previous.byteLength;
      const declaredAlias = current.aliasGroup
        && current.aliasGroup === previous.aliasGroup && current.offset === previous.offset
        && current.byteLength === previous.byteLength && current.sha256 === previous.sha256;
      if (current.offset < previousEnd && !declaredAlias) {
        fail("AX_IMMBYTE_SPAN_INVALID", current.targetId);
      }
    }
    const frozen = Object.freeze({ ...input, targets: Object.freeze(targets) });
    const owner = Object.freeze({ releaseSetId: input.releaseSetId, generation: input.generation, targetCount: targets.length });
    releases.set(owner, { used: false, input: frozen }); ledger.releaseSets += 1; return owner;
  }

  function createStandalonePackageAuthority(input: StandalonePackageInput): PublicationAuthority {
    if (!ID.test(input.packageId) || !Number.isSafeInteger(input.generation)
      || input.generation < 0 || !DIGEST.test(input.sha256)) fail("AX_IMMBYTE_INVALID_INPUT");
    const bytes = immutableCopy(input.bytes); if (!hashMatches(hash(bytes), input.sha256)) fail("AX_IMMBYTE_DIGEST_MISMATCH");
    const owner = Object.freeze({ kind: "standalone-package" as const, id: input.packageId, generation: input.generation });
    authorities.set(owner, {
      used: false, kind: owner.kind, id: owner.id,
      generation: owner.generation, bytes, digest: input.sha256,
    });
    ledger.authorities += 1;
    return owner;
  }

  // Experimental convenience adapter only: this is not a native beneath-root/no-link authority.
  function createEditorDefensiveCopyAuthority(input: EditorRootInput): PublicationAuthority {
    if (!ID.test(input.rootId) || !Number.isSafeInteger(input.generation) || input.generation < 0) fail("AX_IMMBYTE_INVALID_INPUT");
    const copied = new Map<string, Uint8Array>();
    for (const [path, bytes] of input.files) {
      if (!portablePath(path) || copied.has(path)) fail("AX_IMMBYTE_INVALID_INPUT");
      copied.set(path, immutableCopy(bytes));
    }
    const owner = Object.freeze({ kind: "editor-defensive-copy" as const, id: input.rootId, generation: input.generation });
    authorities.set(owner, {
      used: false, kind: owner.kind, id: owner.id,
      generation: owner.generation, files: copied,
    });
    ledger.authorities += 1;
    return owner;
  }

  function clearAuthorityBytes(authority: AuthorityState): void {
    authority.bytes?.fill(0);
    if (authority.files) {
      for (const bytes of authority.files.values()) bytes.fill(0);
    }
  }

  function settleConsumedInputs(release: ReleaseState, authority: AuthorityState): void {
    ledger.releaseSets -= 1;
    ledger.authorities -= 1;
    release.used = true;
    authority.used = true;
    clearAuthorityBytes(authority);
  }

  function acquire(
    authorityOwner: PublicationAuthority,
    releaseOwner: CompleteReleaseSetOwner,
    failpoints: ExperimentFailpoints = {},
  ): ImmutablePublicationByteSourceOwner {
    const release = releases.get(releaseOwner as object); const authority = authorities.get(authorityOwner as object);
    if (!release || !authority) fail("AX_IMMBYTE_INVALID_INPUT");
    if (release.used || authority.used) fail("AX_IMMBYTE_REPLAYED_AUTHORITY");
    if (release.input.generation !== authority.generation) fail("AX_IMMBYTE_STALE_GENERATION");
    if (failpoints.signal?.aborted) fail("AX_IMMBYTE_ABORTED");
    const retained: TargetState[] = [];
    try {
      for (const [index, row] of release.input.targets.entries()) {
        if (failpoints.signal?.aborted) fail("AX_IMMBYTE_ABORTED", row.targetId);
        let bytes: Uint8Array;
        if (authority.kind === "standalone-package") {
          const packageBytes = authority.bytes!; const end = row.offset + row.byteLength;
          if (end > packageBytes.byteLength) fail("AX_IMMBYTE_SPAN_INVALID", row.targetId);
          bytes = packageBytes.slice(row.offset, end);
        } else {
          const found = authority.files!.get(row.path);
          if (!found) fail("AX_IMMBYTE_LENGTH_MISMATCH", row.targetId);
          bytes = Uint8Array.from(found);
        }
        if (bytes.byteLength !== row.byteLength) fail("AX_IMMBYTE_LENGTH_MISMATCH", row.targetId);
        if (!hashMatches(hash(bytes), row.sha256)) fail("AX_IMMBYTE_DIGEST_MISMATCH", row.targetId);
        retained.push({ row, bytes, liveLease: false });
        if (failpoints.afterTarget === index + 1) fail("AX_IMMBYTE_RESOURCE_FAILURE", row.targetId);
      }
      if (authority.kind === "standalone-package" && !hashMatches(hash(authority.bytes!), authority.digest!)) fail("AX_IMMBYTE_REPLACED");
      if (failpoints.signal?.aborted) fail("AX_IMMBYTE_ABORTED");
      if (failpoints.beforePublish) fail("AX_IMMBYTE_RESOURCE_FAILURE");
      const byteLength = retained.reduce((sum, target) => sum + target.bytes.byteLength, 0);
      const identityRows = retained
        .map(({ row }) => `${row.targetId}:${row.byteLength}:${row.sha256}`).join("\n");
      const identity = `AX_IMMBYTE1\0${release.input.releaseSetId}\0${release.input.generation}`
        + `\0${authority.id}\0${authority.generation}\0${identityRows}`;
      const sourceId = createHash("sha256").update(identity).digest("hex");
      let owner!: ImmutablePublicationByteSourceOwner;
      owner = Object.freeze({
        sourceId, releaseSetId: release.input.releaseSetId,
        generation: release.input.generation, targetCount: retained.length,
        byteLength, adapterKind: authority.kind,
        get closed() { return sources.get(owner as object)?.closing ?? true; },
      });
      sources.set(owner, {
        closing: false,
        targets: new Map(retained.map((target) => [target.row.targetId, target])),
        adapterKind: authority.kind,
      });
      settleConsumedInputs(release, authority); ledger.sources += 1; ledger.retainedBytes += byteLength; return owner;
    } catch (error) { for (const target of retained) target.bytes.fill(0); settleConsumedInputs(release, authority); throw error; }
  }

  function acquireLease(owner: ImmutablePublicationByteSourceOwner, targetId: string): PublicationByteLeaseOwner {
    const source = sources.get(owner as object);
    if (!source) fail("AX_IMMBYTE_INVALID_INPUT");
    if (source.closing) fail("AX_IMMBYTE_CLOSED");
    const target = source.targets.get(targetId);
    if (!target) fail("AX_IMMBYTE_INVALID_INPUT", targetId);
    if (target.liveLease) fail("AX_IMMBYTE_REPLAYED_AUTHORITY", targetId);
    target.liveLease = true; ledger.leases += 1; let lease!: PublicationByteLeaseOwner;
    lease = Object.freeze({
      sourceId: owner.sourceId, targetId, byteLength: target.row.byteLength,
      sha256: target.row.sha256,
      get released() { return leases.get(lease as object)?.released ?? true; },
    });
    leases.set(lease, { released: false, source: owner, target }); return lease;
  }

  function copyLease(
    leaseOwner: PublicationByteLeaseOwner,
    failpoint = false,
  ): Readonly<{ targetId: string; bytes: Uint8Array; sha256: string }> {
    const lease = leases.get(leaseOwner as object);
    if (!lease) fail("AX_IMMBYTE_INVALID_INPUT");
    if (lease.released) fail("AX_IMMBYTE_CLOSED");
    if (failpoint) fail("AX_IMMBYTE_RESOURCE_FAILURE", lease.target.row.targetId);
    return Object.freeze({
      targetId: lease.target.row.targetId,
      bytes: Uint8Array.from(lease.target.bytes), sha256: lease.target.row.sha256,
    });
  }

  function terminalReceipt(owner: ImmutablePublicationByteSourceOwner, source: SourceState): SettlementReceipt {
    const retained = [...source.targets.values()].reduce((sum, target) => sum + target.bytes.byteLength, 0);
    for (const target of source.targets.values()) target.bytes.fill(0);
    ledger.retainedBytes -= retained; ledger.sources -= 1;
    return Object.freeze({
      sourceId: owner.sourceId, releaseSetId: owner.releaseSetId,
      generation: owner.generation, targetCount: owner.targetCount,
      releasedHandles: source.adapterKind === "editor-defensive-copy" ? owner.targetCount : 0,
      releasedPackageReservations: source.adapterKind === "standalone-package" ? 1 : 0,
      releasedRetainedBytes: retained, outstandingLeases: 0, status: "settled" as const,
    });
  }

  function releaseSource(owner: ImmutablePublicationByteSourceOwner): SettlementReceipt {
    const source = sources.get(owner as object); if (!source) fail("AX_IMMBYTE_INVALID_INPUT"); if (source.settled) return source.settled;
    source.closing = true; const outstanding = [...source.targets.values()].filter((target) => target.liveLease).length;
    if (outstanding > 0) return Object.freeze({
      sourceId: owner.sourceId, releaseSetId: owner.releaseSetId,
      generation: owner.generation, targetCount: owner.targetCount,
      releasedHandles: 0, releasedPackageReservations: 0,
      releasedRetainedBytes: 0, outstandingLeases: outstanding,
      status: "closing-leases-outstanding" as const,
    });
    source.settled = terminalReceipt(owner, source); return source.settled;
  }

  function releaseLease(leaseOwner: PublicationByteLeaseOwner): void {
    const lease = leases.get(leaseOwner as object); if (!lease) fail("AX_IMMBYTE_INVALID_INPUT"); if (lease.released) return;
    lease.released = true; lease.target.liveLease = false; ledger.leases -= 1;
    const source = sources.get(lease.source as object)!;
    if (source.closing && ![...source.targets.values()].some((target) => target.liveLease)) {
      source.settled = terminalReceipt(lease.source, source);
    }
  }

  return Object.freeze({
    createReleaseSetOwner, createStandalonePackageAuthority,
    createEditorDefensiveCopyAuthority, acquire, acquireLease, copyLease,
    releaseLease, releaseSource, cancelReleaseSet, cancelAuthority, snapshotLedger,
  });
}

export function sha256(bytes: Uint8Array): string { return hash(bytes); }
