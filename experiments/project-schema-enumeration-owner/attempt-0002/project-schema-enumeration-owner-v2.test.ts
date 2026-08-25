import assert from "node:assert/strict";
import test from "node:test";
import { enumerateProjectSchemaClosureV2, inspectProjectSchemaEnumerationV2, issueFixtureDomainOwnerV2,
  issueFixtureRegistryOwnerV2, type Domain, type RawDocument } from "./project-schema-enumeration-owner-v2.ts";

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) =>
    `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
}
const encode = (value: unknown) => new TextEncoder().encode(canonical(value));
const root = (domain: Domain, value = `${domain}-root`) => ({ id: { kind: domain, value }, path: "/", role: "root" });
function document(domain: Domain, payload: unknown = { blobUses: [], references: [], resources: [root(domain)] },
  changes: Partial<RawDocument> = {}): RawDocument {
  return { id: { kind: domain, value: `${domain}-root` }, revision: 1, schemaId: `axiom.fixture.${domain}`,
    schemaVersion: 1, canonicalBytes: encode(payload), ...changes };
}
function set(changes: Partial<Record<Domain, readonly RawDocument[]>> = {}) {
  return (["game", "scene", "asset", "data"] as const).map((domain) =>
    issueFixtureDomainOwnerV2("p", domain, 1, changes[domain] ?? [document(domain)]));
}
function enumerate(input = set()) {
  return enumerateProjectSchemaClosureV2(input[0]!, input[1]!, input[2]!, input[3]!, issueFixtureRegistryOwnerV2());
}

test("registry owns unknown-version criticality and binds deterministic enumeration", () => {
  const input = set({ game: [document("game", undefined, { schemaVersion: 2 })],
    scene: [document("scene", undefined, { schemaVersion: 2 })] });
  const owner = enumerate(input); const view = inspectProjectSchemaEnumerationV2(owner);
  assert.equal(owner.clean, false);
  assert.deepEqual(view.findings.map((item) => item.code).sort(), ["opaque-optional-schema", "unknown-critical-schema"]);
  assert.throws(() => inspectProjectSchemaEnumerationV2(Object.freeze({ ...owner })), /forged/);
});

test("canonical bytes and accessor-bearing documents and IDs fail without getter invocation", () => {
  const noncanonical = document("game", undefined, { canonicalBytes: new TextEncoder().encode('{ "resources": [] }') });
  assert.throws(() => issueFixtureDomainOwnerV2("p", "game", 1, [noncanonical]), /not canonical/);
  let calls = 0; const hostile = { ...document("game") } as Record<string, unknown>;
  Object.defineProperty(hostile, "id", { get() { calls += 1; return { kind: "game", value: "x" }; } });
  assert.throws(() => issueFixtureDomainOwnerV2("p", "game", 1, [hostile as RawDocument]), /data property/);
  assert.equal(calls, 0);
  const hostileId = {} as Record<string, unknown>;
  Object.defineProperty(hostileId, "kind", { get() { calls += 1; return "game"; } });
  Object.defineProperty(hostileId, "value", { value: "x" });
  assert.throws(() => issueFixtureDomainOwnerV2("p", "game", 1,
    [document("game", undefined, { id: hostileId as never })]), /data property/);
  assert.equal(calls, 0);
});

test("every known document requires its root and sources owned by that document", () => {
  assert.throws(() => enumerate(set({ game: [document("game", { resources: [], references: [], blobUses: [] })] })), /missing document root/);
  const payload = { resources: [root("game")], references: [{ source: { kind: "asset", value: "asset-root" },
    target: { kind: "asset", value: "asset-root" }, path: "/x", semantic: "x", policy: "required" }], blobUses: [] };
  assert.throws(() => enumerate(set({ game: [document("game", payload)] })), /source not owned/);
});

test("direction derives from owning domain, and typed/raw IDs are globally unique", () => {
  const assetPayload = { resources: [root("asset"), { id: { kind: "game", value: "forged-game" }, path: "/x", role: "x" }],
    references: [{ source: { kind: "game", value: "forged-game" }, target: { kind: "data", value: "data-root" },
      path: "/bad", semantic: "bad", policy: "required" }], blobUses: [] };
  const result = enumerate(set({ asset: [document("asset", assetPayload)] }));
  assert.ok(inspectProjectSchemaEnumerationV2(result).findings.some((item) => item.code === "illegal-direction"));
  const collision = { resources: [root("game"), { id: { kind: "asset", value: "game-root" }, path: "/x", role: "x" }], references: [], blobUses: [] };
  assert.throws(() => enumerate(set({ game: [document("game", collision)] })), /duplicate raw ID/);
  const duplicateTyped = { resources: [root("game"), root("game")], references: [], blobUses: [] };
  assert.throws(() => enumerate(set({ game: [document("game", duplicateTyped)] })), /duplicate typed ID/);
});

test("duplicate records and conflicting blob constraints fail", () => {
  const reference = { source: { kind: "game", value: "game-root" }, target: { kind: "asset", value: "asset-root" },
    path: "/asset", semantic: "asset", policy: "required" };
  assert.throws(() => enumerate(set({ game: [document("game", {
    resources: [root("game")], references: [reference, reference], blobUses: []
  })] })), /duplicate reference/);
  const blob = { source: { kind: "game", value: "game-root" }, sha256: "a".repeat(64), path: "/blob",
    role: "source", mime: "image/png", policy: "required" };
  assert.throws(() => enumerate(set({ game: [document("game", {
    resources: [root("game")], references: [], blobUses: [blob, blob]
  })] })), /duplicate blob use/);
  assert.throws(() => enumerate(set({ game: [document("game", { resources: [root("game")], references: [],
    blobUses: [blob, { ...blob, path: "/other", mime: "image/jpeg" }] })] })), /conflicting blob constraints/);
});

test("aggregate document limit fails before enumeration", () => {
  const documents = Array.from({ length: 4097 }, (_, index) => document("game", undefined,
    { id: { kind: "game", value: `game-${index}` } }));
  assert.throws(() => issueFixtureDomainOwnerV2("p", "game", 1, documents), /document limit/);
});
