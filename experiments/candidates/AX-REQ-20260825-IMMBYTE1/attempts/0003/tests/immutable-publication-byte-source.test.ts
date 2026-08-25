import assert from "node:assert/strict";
import test from "node:test";
import { ImmbyteError, createImmutablePublicationByteAttempt3Factory, IMMBYTE_LIMITS, sha256,
  type CanonicalTarget } from "../src/immutable-publication-byte-source.ts";
const alpha = new TextEncoder().encode("alpha");
const beta = new TextEncoder().encode("beta-data");
const bytes = new Uint8Array(alpha.length + beta.length);
bytes.set(alpha);
bytes.set(beta, alpha.length);
const rows = (): CanonicalTarget[] => [
    { ordinal: 0, releaseId: "release-a", targetId: "target-a", path: "game/a.bin", offset: 0, byteLength: alpha.length, sha256: sha256(alpha) },
    { ordinal: 1, releaseId: "release-b", targetId: "target-b", path: "game/b.bin", offset: alpha.length, byteLength: beta.length,
      sha256: sha256(beta) },
];
function issue() { const factory = createImmutablePublicationByteAttempt3Factory();
  const release = factory.issueCompleteReleaseSet({ releaseSetId: "set-1", generation: 1, packageId: "package-1", packageByteLength: bytes.length,
  packageSha256: sha256(bytes), targets: rows() }); const pkg = factory.issueImmutablePackage({ packageId: "package-1", generation: 1, bytes });
  return { factory, release, pkg }; }
function code(expected: string, action: () => unknown): void { assert.throws(action, (error: unknown) => error instanceof ImmbyteError
  && error.code === expected); }
function boundaryRows(count: number, releaseCount: number, length: number): CanonicalTarget[] { let offset = 0; return Array.from({ length: count },
  (_, ordinal) => { const row = { ordinal, releaseId: `r-${ordinal % releaseCount}`, targetId: `t-${ordinal}`, path: `files/f-${ordinal}.bin`, offset,
  byteLength: length, sha256: "0".repeat(64) }; offset += length; return row; }); }
function issueMetadata(targets: CanonicalTarget[], packageByteLength: number) { const factory = createImmutablePublicationByteAttempt3Factory();
  const owner = factory.issueCompleteReleaseSet({ releaseSetId: "limits", generation: 1, packageId: "p", packageByteLength,
  packageSha256: "0".repeat(64), targets }); return { factory, owner }; }
test("contracted nominal owner, lease and receipt fields preserve offset copy", () => {
    const { factory, release, pkg } = issue();
    const source = factory.acquire(pkg, release);
    assert.deepEqual({ releaseSetId: source.releaseSetId, targetCount: source.targetCount, byteLength: source.byteLength }, { releaseSetId: "set-1",
      targetCount: 2, byteLength: bytes.length });
    const lease = factory.acquireLease(source, "target-b");
    assert.equal(lease.byteLength, beta.length);
    assert.equal(lease.sha256, sha256(beta));
    assert.deepEqual(factory.copyLease(lease, 2, 4).bytes, beta.slice(2, 6));
    const closing = factory.releaseSource(source);
    assert.equal(closing.status, "closing-leases-outstanding");
    assert.equal(closing.releaseSetId, "set-1");
    assert.equal(closing.outstandingLeases, 1);
    factory.releaseLease(lease);
    const settled = factory.releaseSource(source);
    assert.deepEqual({ status: settled.status, releasedPackageReservations: settled.releasedPackageReservations,
      releasedRetainedBytes: settled.releasedRetainedBytes, targetCount: settled.targetCount }, { status: "settled", releasedPackageReservations: 1,
      releasedRetainedBytes: bytes.length, targetCount: 2 });
    assert.equal(factory.inspect().retainedTargetContainers, 0);
    assert.equal(factory.snapshotLedger().retainedBytes, 0);
});
test("authority settlement receipts bind state and backing references are dropped", () => {
    const { factory, release, pkg } = issue();
    const releaseReceipt = factory.settleRelease(release);
    const packageReceipt = factory.settlePackage(pkg);
    assert.equal(releaseReceipt.authorityId, "set-1");
    assert.equal(packageReceipt.releasedBytes, bytes.length);
    assert.equal(packageReceipt.ledger.authorityBytes, 0);
    assert.equal(factory.inspect().retainedAuthorityBackings, 0);
    code("AX_IMMBYTE_REPLAYED_AUTHORITY", () => factory.settlePackage(pkg));
    assert.equal(factory.advanceGeneration(), 2);
});
test("all pre-commit failpoints leave retryable state and bounded receipts", () => {
    for (const point of ["source-token", "source-register", "source-ledger", "source-consume"] as const) {
        const { factory, release, pkg } = issue();
        code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.acquire(pkg, release, point));
        assert.equal(factory.snapshotLedger().sources, 0);
        factory.settleRelease(release);
        factory.settlePackage(pkg);
    }
    const { factory, release, pkg } = issue();
    const source = factory.acquire(pkg, release);
    for (const point of ["lease-token", "lease-register", "lease-ledger"] as const)
        code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.acquireLease(source, "target-a", point));
    const lease = factory.acquireLease(source, "target-a");
    code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.releaseSource(source, "closing-commit"));
    assert.equal(source.closed, false);
    factory.releaseSource(source);
    for (const point of ["terminal-receipt", "terminal-commit", "terminal-ledger"] as const) {
        code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.releaseLease(lease, point));
        assert.equal(lease.released, false);
    }
    factory.releaseLease(lease);
    assert.equal(factory.releaseSource(source).status, "settled");
    const bounded = issue();
    for (let index = 0; index < 80; index += 1)
        code("AX_IMMBYTE_RESOURCE_FAILURE", () => bounded.factory.settleRelease(bounded.release, "release-receipt"));
    bounded.factory.settleRelease(bounded.release);
    bounded.factory.settlePackage(bounded.pkg);
    assert.equal(bounded.factory.inspect().failures.length, 64);
});
test("release count accepts 256 and rejects 257 without byte allocation", () => {
    const accepted = issueMetadata(boundaryRows(256, 256, 1), 256);
    accepted.factory.settleRelease(accepted.owner);
    code("AX_IMMBYTE_LIMIT_EXCEEDED", () => issueMetadata(boundaryRows(257, 257, 1), 257));
});
test("target count accepts 4096 and rejects 4097 without package copy", () => {
    const accepted = issueMetadata(boundaryRows(IMMBYTE_LIMITS.targets, 256, 1), IMMBYTE_LIMITS.targets);
    accepted.factory.settleRelease(accepted.owner);
    code("AX_IMMBYTE_INVALID_INPUT", () => issueMetadata(boundaryRows(IMMBYTE_LIMITS.targets + 1, 256, 1), IMMBYTE_LIMITS.targets + 1));
});
test("64 MiB target and 1 GiB aggregate arithmetic edges stop before copying", () => {
    const exactTarget = issueMetadata(boundaryRows(1, 1, IMMBYTE_LIMITS.targetBytes), IMMBYTE_LIMITS.targetBytes);
    exactTarget.factory.settleRelease(exactTarget.owner);
    code("AX_IMMBYTE_INVALID_INPUT", () => issueMetadata(boundaryRows(1, 1, IMMBYTE_LIMITS.targetBytes + 1), IMMBYTE_LIMITS.targetBytes + 1));
    const unit = IMMBYTE_LIMITS.aggregateBytes / IMMBYTE_LIMITS.targets;
    const exactAggregate = issueMetadata(boundaryRows(IMMBYTE_LIMITS.targets, 256, unit), IMMBYTE_LIMITS.aggregateBytes);
    exactAggregate.factory.settleRelease(exactAggregate.owner);
    const over = boundaryRows(IMMBYTE_LIMITS.targets, 256, unit);
    over[over.length - 1] = { ...over[over.length - 1]!, byteLength: unit + 1 };
    code("AX_IMMBYTE_LIMIT_EXCEEDED", () => issueMetadata(over, IMMBYTE_LIMITS.aggregateBytes + 1));
    code("AX_IMMBYTE_SPAN_INVALID", () => issueMetadata([{ ...rows()[0]!, offset: Number.MAX_SAFE_INTEGER, byteLength: 1 }],
      Number.MAX_SAFE_INTEGER));
});


