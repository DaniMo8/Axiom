import assert from "node:assert/strict";
import { hash } from "node:crypto";
import test from "node:test";
import {
  advanceExperimentalFactoryGeneration,
  consumeCompletePublicationInventory,
  copyImmutablePublicationLease,
  createCompletePublicationInventoryOwner,
  createExperimentalAuthorityStandInFactory,
  inspectExperimentalInventoryLedger,
  issueExperimentalEvidenceStandIn,
  issueExperimentalManifestStandIn,
  issueExperimentalProjectLockSnapshotStandIn,
  issueExperimentalPublicationSnapshotStandIn,
  releaseConsumedPublicationInventory,
} from "../src/tooling/complete-publication-inventory-owner.ts";

const enc = new TextEncoder();
const sha = (bytes: Uint8Array) => hash("sha256", bytes, "hex");
const factoryId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const releaseSetId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
const projectId = "019c5d94-8663-7c34-8b45-5508b52c67ec";

const file = (path: string) => {
  const bytes = enc.encode(path);
  return Object.freeze({ path, sha256: sha(bytes), bytes });
};

function raw() {
  const releases = Object.freeze([
    Object.freeze({
      contractId: "AX-AST-135",
      releaseId: releaseSetId,
      files: Object.freeze([file("dist/a"), file("dist/shared")]),
    }),
    Object.freeze({
      contractId: "AX-AST-136",
      releaseId: releaseSetId,
      files: Object.freeze([file("dist/b")]),
    }),
  ]);
  const evidence = Object.freeze(releases.map((release) => Object.freeze({
    contractId: release.contractId,
    releaseId: release.releaseId,
    evidenceSha256: sha(enc.encode(release.contractId)),
  })));
  const files = Object.freeze(releases.flatMap((release) => release.files.map((entry) => Object.freeze({
    path: entry.path,
    sha256: entry.sha256,
    length: entry.bytes.length,
  }))));
  const members = Object.freeze(releases.map((release) => release.contractId));
  const pins = Object.freeze(evidence.map((entry) => Object.freeze({
    contractId: entry.contractId,
    evidenceSha256: entry.evidenceSha256,
  })));
  return { releases, evidence, files, members, pins };
}

function setup(factory = createExperimentalAuthorityStandInFactory(factoryId)) {
  const input = raw();
  const manifest = issueExperimentalManifestStandIn(factory, Object.freeze({
    generation: 0,
    releases: input.releases,
  }));
  const evidence = issueExperimentalEvidenceStandIn(factory, Object.freeze({
    generation: 0,
    releases: input.evidence,
  }));
  const snapshot = issueExperimentalPublicationSnapshotStandIn(factory, Object.freeze({
    generation: 0,
    releaseSetId,
    members: input.members,
    files: input.files,
  }));
  const lock = issueExperimentalProjectLockSnapshotStandIn(factory, Object.freeze({
    generation: 0,
    projectId,
    revision: 4,
    pins: input.pins,
  }));
  return { factory, manifest, evidence, snapshot, lock };
}

test("factory owner copies immutable leases and releases ledger exactly once", () => {
  const input = setup();
  const owner = createCompletePublicationInventoryOwner(
    input.factory,
    input.manifest,
    input.evidence,
    input.snapshot,
    input.lock,
  );
  const reader = consumeCompletePublicationInventory(owner);
  const bytes = copyImmutablePublicationLease(reader, 0, 0);
  assert.equal(new TextDecoder().decode(bytes), "dist/a");
  bytes[0] ^= 1;
  assert.equal(
    new TextDecoder().decode(copyImmutablePublicationLease(reader, 0, 0)),
    "dist/a",
  );
  assert.throws(() => consumeCompletePublicationInventory(owner), /consumed/u);
  releaseConsumedPublicationInventory(reader);
  assert.deepEqual(inspectExperimentalInventoryLedger(input.factory), {
    generation: 0,
    leases: 0,
    leasedBytes: 0,
    owners: 0,
    readers: 0,
    releasedBytes: 23,
  });
  assert.throws(() => releaseConsumedPublicationInventory(reader), /released/u);
});

test("forgery, Proxy, replay, mixed factory, and stale generation reject", () => {
  const input = setup();
  const foreign = { ...input.manifest };
  const other = createExperimentalAuthorityStandInFactory(
    "019c5d94-8664-7c34-8b45-5508b52c67ec",
  );
  const mixed = setup(other);
  assert.throws(() => createCompletePublicationInventoryOwner(
    input.factory,
    foreign as never,
    input.evidence,
    input.snapshot,
    input.lock,
  ), /foreign/u);
  assert.throws(() => createCompletePublicationInventoryOwner(
    input.factory,
    input.manifest,
    mixed.evidence,
    input.snapshot,
    input.lock,
  ), /mixed/u);
  let traps = 0;
  const proxy = new Proxy({}, {
    get() { traps++; throw new Error("trap"); },
    getOwnPropertyDescriptor() { traps++; throw new Error("trap"); },
  });
  assert.throws(() => consumeCompletePublicationInventory(proxy as never), /foreign/u);
  assert.equal(traps, 0);
  advanceExperimentalFactoryGeneration(input.factory, 0);
  assert.throws(() => createCompletePublicationInventoryOwner(
    input.factory,
    input.manifest,
    input.evidence,
    input.snapshot,
    input.lock,
  ), /stale/u);
});

test("partial, conflicting, and over-limit inventories reject", () => {
  const input = setup();
  const values = raw();
  const partial = issueExperimentalEvidenceStandIn(input.factory, Object.freeze({
    generation: 0,
    releases: Object.freeze([values.evidence[0]]),
  }));
  assert.throws(() => createCompletePublicationInventoryOwner(
    input.factory,
    input.manifest,
    partial,
    input.snapshot,
    input.lock,
  ), /partial/u);
  const badFiles = Object.freeze(values.files.map((entry, index) => index
    ? entry
    : Object.freeze({ ...entry, sha256: "f".repeat(64) })));
  const bad = issueExperimentalPublicationSnapshotStandIn(input.factory, Object.freeze({
    generation: 0,
    releaseSetId,
    members: values.members,
    files: badFiles,
  }));
  assert.throws(() => createCompletePublicationInventoryOwner(
    input.factory,
    input.manifest,
    input.evidence,
    bad,
    input.lock,
  ), /incomplete/u);
  const rows = Object.freeze(Array.from({ length: 257 }, (_, index) => Object.freeze({
    contractId: `AX-AAA-${String(index).padStart(3, "0")}`,
    releaseId: releaseSetId,
    files: Object.freeze([file(`x/${index}`)]),
  })));
  assert.throws(() => issueExperimentalManifestStandIn(input.factory, Object.freeze({
    generation: 0,
    releases: rows,
  })), /count/u);
});
