import assert from "node:assert/strict";
import test from "node:test";
import { ImmbyteError, createImmutablePublicationByteAttempt2Factory, sha256, type CanonicalTarget } from "../src/immutable-publication-byte-source.ts";

const alpha = new TextEncoder().encode("alpha");
const beta = new TextEncoder().encode("beta-data");
const bytes = new Uint8Array(alpha.length + beta.length); bytes.set(alpha); bytes.set(beta, alpha.length);

function rows(): CanonicalTarget[] {
  return [
    { ordinal: 0, releaseId: "release-a", targetId: "target-a", path: "game/a.bin", offset: 0, byteLength: alpha.length, sha256: sha256(alpha) },
    { ordinal: 1, releaseId: "release-b", targetId: "target-b", path: "game/b.bin", offset: alpha.length, byteLength: beta.length, sha256: sha256(beta) },
  ];
}
function issue(factory = createImmutablePublicationByteAttempt2Factory(), customRows = rows()) {
  const release = factory.issueCompleteReleaseSet({
    releaseSetId: "set-1", generation: factory.currentGeneration(), packageId: "package-1",
    packageByteLength: bytes.length, packageSha256: sha256(bytes), targets: customRows,
  });
  const pkg = factory.issueImmutablePackage({ packageId: "package-1", generation: factory.currentGeneration(), bytes });
  return { factory, release, pkg };
}
function code(expected: string, action: () => unknown): void {
  assert.throws(action, (error: unknown) => error instanceof ImmbyteError && error.code === expected);
}
const zero = {
  releaseAuthorities: 0, packageAuthorities: 0, packageReservations: 0,
  sources: 0, leases: 0, authorityBytes: 0, retainedBytes: 0,
  copyBytes: 0, quarantines: 0,
};

test("nominal lineage is exact; forged, mixed-factory and replayed owners reject without traps", () => {
  const first = issue(); const second = issue();
  code("AX_IMMBYTE_INVALID_INPUT", () => first.factory.acquire(first.pkg, second.release));
  let traps = 0; const forged = new Proxy({}, { get() { traps += 1; throw new Error("trap"); } });
  code("AX_IMMBYTE_INVALID_INPUT", () => first.factory.acquire(forged as never, first.release)); assert.equal(traps, 0);
  const source = first.factory.acquire(first.pkg, first.release);
  code("AX_IMMBYTE_REPLAYED_AUTHORITY", () => first.factory.acquire(first.pkg, first.release));
  first.factory.releaseSource(source); second.factory.settleRelease(second.release); second.factory.settlePackage(second.pkg);
  assert.deepEqual(first.factory.snapshotLedger(), zero); assert.deepEqual(second.factory.snapshotLedger(), zero);
});

test("package identity, generation and complete release lineage are bound", () => {
  const factory = createImmutablePublicationByteAttempt2Factory();
  const release = factory.issueCompleteReleaseSet({
    releaseSetId: "set-1", generation: 1, packageId: "expected",
    packageByteLength: bytes.length, packageSha256: sha256(bytes), targets: rows(),
  });
  const wrong = factory.issueImmutablePackage({ packageId: "wrong", generation: 1, bytes });
  code("AX_IMMBYTE_REPLACED", () => factory.acquire(wrong, release));
  factory.settleRelease(release); factory.settlePackage(wrong); factory.advanceGeneration();
  code("AX_IMMBYTE_INVALID_INPUT", () => factory.issueCompleteReleaseSet({
    releaseSetId: "set-2", generation: 1, packageId: "p", packageByteLength: 0,
    packageSha256: sha256(new Uint8Array()), targets: rows(),
  }));
});

test("canonical order, all-span overlap, zero boundaries and alias declarations are enforced", () => {
  const factory = createImmutablePublicationByteAttempt2Factory();
  code("AX_IMMBYTE_INVALID_INPUT", () => issue(factory, [rows()[1]!, rows()[0]!]));
  const overlap = rows().map((row) => ({ ...row })); overlap[1]!.offset = 1;
  code("AX_IMMBYTE_SPAN_INVALID", () => issue(factory, overlap));
  const aliased: CanonicalTarget[] = [
    { ordinal: 0, releaseId: "r1", targetId: "a1", path: "a/1", offset: 0, byteLength: alpha.length, sha256: sha256(alpha), aliasGroup: "shared" },
    { ordinal: 1, releaseId: "r2", targetId: "a2", path: "a/2", offset: 0, byteLength: alpha.length, sha256: sha256(alpha), aliasGroup: "shared" },
  ];
  const aliasBytes = alpha;
  const release = factory.issueCompleteReleaseSet({
    releaseSetId: "alias", generation: 1, packageId: "alias-package",
    packageByteLength: aliasBytes.length, packageSha256: sha256(aliasBytes), targets: aliased,
  });
  const pkg = factory.issueImmutablePackage({ packageId: "alias-package", generation: 1, bytes: aliasBytes });
  const source = factory.acquire(pkg, release); factory.releaseSource(source);
  const conflict = aliased.map((row) => ({ ...row })); conflict[1]!.aliasGroup = "different";
  code("AX_IMMBYTE_SPAN_INVALID", () => issue(factory, conflict));
});

test("lease and receipt failpoints commit only after registration and remain retryable", () => {
  const { factory, release, pkg } = issue(); const source = factory.acquire(pkg, release);
  code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.acquireLease(source, "target-a", "lease-token"));
  code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.acquireLease(source, "target-a", "lease-register"));
  assert.equal(factory.snapshotLedger().leases, 0);
  const lease = factory.acquireLease(source, "target-a");
  code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.releaseSource(source, "closing-receipt")); assert.equal(source.closed, false);
  const closing = factory.releaseSource(source); assert.equal(closing.status, "closing"); assert.equal(source.closed, true);
  code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.releaseLease(lease, "terminal-receipt"));
  assert.equal(factory.snapshotLedger().leases, 1); assert.equal(lease.released, false);
  factory.releaseLease(lease); assert.equal(factory.releaseSource(source).status, "settled"); assert.deepEqual(factory.snapshotLedger(), zero);
});

test("source publication failpoints leave nominal inputs live for exact reconciliation", () => {
  for (const failpoint of ["source-token", "source-register"] as const) {
    const { factory, release, pkg } = issue();
    code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.acquire(pkg, release, failpoint));
    assert.equal(factory.snapshotLedger().releaseAuthorities, 1);
    assert.equal(factory.snapshotLedger().packageAuthorities, 1);
    assert.equal(factory.snapshotLedger().sources, 0);
    factory.settleRelease(release); factory.settlePackage(pkg);
    assert.deepEqual(factory.snapshotLedger(), zero);
  }
});

test("bounded offset copy is end-to-end safe and copy accounting rolls back on failure", () => {
  const { factory, release, pkg } = issue(); const source = factory.acquire(pkg, release); const lease = factory.acquireLease(source, "target-b");
  assert.deepEqual(factory.copyLease(lease, 2, 4).bytes, beta.slice(2, 6));
  code("AX_IMMBYTE_INVALID_INPUT", () => factory.copyLease(lease, beta.length, 1));
  code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.copyLease(lease, 0, beta.length, "copy-token"));
  assert.equal(factory.snapshotLedger().copyBytes, 0);
  factory.releaseLease(lease); factory.releaseSource(source);
  assert.deepEqual(factory.snapshotLedger(), zero);
});

test("unused authorities settle explicitly and generation advances only at complete zero ledger", () => {
  const { factory, release, pkg } = issue(); code("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.advanceGeneration());
  const before = factory.snapshotLedger(); assert.equal(before.authorityBytes, bytes.length);
  assert.equal(before.releaseAuthorities, 1); assert.equal(before.packageAuthorities, 1);
  factory.settleRelease(release); factory.settlePackage(pkg); assert.deepEqual(factory.snapshotLedger(), zero); assert.equal(factory.advanceGeneration(), 2);
  code("AX_IMMBYTE_REPLAYED_AUTHORITY", () => factory.settlePackage(pkg));
});

test("failed acquisition retains exact authorities for explicit reconciliation", () => {
  const factory = createImmutablePublicationByteAttempt2Factory(); const badRows = rows().map((row) => ({ ...row })); badRows[0]!.sha256 = "0".repeat(64);
  const { release, pkg } = issue(factory, badRows); code("AX_IMMBYTE_DIGEST_MISMATCH", () => factory.acquire(pkg, release));
  assert.equal(factory.snapshotLedger().authorityBytes, bytes.length);
  factory.settleRelease(release); factory.settlePackage(pkg);
  assert.deepEqual(factory.snapshotLedger(), zero);
});
