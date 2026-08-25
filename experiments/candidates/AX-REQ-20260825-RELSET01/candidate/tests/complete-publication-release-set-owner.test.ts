import assert from "node:assert/strict";
import test from "node:test";
import {
  ReleaseSetFailure, advanceExperimentalPublicationGeneration, cancelExperimentalRawTerminalAuthority,
  computeExperimentalMembershipDigest, consumeCompletePublicationReleaseSet,
  createExperimentalRawTerminalAdapterFactory, inspectExperimentalReleaseSetLedger,
  issueExperimentalRawTerminalAuthority, readCompletePublicationRelease,
  readCompletePublicationReleaseSetIdentity, readCompletePublicationTarget,
  releaseCompletePublicationReleaseSetReader, resolveCompletePublicationReleaseSetOwner,
} from "../src/complete-publication-release-set-owner.ts";

const H = "a".repeat(64);
function fixture(releaseCount = 2, targetCount = 4) {
  const releases = Array.from({ length: releaseCount }, (_, i) => Object.freeze({
    contractId: `AX-GAME-${String(i + 1)}`, version: "1.0.0", releaseId: `release:${String(i).padStart(3, "0")}`,
  }));
  const targets = Array.from({ length: targetCount }, (_, i) => Object.freeze({
    releaseId: releases[Math.floor(i * releaseCount / targetCount)]!.releaseId, kind: "module",
    target: `release-${String(Math.floor(i * releaseCount / targetCount)).padStart(3, "0")}/${String(i).padStart(4, "0")}.mjs`,
    sha256: H, byteLength: i,
  })).sort((a, b) => a.releaseId.localeCompare(b.releaseId) || a.target.localeCompare(b.target));
  const core = { journalLineageId: "journal:main", generation: 1, releaseSetId: "release-set:0001",
    publicationId: "publication:final:0001", releases: Object.freeze(releases), targets: Object.freeze(targets) };
  return Object.freeze({ ...core, terminalRecordHash: "b".repeat(64), outcome: "committed" as const,
    acquisitionId: "acquisition:0001", epoch: 1, declaredReleaseCount: releases.length,
    declaredTargetCount: targets.length, membershipDigest: computeExperimentalMembershipDigest(core) });
}
function code(expected: string) { return (error: unknown) => error instanceof ReleaseSetFailure && error.code === expected; }

test("nominal resolution, bounded indexed reading, settlement and standalone parity", () => {
  const editor = createExperimentalRawTerminalAdapterFactory(); const standalone = createExperimentalRawTerminalAdapterFactory();
  const input = fixture(); const a = issueExperimentalRawTerminalAuthority(editor, input);
  const owner = resolveCompletePublicationReleaseSetOwner(editor, a, 1); const reader = consumeCompletePublicationReleaseSet(owner);
  assert.deepEqual(readCompletePublicationReleaseSetIdentity(reader), {
    journalLineageId: input.journalLineageId, terminalRecordHash: input.terminalRecordHash, adapterEpoch: 1,
    generation: 1, releaseSetId: input.releaseSetId, publicationId: input.publicationId, releaseCount: 2,
    targetCount: 4, aggregateByteLength: 6, membershipDigest: input.membershipDigest,
  });
  assert.deepEqual(readCompletePublicationRelease(reader, 0), input.releases[0]);
  assert.deepEqual(readCompletePublicationTarget(reader, 3), input.targets[3]);
  assert.throws(() => readCompletePublicationTarget(reader, 4), code("INVALID_TARGET"));
  const second = consumeCompletePublicationReleaseSet(resolveCompletePublicationReleaseSetOwner(standalone,
    issueExperimentalRawTerminalAuthority(standalone, input), 1));
  assert.deepEqual(readCompletePublicationReleaseSetIdentity(second), readCompletePublicationReleaseSetIdentity(reader));
  assert.deepEqual(releaseCompletePublicationReleaseSetReader(reader), { acquisitionId: input.acquisitionId,
    releaseSetId: input.releaseSetId, generation: 1, outcome: "released" });
  releaseCompletePublicationReleaseSetReader(second);
  assert.throws(() => readCompletePublicationRelease(reader, 0), code("READER_RELEASED"));
  assert.deepEqual(inspectExperimentalReleaseSetLedger(editor), { generation: 1, epoch: 1, acquisitions: 0,
    owners: 0, readers: 0, reconciliations: 0 });
});

test("forgery, proxy, cross-factory, replay and generation advance reject", () => {
  const one = createExperimentalRawTerminalAdapterFactory(); const two = createExperimentalRawTerminalAdapterFactory();
  const authority = issueExperimentalRawTerminalAuthority(one, fixture());
  assert.throws(() => resolveCompletePublicationReleaseSetOwner(one, { kind: "experimental-publication-journal-authority" }, 1), code("INVALID_AUTHORITY"));
  assert.throws(() => resolveCompletePublicationReleaseSetOwner(one, new Proxy(authority, {}), 1), code("INVALID_AUTHORITY"));
  assert.throws(() => resolveCompletePublicationReleaseSetOwner(two, authority, 1), code("FOREIGN_FACTORY"));
  assert.throws(() => advanceExperimentalPublicationGeneration(one, 1), code("RECONCILIATION_REQUIRED"));
  const owner = resolveCompletePublicationReleaseSetOwner(one, authority, 1);
  assert.throws(() => resolveCompletePublicationReleaseSetOwner(one, authority, 1), code("REPLAYED_AUTHORITY"));
  const reader = consumeCompletePublicationReleaseSet(owner);
  assert.throws(() => consumeCompletePublicationReleaseSet(owner), code("ALREADY_CONSUMED"));
  releaseCompletePublicationReleaseSetReader(reader); assert.equal(advanceExperimentalPublicationGeneration(one, 1), 2);
});

test("partial, ordering, duplicate, orphan, digest and terminal conflicts fail atomically", () => {
  const mutations: [string, (x: any) => void, string][] = [
    ["partial", (x) => { x.declaredTargetCount--; }, "INVALID_AUTHORITY"],
    ["order", (x) => { x.releases.reverse(); }, "NON_CANONICAL_ORDER"],
    ["duplicate", (x) => { x.targets[1].target = x.targets[0].target; }, "DUPLICATE_TARGET"],
    ["orphan", (x) => { x.targets[0].releaseId = "missing:release"; }, "ORPHAN_TARGET"],
    ["digest", (x) => { x.membershipDigest = "f".repeat(64); }, "MEMBERSHIP_DIGEST_MISMATCH"],
    ["rollback", (x) => { x.outcome = "rolled-back"; }, "ROLLED_BACK"],
    ["ambiguous", (x) => { x.outcome = "ambiguous"; }, "AMBIGUOUS_JOURNAL"],
  ];
  for (const [, mutate, expected] of mutations) {
    const factory = createExperimentalRawTerminalAdapterFactory(); const input: any = structuredClone(fixture()); mutate(input);
    assert.throws(() => issueExperimentalRawTerminalAuthority(factory, input), code(expected));
    assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), { generation: 1, epoch: 1, acquisitions: 0,
      owners: 0, readers: 0, reconciliations: 0 });
  }
});

test("reservation cancellation is once-only and leaves a zero ledger", () => {
  const factory = createExperimentalRawTerminalAdapterFactory(); const authority = issueExperimentalRawTerminalAuthority(factory, fixture());
  assert.deepEqual(cancelExperimentalRawTerminalAuthority(factory, authority), { acquisitionId: "acquisition:0001", outcome: "cancelled" });
  assert.throws(() => cancelExperimentalRawTerminalAuthority(factory, authority), code("REPLAYED_AUTHORITY"));
  assert.deepEqual(inspectExperimentalReleaseSetLedger(factory), { generation: 1, epoch: 1, acquisitions: 0,
    owners: 0, readers: 0, reconciliations: 0 });
});

