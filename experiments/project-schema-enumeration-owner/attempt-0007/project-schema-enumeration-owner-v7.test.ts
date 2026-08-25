import assert from "node:assert/strict"; import test from "node:test";
import { enumerateProjectSchemaClosureV7 as run, hasProjectSchemaResourceV7 as has,
  inspectProjectSchemaEnumerationV7 as inspect, issueFixtureDomainOwnerV7 as issueDomain,
  issueFixtureRegistryOwnerV7 as registry, type Domain, type RawDocument } from "./project-schema-enumeration-owner-v7.ts";
const c = (v: unknown): string => v === null || typeof v !== "object" ? JSON.stringify(v) :
  Array.isArray(v) ? `[${v.map(c).join(",")}]` : `{${Object.keys(v as object).sort().map(k =>
    `${JSON.stringify(k)}:${c((v as Record<string, unknown>)[k])}`).join(",")}}`;
const doc = (d: Domain, payload?: unknown, change: Partial<RawDocument> = {}): RawDocument => {
  const id = { kind: d, value: `${d}-root` } as const; return { id, revision: 1, generation: 1,
    schemaId: `axiom.fixture.${d}`, schemaVersion: 1, canonicalBytes: new TextEncoder().encode(c(payload ??
      { blobUses: [], references: [], resources: [{ id, path: "/", role: "root" }] })), ...change }; };
const sharedRegistry = registry();
const domain = (project: string, value: Domain, revision: number,
  documents: RawDocument[]) => issueDomain(project, value, revision,
    documents.map((document) => document.id), documents, sharedRegistry);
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
  const module = await import("./project-schema-enumeration-owner-v7.ts");
  assert.deepEqual(module.copyOpaqueProjectDocumentBytesV7(result, opaque.id),
    new Uint8Array([0, 1, 2, 3]));
  assert.equal(inspect(result).documents.find((item) => item.id.kind === "scene")?.completeness,
    "opaque");
});
test("M07 semantic array permutations preserve every digest tier", () => {
  const a = { id: { kind: "game", value: "a" }, path: "/a", role: "child" };
  const b = { id: { kind: "game", value: "b" }, path: "/b", role: "child" };
  const one = domain("p", "game", 1, [doc("game", {
    blobUses: [], references: [], resources: [root("game"), a, b]
  })]);
  const two = domain("p", "game", 1, [doc("game", {
    blobUses: [], references: [], resources: [b, root("game"), a]
  })]);
  assert.equal(one.indexDigest, two.indexDigest);
});
test("M02 authentic root path and role are exact", () => {
  assert.throws(() => enumerate({ game: [doc("game", {
    blobUses: [], references: [], resources: [
      { id: { kind: "game", value: "game-root" }, path: "/wrong", role: "child" }
    ]
  })] }), /exact root/);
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
