import assert from "node:assert/strict";
import { hash } from "node:crypto";
import test from "node:test";
import {
  abandonCompleteInventory, advanceExperimentalGeneration, consumeCompleteInventory,
  copyLease, createCompleteInventory, createExperimentalFactory, inspectLedger,
  issueExperimentalEvidence, issueExperimentalManifest, issueExperimentalProjectLock,
  issueExperimentalSnapshot, readCompleteInventory, readProjectLock,
  releaseConsumedInventory, teardownExperimentalAuthority,
} from "../src/complete-publication-inventory-owner.ts";

const enc = new TextEncoder();
const digest = (bytes: Uint8Array) => hash("sha256", bytes, "hex");
const factoryId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const releaseSetId = "019c5d94-8662-7c34-8b45-5508b52c67ec";
const projectId = "019c5d94-8663-7c34-8b45-5508b52c67ec";
const releaseA = "019c5d94-8664-7c34-8b45-5508b52c67ec";
const releaseB = "019c5d94-8665-7c34-8b45-5508b52c67ec";
const file = (path: string) => { const bytes = enc.encode(path); return Object.freeze({ path, sha256: digest(bytes), bytes
}); };

function values() {
  const releases = Object.freeze([
    Object.freeze({ contractId: "AX-AST-135", releaseId: releaseA, files: Object.freeze([file("dist/a"), file("dist/b")])
}),
    Object.freeze({ contractId: "AX-AST-136", releaseId: releaseB, files: Object.freeze([file("dist/c")]) }),
  ]);
  const evidence = Object.freeze(releases.map((r) => Object.freeze({ contractId: r.contractId, releaseId: r.releaseId, evidenceSha256:
digest(enc.encode(r.releaseId)) })));
  const members = Object.freeze(releases.map(({ contractId, releaseId }) => Object.freeze({ contractId, releaseId })));
  const files = Object.freeze(releases.flatMap((r) => r.files.map((f) => Object.freeze({ path: f.path, sha256: f.sha256,
length: f.bytes.length }))));
  return { releases, evidence, members, files };
}
function setup() {
  const factory = createExperimentalFactory(factoryId), v = values();
  return {
    factory,
    manifest: issueExperimentalManifest(factory, 0, v.releases),
    evidence: issueExperimentalEvidence(factory, 0, v.evidence),
    snapshot: issueExperimentalSnapshot(factory, 0, releaseSetId, v.members, v.files),
    lock: issueExperimentalProjectLock(factory, 0, projectId, 7, v.evidence),
  };
}

test("atomic subordinate consumption rejects replay and complete readers settle exactly", () => {
  const x = setup();
  const owner = createCompleteInventory(x.factory, x.manifest, x.evidence, x.snapshot, x.lock);
  assert.throws(() => createCompleteInventory(x.factory, x.manifest, x.evidence, x.snapshot, x.lock), /consumed/u);
  const { reader, projectLock } = consumeCompleteInventory(owner);
  const metadata = readCompleteInventory(reader);
  assert.deepEqual(metadata.releases.map((r) => [r.contractId, r.releaseId, r.evidenceSha256, r.files.map((f) => [f.path,
f.sha256, f.length])]), [
    ["AX-AST-135", releaseA, digest(enc.encode(releaseA)), [["dist/a", digest(enc.encode("dist/a")), 6], ["dist/b", digest(enc.encode("dist/b")),
6]]],
    ["AX-AST-136", releaseB, digest(enc.encode(releaseB)), [["dist/c", digest(enc.encode("dist/c")), 6]]],
  ]);
  assert.deepEqual(readProjectLock(projectLock), { projectId, revision: 7, releases: [
    { contractId: "AX-AST-135", releaseId: releaseA, evidenceSha256: digest(enc.encode(releaseA)) },
    { contractId: "AX-AST-136", releaseId: releaseB, evidenceSha256: digest(enc.encode(releaseB)) },
  ] });
  const bytes = copyLease(reader, 0, 0); bytes[0] ^= 1; assert.equal(new TextDecoder().decode(copyLease(reader, 0, 0)),
"dist/a");
  assert.throws(() => advanceExperimentalGeneration(x.factory, 0), /live authority/u);
  releaseConsumedInventory(reader, projectLock);
  assert.deepEqual(inspectLedger(x.factory), { generation: 0, leases: 0, leasedBytes: 0, owners: 0, readers: 0, lockReaders:
0, releasedBytes: 18 });
  assert.throws(() => releaseConsumedInventory(reader, projectLock), /released/u);
  assert.equal(advanceExperimentalGeneration(x.factory, 0), 1);
});

test("abandonment and explicit subordinate teardown settle without underflow", () => {
  const x = setup(); const owner = createCompleteInventory(x.factory, x.manifest, x.evidence, x.snapshot, x.lock);
  abandonCompleteInventory(owner);
  assert.deepEqual(inspectLedger(x.factory), { generation: 0, leases: 0, leasedBytes: 0, owners: 0, readers: 0, lockReaders:
0, releasedBytes: 18 });
  assert.throws(() => abandonCompleteInventory(owner), /released/u);

  const y = setup(); teardownExperimentalAuthority(y.evidence); teardownExperimentalAuthority(y.snapshot); teardownExperimentalAuthority(y.lock);
teardownExperimentalAuthority(y.manifest);
  assert.deepEqual(inspectLedger(y.factory), { generation: 0, leases: 0, leasedBytes: 0, owners: 0, readers: 0, lockReaders:
0, releasedBytes: 18 });
  assert.throws(() => teardownExperimentalAuthority(y.manifest), /released/u);
});

test("failure is retryable and rejects order, duplicate conflicts, and hostile portable paths", () => {
  const x = setup(); const v = values();
  const wrong = issueExperimentalSnapshot(x.factory, 0, releaseSetId, v.members, Object.freeze(v.files.map((f, i) => i ?
f : Object.freeze({ ...f, sha256: "f".repeat(64) }))));
  assert.throws(() => createCompleteInventory(x.factory, x.manifest, x.evidence, wrong, x.lock), /incomplete/u);
  // Atomic validation failure did not consume the valid subordinates.
  teardownExperimentalAuthority(wrong);
  const owner = createCompleteInventory(x.factory, x.manifest, x.evidence, x.snapshot, x.lock); abandonCompleteInventory(owner);

  for (const badPath of ["dist/../x", "dist/CON", "dist/end.", "dist/end ", "dist/\u202etxt", "dist/e\u0301"] ) {
    const factory = createExperimentalFactory("019c5d94-8670-7c34-8b45-5508b52c67ec");
    assert.throws(() => issueExperimentalManifest(factory, 0, Object.freeze([Object.freeze({ contractId: "AX-AST-135", releaseId:
releaseA, files: Object.freeze([file(badPath)]) })])), /portable path/u);
  }
  const factory = createExperimentalFactory("019c5d94-8671-7c34-8b45-5508b52c67ec");
  assert.throws(() => issueExperimentalManifest(factory, 0, Object.freeze([Object.freeze({ contractId: "AX-AST-135", releaseId:
releaseA, files: Object.freeze([file("dist/a"), file("dist/a")]) })])), /duplicate/u);
  assert.throws(() => issueExperimentalManifest(factory, 0, Object.freeze([Object.freeze({ contractId: "AX-AST-135", releaseId:
releaseA, files: Object.freeze([file("dist/z"), file("dist/a")]) })])), /order/u);
  assert.deepEqual(inspectLedger(factory), { generation: 0, leases: 0, leasedBytes: 0, owners: 0, readers: 0, lockReaders:
0, releasedBytes: 0 });
});

test("nominal tokens reject forgery, mixing, and mismatched reader pairs without traps", () => {
  const x = setup(), y = setup();
  assert.throws(() => createCompleteInventory(x.factory, { ...x.manifest }, x.evidence, x.snapshot, x.lock), /foreign/u);
  assert.throws(() => createCompleteInventory(x.factory, x.manifest, y.evidence, x.snapshot, x.lock), /foreign/u);
  const a = consumeCompleteInventory(createCompleteInventory(x.factory, x.manifest, x.evidence, x.snapshot, x.lock));
  const b = consumeCompleteInventory(createCompleteInventory(y.factory, y.manifest, y.evidence, y.snapshot, y.lock));
  assert.throws(() => releaseConsumedInventory(a.reader, b.projectLock), /mixed/u);
  releaseConsumedInventory(a.reader, a.projectLock); releaseConsumedInventory(b.reader, b.projectLock);
});
