import assert from "node:assert/strict";
import test from "node:test";
import {
  IMMBYTE_LIMITS,
  ImmbyteError,
  createImmutablePublicationByteExperimentFactory,
  sha256,
  type ReleaseSetInput,
} from "../src/immutable-publication-byte-source.ts";

const encoder = new TextEncoder();
const alpha = encoder.encode("alpha");
const beta = encoder.encode("beta-data");
const packageBytes = new Uint8Array(alpha.length + beta.length);
packageBytes.set(alpha, 0); packageBytes.set(beta, alpha.length);

function releaseInput(overrides: Partial<ReleaseSetInput> = {}): ReleaseSetInput {
  return {
    releaseSetId: "release-set-1",
    generation: 7,
    releaseCount: 2,
    targets: [
      { targetId: "target-a", path: "game/alpha.bin", offset: 0, byteLength: alpha.length, sha256: sha256(alpha) },
      { targetId: "target-b", path: "game/beta.bin", offset: alpha.length, byteLength: beta.length, sha256: sha256(beta) },
    ],
    ...overrides,
  };
}

function assertCode(code: string, action: () => unknown): void {
  assert.throws(action, (error: unknown) => error instanceof ImmbyteError && error.code === code);
}

function acquirePackageFactory() {
  const factory = createImmutablePublicationByteExperimentFactory();
  const release = factory.createReleaseSetOwner(releaseInput());
  const authority = factory.createStandalonePackageAuthority({
    packageId: "source-1", generation: 7,
    bytes: packageBytes, sha256: sha256(packageBytes),
  });
  return { factory, release, authority };
}

test("standalone owner copies bytes defensively and settles outstanding leases exactly", () => {
  const { factory, release, authority } = acquirePackageFactory();
  const source = factory.acquire(authority, release);
  assert.equal(source.targetCount, 2); assert.equal(source.byteLength, packageBytes.length); assert.equal(source.closed, false);
  const lease = factory.acquireLease(source, "target-a");
  assertCode("AX_IMMBYTE_REPLAYED_AUTHORITY", () => factory.acquireLease(source, "target-a"));
  const first = factory.copyLease(lease); first.bytes[0] = 0;
  assert.deepEqual(factory.copyLease(lease).bytes, alpha);
  const closing = factory.releaseSource(source);
  assert.equal(closing.status, "closing-leases-outstanding");
  assert.equal(closing.outstandingLeases, 1);
  assertCode("AX_IMMBYTE_CLOSED", () => factory.acquireLease(source, "target-b"));
  factory.releaseLease(lease); factory.releaseLease(lease);
  const settled = factory.releaseSource(source);
  assert.equal(settled.status, "settled");
  assert.equal(settled.releasedPackageReservations, 1);
  assert.equal(settled.releasedRetainedBytes, packageBytes.length);
  assert.deepEqual(factory.snapshotLedger(), { releaseSets: 0, authorities: 0, sources: 0, leases: 0, retainedBytes: 0 });
});

test("editor defensive-copy adapter matches standalone for safe fixtures and resists caller mutation", () => {
  const standalone = acquirePackageFactory(); const standaloneOwner = standalone.factory.acquire(standalone.authority, standalone.release);
  const factory = createImmutablePublicationByteExperimentFactory();
  const mutableAlpha = Uint8Array.from(alpha); const mutableBeta = Uint8Array.from(beta);
  const authority = factory.createEditorDefensiveCopyAuthority({
    rootId: "source-1", generation: 7,
    files: new Map([
      ["game/alpha.bin", mutableAlpha], ["game/beta.bin", mutableBeta],
    ]),
  });
  mutableAlpha.fill(0); mutableBeta.fill(0);
  const owner = factory.acquire(authority, factory.createReleaseSetOwner(releaseInput()));
  assert.equal(owner.sourceId, standaloneOwner.sourceId);
  const lease = factory.acquireLease(owner, "target-b");
  assert.deepEqual(factory.copyLease(lease).bytes, beta);
  factory.releaseLease(lease);
  const receipt = factory.releaseSource(owner); assert.equal(receipt.releasedHandles, 2);
  standalone.factory.releaseSource(standaloneOwner);
  assert.deepEqual(factory.snapshotLedger(), { releaseSets: 0, authorities: 0, sources: 0, leases: 0, retainedBytes: 0 });
});

test("generation, length, digest, span, overlap, replay, and structural forgeries reject", () => {
  {
    const factory = createImmutablePublicationByteExperimentFactory();
    const release = factory.createReleaseSetOwner(releaseInput());
    const authority = factory.createStandalonePackageAuthority({
      packageId: "source-1", generation: 8,
      bytes: packageBytes, sha256: sha256(packageBytes),
    });
    assertCode("AX_IMMBYTE_STALE_GENERATION", () => factory.acquire(authority, release));
  }
  {
    const factory = createImmutablePublicationByteExperimentFactory();
    const bad = releaseInput({ targets: [{ ...releaseInput().targets[0]!, byteLength: 4 }] });
    const release = factory.createReleaseSetOwner(bad);
    const authority = factory.createEditorDefensiveCopyAuthority({
      rootId: "source-1", generation: 7,
      files: new Map([["game/alpha.bin", alpha]]),
    });
    assertCode("AX_IMMBYTE_LENGTH_MISMATCH", () => factory.acquire(authority, release));
  }
  {
    const factory = createImmutablePublicationByteExperimentFactory();
    const bad = releaseInput({ targets: [{ ...releaseInput().targets[0]!, sha256: "0".repeat(64) }] });
    const release = factory.createReleaseSetOwner(bad);
    const authority = factory.createStandalonePackageAuthority({
      packageId: "source-1", generation: 7,
      bytes: packageBytes, sha256: sha256(packageBytes),
    });
    assertCode("AX_IMMBYTE_DIGEST_MISMATCH", () => factory.acquire(authority, release));
  }
  {
    const factory = createImmutablePublicationByteExperimentFactory();
    assertCode("AX_IMMBYTE_SPAN_INVALID", () => factory.createReleaseSetOwner(releaseInput({
      targets: [releaseInput().targets[0]!, { ...releaseInput().targets[1]!, offset: 1 }],
    })));
    assertCode("AX_IMMBYTE_INVALID_INPUT", () => factory.acquire(
      { kind: "standalone-package", id: "source-1", generation: 7 },
      { releaseSetId: "release-set-1", generation: 7, targetCount: 2 },
    ));
  }
  {
    const { factory, release, authority } = acquirePackageFactory(); const source = factory.acquire(authority, release);
    assertCode("AX_IMMBYTE_REPLAYED_AUTHORITY", () => factory.acquire(authority, release)); factory.releaseSource(source);
  }
});

test("declared 4096, 64 MiB, and 1 GiB boundaries preflight without huge allocation", () => {
  const factory = createImmutablePublicationByteExperimentFactory();
  const zeroDigest = sha256(new Uint8Array());
  const targets = Array.from({ length: IMMBYTE_LIMITS.targets }, (_, index) => ({
    targetId: `t-${index}`, path: `p/${index}.bin`,
    offset: index, byteLength: 0, sha256: zeroDigest,
  }));
  const maximum = factory.createReleaseSetOwner({
    releaseSetId: "maximum-count", generation: 1,
    releaseCount: IMMBYTE_LIMITS.releases, targets,
  });
  assert.equal(maximum.targetCount, 4096);
  assert.deepEqual(factory.cancelReleaseSet(maximum), {
    kind: "release-set", status: "cancelled",
  });
  assertCode("AX_IMMBYTE_LIMIT_EXCEEDED", () => factory.createReleaseSetOwner({
    releaseSetId: "too-many", generation: 1, releaseCount: 1,
    targets: [...targets, {
      targetId: "extra", path: "p/extra.bin", offset: 4096,
      byteLength: 0, sha256: zeroDigest,
    }],
  }));
  assertCode("AX_IMMBYTE_LIMIT_EXCEEDED", () => factory.createReleaseSetOwner({
    releaseSetId: "too-large-target", generation: 1, releaseCount: 1,
    targets: [{
      targetId: "large", path: "large.bin", offset: 0,
      byteLength: IMMBYTE_LIMITS.targetBytes + 1, sha256: zeroDigest,
    }],
  }));
  const aggregateRows = Array.from({ length: 17 }, (_, index) => ({
    targetId: `large-${index}`, path: `large/${index}.bin`,
    offset: index * IMMBYTE_LIMITS.targetBytes,
    byteLength: IMMBYTE_LIMITS.targetBytes, sha256: zeroDigest,
  }));
  assertCode("AX_IMMBYTE_LIMIT_EXCEEDED", () => factory.createReleaseSetOwner({
    releaseSetId: "aggregate-over", generation: 1,
    releaseCount: 1, targets: aggregateRows,
  }));
});

test("safe representative diagnostic acquires and settles 4096 zero-byte spans", () => {
  const factory = createImmutablePublicationByteExperimentFactory();
  const bytes = new Uint8Array();
  const digest = sha256(bytes);
  const targets = Array.from({ length: IMMBYTE_LIMITS.targets }, (_, index) => ({
    targetId: `z-${index}`, path: `zero/${index}.bin`,
    offset: 0, byteLength: 0, sha256: digest,
  }));
  const release = factory.createReleaseSetOwner({
    releaseSetId: "safe-4096", generation: 2,
    releaseCount: IMMBYTE_LIMITS.releases, targets,
  });
  const authority = factory.createStandalonePackageAuthority({
    packageId: "safe-4096", generation: 2, bytes, sha256: digest,
  });
  const source = factory.acquire(authority, release);
  assert.equal(source.targetCount, IMMBYTE_LIMITS.targets);
  assert.equal(source.byteLength, 0);
  assert.equal(factory.releaseSource(source).status, "settled");
  assert.deepEqual(factory.snapshotLedger(), {
    releaseSets: 0, authorities: 0, sources: 0, leases: 0, retainedBytes: 0,
  });
});

test("failpoints are failure-atomic; pre-consumption abort remains retryable", () => {
  {
    const { factory, release, authority } = acquirePackageFactory();
    assertCode("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.acquire(authority, release, { afterTarget: 1 }));
    assert.deepEqual(factory.snapshotLedger(), { releaseSets: 0, authorities: 0, sources: 0, leases: 0, retainedBytes: 0 });
    assertCode("AX_IMMBYTE_REPLAYED_AUTHORITY", () => factory.acquire(authority, release));
  }
  {
    const { factory, release, authority } = acquirePackageFactory(); const controller = new AbortController(); controller.abort();
    assertCode("AX_IMMBYTE_ABORTED", () => factory.acquire(authority, release, { signal: controller.signal }));
    const source = factory.acquire(authority, release); const lease = factory.acquireLease(source, "target-a");
    assertCode("AX_IMMBYTE_RESOURCE_FAILURE", () => factory.copyLease(lease, true));
    assert.deepEqual(factory.snapshotLedger(), {
      releaseSets: 0, authorities: 0, sources: 1,
      leases: 1, retainedBytes: packageBytes.length,
    });
    factory.releaseLease(lease); factory.releaseSource(source);
    assert.deepEqual(factory.snapshotLedger(), { releaseSets: 0, authorities: 0, sources: 0, leases: 0, retainedBytes: 0 });
  }
  {
    const factory = createImmutablePublicationByteExperimentFactory();
    const release = factory.createReleaseSetOwner(releaseInput());
    const authority = factory.createEditorDefensiveCopyAuthority({
      rootId: "unused", generation: 7,
      files: new Map([["game/alpha.bin", alpha]]),
    });
    factory.cancelReleaseSet(release);
    factory.cancelAuthority(authority);
    assert.deepEqual(factory.snapshotLedger(), {
      releaseSets: 0, authorities: 0, sources: 0, leases: 0, retainedBytes: 0,
    });
  }
});
