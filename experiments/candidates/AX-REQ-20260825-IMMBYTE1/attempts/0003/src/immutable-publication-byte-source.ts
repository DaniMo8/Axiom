import { createHash } from "node:crypto";
export const IMMBYTE_LIMITS = Object.freeze({ releases: 256, targets: 4096, targetBytes: 67108864, aggregateBytes: 1073741824 });
export type Failpoint = "source-token" | "source-register" | "source-ledger" | "source-consume" | "lease-token" | "lease-register" | "lease-ledger"
  | "closing-receipt" | "closing-commit" | "terminal-receipt" | "terminal-commit" | "terminal-ledger" | "quarantine-register" | "copy-token"
  | "release-receipt" | "release-commit" | "package-receipt" | "package-commit";
export class ImmbyteError extends Error {
    public readonly code: string;
    public readonly targetId: string | undefined;
    public constructor(code: string, targetId?: string) { super(targetId ? `${code}: ${targetId}` : code); this.code = code; this.targetId = targetId;
      }
}
export interface CanonicalTarget {
    readonly ordinal: number;
    readonly releaseId: string;
    readonly targetId: string;
    readonly path: string;
    readonly offset: number;
    readonly byteLength: number;
    readonly sha256: string;
    readonly aliasGroup?: string;
}
export interface ReleaseSetFixture {
    readonly releaseSetId: string;
    readonly generation: number;
    readonly packageId: string;
    readonly packageByteLength: number;
    readonly packageSha256: string;
    readonly targets: readonly CanonicalTarget[];
}
export interface PackageFixture {
    readonly packageId: string;
    readonly generation: number;
    readonly bytes: Uint8Array;
}
export interface CompleteReleaseSetOwner {
    readonly kind: "experimental-complete-release-set";
    readonly id: string;
    readonly generation: number;
}
export interface ImmutablePackageOwner {
    readonly kind: "experimental-immutable-package";
    readonly id: string;
    readonly generation: number;
}
export interface SourceOwner {
    readonly sourceId: string;
    readonly releaseSetId: string;
    readonly generation: number;
    readonly targetCount: number;
    readonly byteLength: number;
    readonly closed: boolean;
}
export interface LeaseOwner {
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
export interface AuthoritySettlementReceipt {
    readonly authority: "release-set" | "package";
    readonly authorityId: string;
    readonly generation: number;
    readonly priorState: "live";
    readonly releasedBytes: number;
    readonly ledger: Ledger;
}
export interface FailureReceipt {
    readonly sequence: number;
    readonly operation: string;
    readonly code: string;
    readonly disposition: "retry" | "settle" | "quarantined";
}
export interface Ledger {
    readonly releaseAuthorities: number;
    readonly packageAuthorities: number;
    readonly packageReservations: number;
    readonly sources: number;
    readonly leases: number;
    readonly authorityBytes: number;
    readonly retainedBytes: number;
    readonly copyBytes: number;
    readonly quarantines: number;
    readonly failureReceipts: number;
}
interface ReleaseState {
    consumed: boolean;
    fixture: Readonly<ReleaseSetFixture>;
}
interface PackageState {
    consumed: boolean;
    bytes: Uint8Array | undefined;
    byteLength: number;
    id: string;
    generation: number;
    digest: string;
}
interface TargetState {
    row: Readonly<CanonicalTarget>;
    bytes: Uint8Array | undefined;
    leased: boolean;
}
interface SourceState {
    closing: boolean;
    settled?: SettlementReceipt;
    targets: Map<string, TargetState>;
    reservation: boolean;
    byteLength: number;
    releaseSetId: string;
}
interface LeaseState {
    released: boolean;
    sourceOwner: SourceOwner;
    target: TargetState;
}
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/u;
const DIGEST = /^[0-9a-f]{64}$/u;
const SEGMENT = /^(?!\.\.?$)(?!(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$))[A-Za-z0-9][A-Za-z0-9._ -]*$/iu;
const hash = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
function fail(code: string, targetId?: string): never { throw new ImmbyteError(code, targetId); }
const safe = (value: number): boolean => Number.isSafeInteger(value) && value >= 0;
const pathOk = (value: string): boolean => value.length > 0 && value.length <= 1024 && !value.includes("\\")
  && new TextEncoder().encode(value).length <= 4096 && value.split("/").every((part) => SEGMENT.test(part) && !/[. ]$/u.test(part));
const ordinaryCopy = (value: Uint8Array): Uint8Array => { if (Object.getPrototypeOf(value) !== Uint8Array.prototype
  || value.buffer instanceof SharedArrayBuffer)
    fail("AX_IMMBYTE_INVALID_INPUT"); return Uint8Array.from(value); };
export const sha256 = (bytes: Uint8Array): string => hash(bytes);
export function createImmutablePublicationByteAttempt3Factory() {
    const releases = new WeakMap<object, ReleaseState>();
    const packages = new WeakMap<object, PackageState>();
    const sources = new WeakMap<object, SourceState>();
    const leases = new WeakMap<object, LeaseState>();
    const ledger = { releaseAuthorities: 0, packageAuthorities: 0, packageReservations: 0, sources: 0, leases: 0, authorityBytes: 0, retainedBytes: 0,
      copyBytes: 0, quarantines: 0, failureReceipts: 0 };
    const failures: FailureReceipt[] = [];
    const FAILURE_LIMIT = 64;
    let failureSequence = 0;
    let generation = 1;
    const snapshotLedger = (): Ledger => Object.freeze({ ...ledger });
    const add = (key: keyof Ledger, amount: number): void => { if (!safe(amount) || !Number.isSafeInteger(ledger[key] + amount))
        fail("AX_IMMBYTE_RESOURCE_FAILURE"); ledger[key] += amount; };
    const sub = (key: keyof Ledger, amount: number): void => { if (!safe(amount) || ledger[key] < amount)
        fail("AX_IMMBYTE_RESOURCE_FAILURE"); ledger[key] -= amount; };
    const inject = (wanted: Failpoint | undefined, at: Failpoint): void => { if (wanted === at)
        fail("AX_IMMBYTE_RESOURCE_FAILURE"); };
    const recordFailure = (operation: string, error: unknown, disposition: FailureReceipt["disposition"]): void => { if (failures.length === FAILURE_LIMIT)
        failures.shift(); const code = error instanceof ImmbyteError ? error.code : "AX_IMMBYTE_RESOURCE_FAILURE";
          failures.push(Object.freeze({ sequence: ++failureSequence, operation, code, disposition })); ledger.failureReceipts = failures.length; };
    function validateFixture(fixture: ReleaseSetFixture): Readonly<ReleaseSetFixture> {
        if (fixture.generation !== generation || !ID.test(fixture.releaseSetId) || !ID.test(fixture.packageId) || !DIGEST.test(fixture.packageSha256)
          || !safe(fixture.packageByteLength) || fixture.targets.length < 1 || fixture.targets.length > IMMBYTE_LIMITS.targets)
            fail("AX_IMMBYTE_INVALID_INPUT");
        const rows: Readonly<CanonicalTarget>[] = [];
        const ids = new Set<string>();
        const paths = new Set<string>();
        const releaseIds = new Set<string>();
        let total = 0;
        for (const candidate of fixture.targets) {
            const row = Object.freeze({ ...candidate });
            if (row.ordinal !== rows.length || !ID.test(row.releaseId) || !ID.test(row.targetId) || ids.has(row.targetId) || !pathOk(row.path)
              || paths.has(row.path) || !safe(row.offset) || !safe(row.byteLength) || row.byteLength > IMMBYTE_LIMITS.targetBytes
              || !DIGEST.test(row.sha256) || (row.aliasGroup !== undefined && !ID.test(row.aliasGroup)))
                fail("AX_IMMBYTE_INVALID_INPUT", row.targetId);
            releaseIds.add(row.releaseId);
            if (releaseIds.size > IMMBYTE_LIMITS.releases)
                fail("AX_IMMBYTE_LIMIT_EXCEEDED", row.targetId);
            const end = row.offset + row.byteLength;
            total += row.byteLength;
            if (!safe(end) || end > fixture.packageByteLength)
                fail("AX_IMMBYTE_SPAN_INVALID", row.targetId);
            if (!safe(total) || total > IMMBYTE_LIMITS.aggregateBytes)
                fail("AX_IMMBYTE_LIMIT_EXCEEDED", row.targetId);
            rows.push(row);
            ids.add(row.targetId);
            paths.add(row.path);
        }
        const spans = [...rows].sort((a, b) => a.offset - b.offset || a.byteLength - b.byteLength || a.ordinal - b.ordinal);
        for (let index = 1; index < spans.length; index += 1) {
            const a = spans[index - 1]!;
            const b = spans[index]!;
            if (b.offset < a.offset + a.byteLength || (b.offset === a.offset && (a.byteLength === 0 || b.byteLength === 0))) {
                if (!(a.aliasGroup !== undefined && a.aliasGroup === b.aliasGroup && a.offset === b.offset && a.byteLength === b.byteLength
                  && a.sha256 === b.sha256))
                    fail("AX_IMMBYTE_SPAN_INVALID", b.targetId);
            }
        }
        return Object.freeze({ ...fixture, targets: Object.freeze(rows) });
    }
    function issueCompleteReleaseSet(fixture: ReleaseSetFixture): CompleteReleaseSetOwner { const frozen = validateFixture(fixture);
      const owner = Object.freeze({ kind: "experimental-complete-release-set" as const, id: frozen.releaseSetId, generation }); releases.set(owner,
      { consumed: false, fixture: frozen }); add("releaseAuthorities", 1); return owner; }
    function issueImmutablePackage(fixture: PackageFixture): ImmutablePackageOwner { if (fixture.generation !== generation
      || !ID.test(fixture.packageId) || fixture.bytes.byteLength > IMMBYTE_LIMITS.aggregateBytes)
        fail("AX_IMMBYTE_LIMIT_EXCEEDED"); const bytes = ordinaryCopy(fixture.bytes);
          const owner = Object.freeze({ kind: "experimental-immutable-package" as const, id: fixture.packageId, generation }); packages.set(owner,
          { consumed: false, bytes, byteLength: bytes.byteLength, id: fixture.packageId, generation, digest: hash(bytes) }); add("packageAuthorities",
          1); add("authorityBytes", bytes.byteLength); return owner; }
    function settleRelease(
      owner: CompleteReleaseSetOwner,
      point?: Failpoint,
    ): AuthoritySettlementReceipt { const state = releases.get(owner as object); if (!state)
        fail("AX_IMMBYTE_INVALID_INPUT"); if (state.consumed)
        fail("AX_IMMBYTE_REPLAYED_AUTHORITY"); try {
        inject(point, "release-receipt");
        const base = { authority: "release-set" as const, authorityId: state.fixture.releaseSetId, generation, priorState: "live" as const,
          releasedBytes: 0 };
        inject(point, "release-commit");
        state.consumed = true;
        sub("releaseAuthorities", 1);
        return Object.freeze({ ...base, ledger: snapshotLedger() });
    }
    catch (error) {
        recordFailure("settle-release", error, "retry");
        throw error;
    } }
    function settlePackage(owner: ImmutablePackageOwner, point?: Failpoint): AuthoritySettlementReceipt { const state = packages.get(owner as object);
      if (!state)
        fail("AX_IMMBYTE_INVALID_INPUT"); if (state.consumed)
        fail("AX_IMMBYTE_REPLAYED_AUTHORITY"); try {
        inject(point, "package-receipt");
        const releasedBytes = state.byteLength;
        const base = { authority: "package" as const, authorityId: state.id, generation, priorState: "live" as const, releasedBytes };
        inject(point, "package-commit");
        state.consumed = true;
        state.bytes = undefined;
        sub("authorityBytes", releasedBytes);
        sub("packageAuthorities", 1);
        return Object.freeze({ ...base, ledger: snapshotLedger() });
    }
    catch (error) {
        recordFailure("settle-package", error, "retry");
        throw error;
    } }
    function acquire(packageOwner: ImmutablePackageOwner, releaseOwner: CompleteReleaseSetOwner, point?: Failpoint): SourceOwner {
        const release = releases.get(releaseOwner as object);
        const pkg = packages.get(packageOwner as object);
        if (!release || !pkg)
            fail("AX_IMMBYTE_INVALID_INPUT");
        if (release.consumed || pkg.consumed)
            fail("AX_IMMBYTE_REPLAYED_AUTHORITY");
        const expected = release.fixture;
        const packageBytes = pkg.bytes;
        if (!packageBytes)
            fail("AX_IMMBYTE_CLOSED");
        if (pkg.generation !== generation || expected.generation !== generation)
            fail("AX_IMMBYTE_STALE_GENERATION");
        if (expected.packageId !== pkg.id || expected.packageByteLength !== pkg.byteLength || expected.packageSha256 !== pkg.digest)
            fail("AX_IMMBYTE_REPLACED");
        const targets = new Map<string, TargetState>();
        let retained = 0;
        try {
            for (const row of expected.targets) {
                const bytes = packageBytes.slice(row.offset, row.offset + row.byteLength);
                if (hash(bytes) !== row.sha256)
                    fail("AX_IMMBYTE_DIGEST_MISMATCH", row.targetId);
                targets.set(row.targetId, { row, bytes, leased: false });
                retained += bytes.byteLength;
            }
            inject(point, "source-token");
            const identity = JSON.stringify(["AX_IMMBYTE1/v3", expected.releaseSetId, generation, expected.packageId,
              expected.targets.map((r) => [r.ordinal, r.releaseId, r.targetId, r.byteLength, r.sha256])]);
            let owner!: SourceOwner;
            owner = Object.freeze({ sourceId: createHash("sha256").update(identity).digest("hex"), releaseSetId: expected.releaseSetId, generation,
              targetCount: targets.size, byteLength: retained, get closed() { return sources.get(owner as object)?.closing ?? true; } });
            const state: SourceState = { closing: false, targets, reservation: true, byteLength: retained, releaseSetId: expected.releaseSetId };
            inject(point, "source-register");
            inject(point, "source-ledger");
            inject(point, "source-consume");
            add("sources", 1);
            add("retainedBytes", retained);
            add("packageReservations", 1);
            sources.set(owner, state);
            release.consumed = true;
            pkg.consumed = true;
            pkg.bytes = undefined;
            sub("releaseAuthorities", 1);
            sub("authorityBytes", pkg.byteLength);
            sub("packageAuthorities", 1);
            return owner;
        }
        catch (error) {
            recordFailure("acquire", error, "retry");
            for (const target of targets.values())
                target.bytes = undefined;
            throw error;
        }
    }
    function acquireLease(owner: SourceOwner, targetId: string, point?: Failpoint): LeaseOwner { const source = sources.get(owner as object);
      if (!source)
        fail("AX_IMMBYTE_INVALID_INPUT"); if (source.closing)
        fail("AX_IMMBYTE_CLOSED"); const target = source.targets.get(targetId); if (!target)
        fail("AX_IMMBYTE_INVALID_INPUT", targetId); if (target.leased)
        fail("AX_IMMBYTE_REPLAYED_AUTHORITY", targetId); try {
        inject(point, "lease-token");
        let lease!: LeaseOwner;
        lease = Object.freeze({ sourceId: owner.sourceId, targetId, byteLength: target.row.byteLength, sha256: target.row.sha256,
          get released() { return leases.get(lease as object)?.released ?? true; } });
        inject(point, "lease-register");
        inject(point, "lease-ledger");
        leases.set(lease, { released: false, sourceOwner: owner, target });
        target.leased = true;
        add("leases", 1);
        return lease;
    }
    catch (error) {
        recordFailure("lease", error, "retry");
        throw error;
    } }
    function copyLease(owner: LeaseOwner, offset = 0, length?: number, point?: Failpoint) { const lease = leases.get(owner as object); if (!lease
      || lease.released)
        fail(lease ? "AX_IMMBYTE_CLOSED" : "AX_IMMBYTE_INVALID_INPUT"); const retained = lease.target.bytes; if (!retained)
        fail("AX_IMMBYTE_CLOSED"); const requested = length ?? retained.byteLength - offset; if (!safe(offset) || !safe(requested)
          || !safe(offset + requested) || offset + requested > retained.byteLength)
        fail("AX_IMMBYTE_INVALID_INPUT", owner.targetId); add("copyBytes", requested); try {
        inject(point, "copy-token");
        return Object.freeze({ targetId: owner.targetId, bytes: retained.slice(offset, offset + requested), sha256: owner.sha256 });
    }
    finally {
        sub("copyBytes", requested);
    } }
    function terminal(owner: SourceOwner, source: SourceState, point?: Failpoint): SettlementReceipt { inject(point, "terminal-receipt");
      const receipt = Object.freeze({ sourceId: owner.sourceId, releaseSetId: owner.releaseSetId, generation: owner.generation,
      targetCount: owner.targetCount, releasedHandles: 0, releasedPackageReservations: source.reservation ? 1 : 0,
      releasedRetainedBytes: source.byteLength, outstandingLeases: 0, status: "settled" as const }); inject(point, "terminal-commit"); inject(point,
      "terminal-ledger"); for (const target of source.targets.values())
        target.bytes = undefined; source.targets.clear(); sub("retainedBytes", source.byteLength); sub("sources", 1); if (source.reservation) {
        source.reservation = false;
        sub("packageReservations", 1);
    } source.settled = receipt; source.closing = true; return receipt; }
    function releaseSource(owner: SourceOwner, point?: Failpoint): SettlementReceipt { const source = sources.get(owner as object); if (!source)
        fail("AX_IMMBYTE_INVALID_INPUT"); if (source.settled)
        return source.settled; const outstanding = [...source.targets.values()].filter((target) => target.leased).length; try {
        if (outstanding) {
            inject(point, "closing-receipt");
            const receipt = Object.freeze({ sourceId: owner.sourceId, releaseSetId: owner.releaseSetId, generation: owner.generation,
              targetCount: owner.targetCount, releasedHandles: 0, releasedPackageReservations: 0, releasedRetainedBytes: 0,
              outstandingLeases: outstanding, status: "closing-leases-outstanding" as const });
            inject(point, "closing-commit");
            source.closing = true;
            return receipt;
        }
        return terminal(owner, source, point);
    }
    catch (error) {
        recordFailure("release-source", error, "retry");
        throw error;
    } }
    function releaseLease(owner: LeaseOwner, point?: Failpoint): void { const lease = leases.get(owner as object); if (!lease)
        fail("AX_IMMBYTE_INVALID_INPUT"); if (lease.released)
        return; const source = sources.get(lease.sourceOwner as object)!; try {
        if (source.closing && ![...source.targets.values()].some((target) => target !== lease.target && target.leased))
            terminal(lease.sourceOwner, source, point);
        lease.released = true;
        lease.target.leased = false;
        sub("leases", 1);
    }
    catch (error) {
        recordFailure("release-lease", error, "retry");
        throw error;
    } }
    function inspect() { return Object.freeze({ ledger: snapshotLedger(), failures: Object.freeze([...failures]),
      retainedTargetContainers: ledger.sources, retainedAuthorityBackings: ledger.authorityBytes === 0 ? 0 : ledger.packageAuthorities }); }
    function advanceGeneration(): number { if (Object.entries(ledger).some(([key, value]) => key !== "failureReceipts" && value !== 0))
        fail("AX_IMMBYTE_RESOURCE_FAILURE"); generation += 1; return generation; }
    return Object.freeze({ issueCompleteReleaseSet, issueImmutablePackage, settleRelease, settlePackage, acquire, acquireLease, copyLease,
      releaseLease, releaseSource, snapshotLedger, inspect, advanceGeneration, currentGeneration: () => generation });
}

