import { performance } from "node:perf_hooks";
import {
  consumeCompletePublicationInventory,
  createCompletePublicationInventoryOwner,
  createExperimentalAuthorityStandInFactory,
  inspectExperimentalInventoryLedger,
  issueExperimentalEvidenceStandIn,
  issueExperimentalManifestStandIn,
  issueExperimentalProjectLockSnapshotStandIn,
  issueExperimentalPublicationSnapshotStandIn,
  releaseConsumedPublicationInventory,
} from "../src/tooling/complete-publication-inventory-owner.ts";
import { createPubInvBenchmarkFixture } from "./benchmark-fixture.ts";

const fixture = createPubInvBenchmarkFixture();
const projectId = "019c5d94-8663-7c34-8b45-5508b52c67ec";
const evidenceRows = Object.freeze(fixture.releases.map((release) => Object.freeze({
  contractId: release.contractId,
  releaseId: release.releaseId,
  evidenceSha256: release.files[0].sha256,
})));
const files = Object.freeze(fixture.releases.flatMap((release) => release.files.map((file) =>
  Object.freeze({ path: file.path, sha256: file.sha256, length: file.bytes.length }))));
const members = Object.freeze(fixture.releases.map((release) => release.contractId));
const pins = Object.freeze(evidenceRows.map((row) => Object.freeze({
  contractId: row.contractId,
  evidenceSha256: row.evidenceSha256,
})));
const before = process.memoryUsage(), started = performance.now();
const factory = createExperimentalAuthorityStandInFactory(
  "019c5d94-8661-7c34-8b45-5508b52c67ec",
);
const manifest = issueExperimentalManifestStandIn(factory, Object.freeze({
  generation: 0,
  releases: fixture.releases,
}));
const evidence = issueExperimentalEvidenceStandIn(factory, Object.freeze({
  generation: 0,
  releases: evidenceRows,
}));
const snapshot = issueExperimentalPublicationSnapshotStandIn(factory, Object.freeze({
  generation: 0,
  releaseSetId: fixture.releaseSetId,
  members,
  files,
}));
const lock = issueExperimentalProjectLockSnapshotStandIn(factory, Object.freeze({
  generation: 0,
  projectId,
  revision: 4,
  pins,
}));
const owner = createCompletePublicationInventoryOwner(factory, manifest, evidence, snapshot, lock);
const created = performance.now(), reader = consumeCompletePublicationInventory(owner);
releaseConsumedPublicationInventory(reader);
const finished = performance.now(), after = process.memoryUsage();
process.stdout.write(JSON.stringify({
  coldCreateMs: created - started,
  consumeReleaseMs: finished - created,
  fullMs: finished - started,
  inventoryId: owner.inventoryId,
  ledger: inspectExperimentalInventoryLedger(factory),
  rssDelta: after.rss - before.rss,
  heapDelta: after.heapUsed - before.heapUsed,
  externalDelta: after.external - before.external,
  arrayBuffersDelta: after.arrayBuffers - before.arrayBuffers,
}));
