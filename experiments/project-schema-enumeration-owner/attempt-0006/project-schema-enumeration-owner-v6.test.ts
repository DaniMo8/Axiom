import assert from "node:assert/strict"; import test from "node:test";
import { enumerateProjectSchemaClosureV6 as run, hasProjectSchemaResourceV6 as has,
  inspectProjectSchemaEnumerationV6 as inspect, issueFixtureDomainOwnerV6 as domain,
  issueFixtureRegistryOwnerV6 as registry, type Domain, type RawDocument } from "./project-schema-enumeration-owner-v6.ts";
const c = (v: unknown): string => v === null || typeof v !== "object" ? JSON.stringify(v) :
  Array.isArray(v) ? `[${v.map(c).join(",")}]` : `{${Object.keys(v as object).sort().map(k =>
    `${JSON.stringify(k)}:${c((v as Record<string, unknown>)[k])}`).join(",")}}`;
const doc = (d: Domain, payload?: unknown, change: Partial<RawDocument> = {}): RawDocument => {
  const id = { kind: d, value: `${d}-root` } as const; return { id, revision: 1, generation: 1,
    schemaId: `axiom.fixture.${d}`, schemaVersion: 1, canonicalBytes: new TextEncoder().encode(c(payload ??
      { blobUses: [], references: [], resources: [{ id, path: "/", role: "root" }] })), ...change }; };
const owners = (changes: Partial<Record<Domain, RawDocument[]>> = {}, project = "p") =>
  (["game", "scene", "asset", "data"] as const).map(d => domain(project, d, 1, changes[d] ?? [doc(d)]));
const enumerate = (changes: Partial<Record<Domain, RawDocument[]>> = {}, project = "p") => {
  const o = owners(changes, project); return run(o[0]!, o[1]!, o[2]!, o[3]!, registry()); };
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
  sha256: "a".repeat(64), path: "/b", role: "source", mime: "image/png", policy: "required" };
  assert.throws(() => enumerate({ game: [doc("game", { references: [], resources: [root("game")],
    blobUses: [b, { ...b, policy: "optional" }] })] }), /duplicate blob/); });
test("M14 blob conflicts", () => { const b = { source: { kind: "game", value: "game-root" },
  sha256: "a".repeat(64), path: "/a", role: "source", mime: "image/png", policy: "required" };
  assert.throws(() => enumerate({ game: [doc("game", { references: [], resources: [root("game")],
    blobUses: [b, { ...b, path: "/b", mime: "image/jpeg" }] })] }), /constraint/); });
test("M15 valid blob source/digest", () => assert.throws(() => enumerate({ game: [doc("game", {
  references: [], resources: [root("game")], blobUses: [{ source: { kind: "game", value: "game-root" },
    sha256: "bad", path: "/b", role: "source", mime: "image/png", policy: "required" }] })] }), /digest/));
test("M16 frozen projection/lookup", () => { const e = enumerate(); const p = inspect(e);
  assert.ok(Object.isFrozen(p.resources[0])); assert.equal(has(e, { kind: "asset", value: "asset-root" }), true);
  const hostile = {} as Record<string, unknown>; Object.defineProperty(hostile, "kind", { get() { throw Error(); } });
  Object.defineProperty(hostile, "value", { value: "x" }); assert.throws(() => has(e, hostile as never), /accessor/); });
test("M17 limits", () => { const array: unknown[] = []; array.length = 100001;
  assert.throws(() => domain("p", "game", 1, array as RawDocument[]), /limit|accessor/); });
