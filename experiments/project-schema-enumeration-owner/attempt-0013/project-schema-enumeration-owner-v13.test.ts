import assert from "node:assert/strict"; import test from "node:test";
import { enumerateProjectSchemaClosureV13 as run, hasProjectSchemaResourceV13 as has,
  inspectProjectSchemaEnumerationV13 as inspect, issueFixtureDomainOwnerV13 as issueDomain,
  issueFixtureRegistryOwnerV13 as registry, type Domain, type RawDocument } from "./project-schema-enumeration-owner-v13.ts";
const c = (v: unknown): string => v === null || typeof v !== "object" ? JSON.stringify(v) :
  Array.isArray(v) ? `[${v.map(c).join(",")}]` : `{${Object.keys(v as object).sort().map(k =>
    `${JSON.stringify(k)}:${c((v as Record<string, unknown>)[k])}`).join(",")}}`;
const doc = (d: Domain, payload?: unknown, change: Partial<RawDocument> = {}): RawDocument => {
  const id = { kind: d, value: `${d}-root` } as const; return { id, revision: 1, generation: 1,
    schemaId: `axiom.fixture.${d}`, schemaVersion: 1, canonicalBytes: new TextEncoder().encode(c(payload ??
      { blobUses: [], references: [], resources: [{ id, path: "/", role: "root" }] })), ...change }; };
const sharedRegistry = registry();
const domain = (project: string, value: Domain, revision: number,
  documents: RawDocument[]) => issueDomain(project, value, revision, documents, sharedRegistry);
const owners = (changes: Partial<Record<Domain, RawDocument[]>> = {}, project = "p") =>
  (["game", "scene", "asset", "data"] as const).map(d =>
    domain(project, d, 1, changes[d] ?? [doc(d)]));
const enumerate = (changes: Partial<Record<Domain, RawDocument[]>> = {}, project = "p") => {
  const o = owners(changes, project); return run(o[0]!, o[1]!, o[2]!, o[3]!, sharedRegistry); };
const root = (d: Domain, value = `${d}-root`) => ({ id: { kind: d, value }, path: "/", role: "root" });
test("M01 document placement", () => assert.throws(() =>
  domain("p", "asset", 1, [doc("asset", undefined, { id: { kind: "data", value: "x" } })]), /placement/));
test("M02 required root", () => assert.throws(() =>
  enumerate({ game: [doc("game", { blobUses: [], references: [], resources: [] })] }), /missing root/));
test("M03 duplicate documents", () => assert.throws(() =>
  domain("p", "game", 1, [doc("game"), doc("game")]), /duplicate document/));
test("M04 schema tuple digest", () => { const a = domain("p", "game", 1, [doc("game")]);
  const b = domain("p", "game", 1, [doc("game", undefined, { schemaVersion: 2 })]);
  assert.notEqual(a.indexDigest, b.indexDigest); });
test("M05 registry and criticality", () => { const o = owners(); assert.throws(() =>
  run(o[0]!, o[1]!, o[2]!, o[3]!, { digest: "x" }), /forged registry/);
  const result = enumerate({ scene: [doc("scene", undefined, { schemaVersion: 2 })] });
  assert.equal(inspect(result).findings[0]?.code, "opaque-optional-schema"); });
test("M06 nonnegative fences", () => assert.throws(() =>
  domain("p", "game", 1, [doc("game", undefined, { generation: -1 })]), /generation/));
test("M07 code-unit determinism", () => assert.equal(enumerate().digest, enumerate().digest));
test("M08 typed/raw collisions", () => { const p = { blobUses: [], references: [],
  resources: [root("game"), { id: { kind: "game", value: "game-root" }, path: "/x", role: "x" }] };
  assert.throws(() => enumerate({ game: [doc("game", p)] }), /typed collision/); });
test("M09 same-document source", () => { const p = { blobUses: [], resources: [root("game")],
  references: [{ source: { kind: "asset", value: "asset-root" }, target: { kind: "asset", value: "asset-root" },
    path: "/x", semantic: "x", policy: "required" }] }; assert.throws(() =>
  enumerate({ game: [doc("game", p)] }), /source ownership/); });
test("M10 missing policy", () => { const r = { source: { kind: "game", value: "game-root" },
  target: { kind: "asset", value: "missing" }, path: "/x", semantic: "x", policy: "optional" };
  const result = enumerate({ game: [doc("game", { blobUses: [], resources: [root("game")], references: [r] })] });
  assert.equal(result.clean, true); assert.equal(inspect(result).findings[0]?.code, "missing-optional-target"); });
test("M11 legal direction", () => { const r = { source: { kind: "asset", value: "asset-root" },
  target: { kind: "data", value: "x" }, path: "/x", semantic: "x", policy: "optional" };
  assert.throws(() => enumerate({ asset: [doc("asset", { blobUses: [], resources: [root("asset")],
    references: [r] })] }), /illegal direction/); });
test("M12 duplicate refs", () => { const r = { source: { kind: "game", value: "game-root" },
  target: { kind: "asset", value: "x" }, path: "/x", semantic: "x", policy: "optional" };
  assert.throws(() => enumerate({ game: [doc("game", { blobUses: [], resources: [root("game")],
    references: [r, { ...r, semantic: "y" }] })] }), /duplicate reference/); });
test("M13 duplicate blobs", () => { const b = { source: { kind: "game", value: "game-root" },
  sha256: "a".repeat(64), path: "/b", role: "source", mime: "image/png", provenancePolicy: "imported", policy: "required" };
  assert.throws(() => enumerate({ game: [doc("game", { references: [], resources: [root("game")],
    blobUses: [b, { ...b, policy: "optional" }] })] }), /duplicate blob/); });
test("M14 blob conflicts", () => { const b = { source: { kind: "game", value: "game-root" },
  sha256: "a".repeat(64), path: "/a", role: "source", mime: "image/png", provenancePolicy: "imported", policy: "required" };
  assert.throws(() => enumerate({ game: [doc("game", { references: [], resources: [root("game")],
    blobUses: [b, { ...b, path: "/b", mime: "image/jpeg" }] })] }), /constraint/); });
test("M15 valid blob source/digest", () => assert.throws(() => enumerate({ game: [doc("game", {
  references: [], resources: [root("game")], blobUses: [{ source: { kind: "game", value: "game-root" },
    sha256: "bad", path: "/b", role: "source", mime: "image/png", provenancePolicy: "imported", policy: "required" }] })] }), /digest/));
test("M16 frozen projection/lookup", () => { const e = enumerate(); const p = inspect(e);
  assert.ok(Object.isFrozen(p.resources[0])); assert.equal(has(e, { kind: "asset", value: "asset-root" }), true);
  const hostile = {} as Record<string, unknown>; Object.defineProperty(hostile, "kind", { get() { throw Error(); } });
  Object.defineProperty(hostile, "value", { value: "x" }); assert.throws(() => has(e, hostile as never), /accessor/); });
test("M17 limits", () => { const array: unknown[] = []; array.length = 100001;
  assert.throws(() => domain("p", "game", 1, array as RawDocument[]), /limit|accessor/); });
test("M04 M06 schema tuple and every fence subcase", () => {
  for (const change of [{ revision: -1 }, { generation: -1 }, { schemaVersion: -1 }]) {
    assert.throws(() => domain("p", "game", 1, [doc("game", undefined, change)]), /invalid/);
  }
});
test("M05 opaque bytes are retained without fixture parsing", async () => {
  const opaque = doc("scene", undefined, { schemaVersion: 2,
    canonicalBytes: new Uint8Array([0, 1, 2, 3]) });
  const result = enumerate({ scene: [opaque] });
  const module = await import("./project-schema-enumeration-owner-v13.ts");
  assert.deepEqual(module.copyOpaqueProjectDocumentBytesV13(result, opaque.id),
    new Uint8Array([0, 1, 2, 3]));
  assert.equal(inspect(result).documents.find((item) => item.id.kind === "scene")?.completeness,
    "opaque");
});
test("M07 semantic permutations preserve enumeration digest while payload index differs", () => {
  const a = { id: { kind: "game", value: "a" }, path: "/a", role: "child" };
  const b = { id: { kind: "game", value: "b" }, path: "/b", role: "child" };
  const one = domain("p", "game", 1, [doc("game", {
    blobUses: [], references: [], resources: [root("game"), a, b]
  })]);
  const two = domain("p", "game", 1, [doc("game", {
    blobUses: [], references: [], resources: [b, root("game"), a]
  })]);
  assert.notEqual(one.indexDigest, two.indexDigest);
  const first = enumerate({ game: [doc("game", {
    blobUses: [], references: [], resources: [root("game"), a, b]
  })] });
  const second = enumerate({ game: [doc("game", {
    blobUses: [], references: [], resources: [b, root("game"), a]
  })] });
  const firstDocument = inspect(first).documents.find((item) => item.id.kind === "game")!;
  const secondDocument = inspect(second).documents.find((item) => item.id.kind === "game")!;
  assert.equal(firstDocument.enumerationDigest, secondDocument.enumerationDigest);
});
test("M02 authentic root path and role are exact", () => {
  assert.throws(() => enumerate({ game: [doc("game", {
    blobUses: [], references: [], resources: [
      { id: { kind: "game", value: "game-root" }, path: "/wrong", role: "child" }
    ]
  })] }), /exactly one typed root/);
});
test("M08 cross-kind raw identity collision", () => {
  const game = doc("game", { blobUses: [], references: [], resources: [
    root("game"), { id: { kind: "game", value: "shared" }, path: "/x", role: "child" }
  ] });
  const asset = doc("asset", { blobUses: [], references: [], resources: [
    root("asset"), { id: { kind: "asset", value: "shared" }, path: "/x", role: "child" }
  ] });
  assert.throws(() => enumerate({ game: [game], asset: [asset] }), /raw collision/);
});
test("M09 M15 blob source ownership and provenance policy", () => {
  const blob = { source: { kind: "asset", value: "asset-root" },
    sha256: "a".repeat(64), path: "/b", role: "source", mime: "image/png",
    provenancePolicy: "imported", policy: "required" };
  assert.throws(() => enumerate({ game: [doc("game", {
    references: [], resources: [root("game")], blobUses: [blob]
  })] }), /blob source ownership/);
});
test("v13 opaque bytes reject SharedArrayBuffer and typed-array subclasses", () => {
  const opaque = doc("scene", undefined, { schemaVersion: 2 });
  if (typeof SharedArrayBuffer !== "undefined") {
    (opaque as { canonicalBytes: Uint8Array }).canonicalBytes =
      new Uint8Array(new SharedArrayBuffer(8));
    assert.throws(() => domain("p", "scene", 1, [opaque]), /opaque bytes invalid/);
  }
  class Bytes extends Uint8Array {}
  (opaque as { canonicalBytes: Uint8Array }).canonicalBytes = new Bytes(8);
  assert.throws(() => domain("p", "scene", 1, [opaque]), /opaque bytes invalid/);
});
test("v13 opaque ordering and payload digests bind domain index", () => {
  const a = doc("scene", undefined, { id: { kind: "scene", value: "scene-root" },
    schemaVersion: 2, canonicalBytes: new Uint8Array([1]) });
  const b = doc("scene", undefined, { id: { kind: "entity", value: "b" },
    schemaVersion: 2, canonicalBytes: new Uint8Array([2]) });
  assert.equal(domain("p", "scene", 1, [a, b]).indexDigest,
    domain("p", "scene", 1, [b, a]).indexDigest);
  const changed = doc("scene", undefined, { ...a, canonicalBytes: new Uint8Array([3]) });
  assert.notEqual(domain("p", "scene", 1, [a]).indexDigest,
    domain("p", "scene", 1, [changed]).indexDigest);
});
test("v13 provenance policy participates in digest constraints", () => {
  const base = { source: { kind: "game", value: "game-root" },
    sha256: "a".repeat(64), path: "/a", role: "source", mime: "image/png",
    provenancePolicy: "imported", policy: "required" };
  assert.throws(() => enumerate({ game: [doc("game", {
    references: [], resources: [root("game")], blobUses: [base,
      { ...base, path: "/b", provenancePolicy: "derived" }]
  })] }), /constraint/);
});
test("v13 known and opaque document identities collide globally", () => {
  const opaque = doc("scene", undefined, { id: { kind: "entity", value: "game-root" },
    schemaVersion: 2, canonicalBytes: new Uint8Array([1]) });
  assert.throws(() => enumerate({ scene: [doc("scene"), opaque] }), /global document ID collision/);
});
test("v13 opaque document kind must belong to its domain", () => {
  const opaque = doc("scene", undefined, { id: { kind: "asset", value: "wrong" },
    schemaVersion: 2, canonicalBytes: new Uint8Array([1]) });
  assert.throws(() => domain("p", "scene", 1, [opaque]), /document placement/);
});
test("v13 document raw IDs collide with non-root resources", () => {
  const game = doc("game", { blobUses: [], references: [], resources: [root("game"),
    { id: { kind: "game", value: "shared" }, path: "/child", role: "child" }] });
  const opaque = doc("scene", undefined, { id: { kind: "entity", value: "shared" },
    schemaVersion: 2, canonicalBytes: new Uint8Array([1]) });
  assert.throws(() => enumerate({ game: [game], scene: [doc("scene"), opaque] }),
    /document\/resource raw/);
});
test("v13 source fences change reference records and digest", () => {
  const reference = { source: { kind: "game", value: "game-root" },
    target: { kind: "asset", value: "asset-root" }, path: "/asset",
    semantic: "asset", policy: "required" };
  const payload = { blobUses: [], resources: [root("game")], references: [reference] };
  const first = enumerate({ game: [doc("game", payload, { generation: 1 })] });
  const second = enumerate({ game: [doc("game", payload, { generation: 2 })] });
  assert.notDeepEqual(inspect(first).references[0], inspect(second).references[0]);
  assert.notEqual(first.digest, second.digest);
});
test("v13 adorned domain arrays reject before reading elements", () => {
  const documents = [doc("game")] as RawDocument[] & { note?: string };
  documents.note = "adornment";
  assert.throws(() => domain("p", "game", 1, documents), /adorned array/);
});
test("v13 detached bytes and invalid Project IDs reject", () => {
  const detached = doc("scene", undefined, { schemaVersion: 2 });
  structuredClone(detached.canonicalBytes, { transfer: [detached.canonicalBytes.buffer] });
  assert.throws(() => domain("p", "scene", 1, [detached]), /detached|invalid/);
  assert.throws(() => owners({}, "bad project id with spaces"), /projectId invalid/);
  assert.throws(() => owners({}, "x".repeat(129)), /projectId invalid/);
});
test("v13 every domain requires a nonempty root inventory", () => {
  assert.throws(() => domain("p", "game", 1, []), /root inventory is empty/);
});
test("v13 attached zero-length opaque bytes are retained", async () => {
  const opaque = doc("scene", undefined, { schemaVersion: 2,
    canonicalBytes: new Uint8Array(0) });
  const result = enumerate({ scene: [opaque] });
  const module = await import("./project-schema-enumeration-owner-v13.ts");
  const copied = module.copyOpaqueProjectDocumentBytesV13(result, opaque.id);
  assert.equal(copied.byteLength, 0);
  assert.equal(inspect(result).findings[0]?.code, "opaque-optional-schema");
});
test("v13 missing-target findings bind complete source fences", () => {
  const reference = { source: { kind: "game", value: "game-root" },
    target: { kind: "asset", value: "missing" }, path: "/asset",
    semantic: "asset", policy: "optional" };
  const payload = { blobUses: [], resources: [root("game")], references: [reference] };
  const first = inspect(enumerate({ game: [doc("game", payload, { generation: 3 })] })).findings[0]!;
  const second = inspect(enumerate({ game: [doc("game", payload, { generation: 4 })] })).findings[0]!;
  assert.equal(first.generation, 3);
  assert.equal(first.schemaId, "axiom.fixture.game");
  assert.equal(first.schemaVersion, 1);
  assert.match(first.payloadDigest, /^[0-9a-f]{64}$/);
  assert.notDeepEqual(first, second);
});
test("v13 semantic ref/blob permutations preserve semantic but change exact index", () => {
  const refA = { source: { kind: "game", value: "game-root" },
    target: { kind: "asset", value: "asset-root" }, path: "/a",
    semantic: "asset", policy: "required" };
  const refB = { ...refA, path: "/b", semantic: "second" };
  const blobA = { source: refA.source, sha256: "a".repeat(64), path: "/blob/a",
    role: "source", mime: "image/png", provenancePolicy: "imported", policy: "required" };
  const blobB = { ...blobA, sha256: "b".repeat(64), path: "/blob/b" };
  const payload = (reverse: boolean) => ({ resources: [root("game")],
    references: reverse ? [refB, refA] : [refA, refB],
    blobUses: reverse ? [blobB, blobA] : [blobA, blobB] });
  const first = enumerate({ game: [doc("game", payload(false))] });
  const second = enumerate({ game: [doc("game", payload(true))] });
  assert.equal(first.semanticGraphDigest, second.semanticGraphDigest);
  assert.notEqual(first.digest, second.digest);
  assert.notEqual(owners({ game: [doc("game", payload(false))] })[0]!.indexDigest,
    owners({ game: [doc("game", payload(true))] })[0]!.indexDigest);
});
test("v13 requires exactly one typed domain root", () => {
  const noRoot = doc("game", { blobUses: [], references: [], resources: [
    { id: { kind: "game", value: "game-root" }, path: "/", role: "document" }
  ] });
  assert.throws(() => domain("p", "game", 1, [noRoot]), /exactly one typed root/);
  const second = doc("game", undefined, { id: { kind: "game", value: "game-two" } });
  const secondPayload = { blobUses: [], references: [], resources: [
    { id: { kind: "game", value: "game-two" }, path: "/", role: "root" }
  ] };
  (second as { canonicalBytes: Uint8Array }).canonicalBytes =
    new TextEncoder().encode(c(secondPayload));
  assert.throws(() => domain("p", "game", 1, [doc("game"), second]), /exactly one typed root/);
});
test("v13 resources expose complete source fences", () => {
  const resource = inspect(enumerate()).resources[0]!;
  assert.equal(resource.sourceRevision, 1);
  assert.equal(resource.sourceGeneration, 1);
  assert.equal(resource.sourceSchemaId.startsWith("axiom.fixture."), true);
  assert.equal(resource.sourceSchemaVersion, 1);
  assert.match(resource.sourcePayloadDigest, /^[0-9a-f]{64}$/);
});
test("v13 accepts RFC6901 multi-segment paths and rejects malformed escapes", () => {
  const reference = { source: { kind: "game", value: "game-root" },
    target: { kind: "asset", value: "asset-root" }, path: "/foo/bar~1baz/~0x",
    semantic: "asset", policy: "required" };
  assert.equal(enumerate({ game: [doc("game", {
    blobUses: [], resources: [root("game")], references: [reference]
  })] }).clean, true);
  assert.throws(() => enumerate({ game: [doc("game", {
    blobUses: [], resources: [root("game")], references: [{ ...reference, path: "/a/~2" }]
  })] }), /path invalid/);
});
test("v13 findings permutations preserve semantic graph but change exact closure", () => {
  const base = { source: { kind: "game", value: "game-root" },
    target: { kind: "asset", value: "missing-a" }, path: "/a",
    semantic: "asset", policy: "optional" };
  const other = { ...base, target: { kind: "asset", value: "missing-b" },
    path: "/b", semantic: "second" };
  const payload = (reverse: boolean) => ({ blobUses: [], resources: [root("game")],
    references: reverse ? [other, base] : [base, other] });
  const first = enumerate({ game: [doc("game", payload(false))] });
  const second = enumerate({ game: [doc("game", payload(true))] });
  assert.equal(first.semanticGraphDigest, second.semanticGraphDigest);
  assert.notEqual(first.exactClosureDigest, second.exactClosureDigest);
  assert.equal(first.digest, first.exactClosureDigest);
});
test("v13 registry root policy permits additional same-kind Asset documents", () => {
  const extra = doc("asset", { blobUses: [], references: [], resources: [
    { id: { kind: "asset", value: "asset-extra" }, path: "/", role: "document" }
  ] }, { id: { kind: "asset", value: "asset-extra" } });
  assert.equal(enumerate({ asset: [doc("asset"), extra] }).clean, true);
});
test("v13 pointer policy allows empty and rejects byte overflow controls and surrogates", () => {
  const base = { source: { kind: "game", value: "game-root" },
    target: { kind: "asset", value: "asset-root" }, semantic: "asset",
    policy: "required" };
  const withPath = (path: string) => doc("game", { blobUses: [], resources: [root("game")],
    references: [{ ...base, path }] });
  assert.equal(enumerate({ game: [withPath("")] }).clean, true);
  assert.throws(() => enumerate({ game: [withPath(`/x/${"é".repeat(260)}`)] }), /path invalid/);
  assert.throws(() => enumerate({ game: [withPath("/x/\u0001")] }), /path invalid/);
  assert.throws(() => enumerate({ game: [withPath("/x/\ud800")] }), /path invalid/);
});
test("v13 opaque exact fences do not contaminate semantic finding detail", () => {
  const variant = (change: Partial<RawDocument>) => enumerate({ scene: [doc("scene", undefined, {
    schemaVersion: 2, canonicalBytes: new Uint8Array([1]), ...change
  })] });
  const baseline = variant({ revision: 1, generation: 1 });
  for (const changed of [variant({ revision: 2 }), variant({ generation: 2 }),
    variant({ canonicalBytes: new Uint8Array([2]) })]) {
    assert.equal(baseline.semanticGraphDigest, changed.semanticGraphDigest);
    assert.notEqual(baseline.exactClosureDigest, changed.exactClosureDigest);
  }
  const finding = inspect(baseline).findings[0]!;
  assert.equal(finding.semanticDetail.includes("@1"), false);
  assert.equal(finding.detail.includes("@1"), true);
});
test("v13 opaque schema version changes semantic policy meaning", () => {
  const variant = (schemaVersion: number) => enumerate({ scene: [doc("scene", undefined, {
    schemaVersion, canonicalBytes: new Uint8Array([1])
  })] });
  assert.notEqual(variant(2).semanticGraphDigest, variant(3).semanticGraphDigest);
});
test("v13 pointers reject C1 bidi and non-NFC text", () => {
  const base = { source: { kind: "game", value: "game-root" },
    target: { kind: "asset", value: "asset-root" }, semantic: "asset",
    policy: "required" };
  const withPath = (path: string) => doc("game", { blobUses: [], resources: [root("game")],
    references: [{ ...base, path }] });
  for (const path of ["/x/\u0085", "/x/\u202e", "/x/e\u0301"]) {
    assert.throws(() => enumerate({ game: [withPath(path)] }), /path invalid/);
  }
  assert.equal(enumerate({ game: [withPath("/x/é")] }).clean, true);
});



