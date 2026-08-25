import { performance } from "node:perf_hooks";
import {
  computeExperimentalMembershipDigest, createExperimentalRawTerminalAdapterFactory,
  issueExperimentalRawTerminalAuthority, resolveCompletePublicationReleaseSetOwner,
  consumeCompletePublicationReleaseSet, readCompletePublicationTarget,
  releaseCompletePublicationReleaseSetReader, inspectExperimentalReleaseSetLedger,
} from "../src/complete-publication-release-set-owner.ts";

const releases = Array.from({ length: 256 }, (_, i) => Object.freeze({
  contractId: `AX-GAME-${String(i).padStart(3, "0")}`, version: "1.0.0",
  releaseId: `release:${String(i).padStart(3, "0")}`,
}));
const targets = Array.from({ length: 4096 }, (_, i) => {
  const release = Math.floor(i / 16);
  return Object.freeze({ releaseId: releases[release].releaseId, kind: "module",
    target: `release-${String(release).padStart(3, "0")}/${String(i).padStart(4, "0")}.mjs`,
    sha256: "a".repeat(64), byteLength: i });
});
const core = { journalLineageId: "journal:benchmark", generation: 1,
  releaseSetId: "release-set:benchmark", publicationId: "publication:benchmark",
  releases: Object.freeze(releases), targets: Object.freeze(targets) };
const input = Object.freeze({ ...core, terminalRecordHash: "b".repeat(64), outcome: "committed",
  acquisitionId: "acquisition:benchmark", epoch: 1, declaredReleaseCount: 256,
  declaredTargetCount: 4096, membershipDigest: computeExperimentalMembershipDigest(core) });
const factory = createExperimentalRawTerminalAdapterFactory();
const authority = issueExperimentalRawTerminalAuthority(factory, input);
const start = performance.now();
const owner = resolveCompletePublicationReleaseSetOwner(factory, authority, 1);
const resolved = performance.now(); const reader = consumeCompletePublicationReleaseSet(owner);
readCompletePublicationTarget(reader, 4095); const read = performance.now();
releaseCompletePublicationReleaseSetReader(reader); const ended = performance.now();
console.log(JSON.stringify({ resolverMs: resolved - start, indexedReadMs: read - resolved,
  settlementMs: ended - read, ledger: inspectExperimentalReleaseSetLedger(factory) }));
