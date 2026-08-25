import assert from "node:assert/strict";
import test from "node:test";
import { enumerateProjectSchemaClosureV3, hasProjectSchemaResourceV3, issueFixtureDomainOwnerV3,
  issueFixtureRegistryOwnerV3, type Domain, type RawDocument } from "./project-schema-enumeration-owner-v3.ts";
const canonical = (value: unknown): string => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) =>
    `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
};
const doc = (domain: Domain, payload?: unknown): RawDocument => ({
  id: { kind: domain, value: `${domain}-root` }, revision: 1,
  schemaId: `axiom.fixture.${domain}`, schemaVersion: 1,
  canonicalBytes: new TextEncoder().encode(canonical(payload ?? {
    blobUses: [], references: [], resources: [
      { id: { kind: domain, value: `${domain}-root` }, path: "/", role: "root" }
    ]
  }))
});
const enumerate = (changes: Partial<Record<Domain, RawDocument>> = {}) => {
  const owners = (["game", "scene", "asset", "data"] as const).map((domain) =>
    issueFixtureDomainOwnerV3("p", domain, 1, [changes[domain] ?? doc(domain)]));
  return enumerateProjectSchemaClosureV3(
    owners[0]!, owners[1]!, owners[2]!, owners[3]!, issueFixtureRegistryOwnerV3());
};
test("rejects cross-domain resource kinds and strict fields", () => {
  assert.throws(() => enumerate({ asset: doc("asset", {
    blobUses: [], references: [], resources: [
      { id: { kind: "game", value: "asset-root" }, path: "/", role: "root" }
    ]
  }) }), /resource kind/);
  assert.throws(() => enumerate({ game: doc("game", {
    blobUses: [], references: [], resources: [
      { id: { kind: "game", value: "game-root" }, path: "/", role: 3 }
    ]
  }) }), /role invalid/);
});
test("rejects semantic duplicates despite ancillary differences", () => {
  const root = { id: { kind: "game", value: "game-root" }, path: "/", role: "root" };
  const ref = { source: root.id, target: { kind: "asset", value: "asset-root" }, path: "/x", semantic: "first", policy: "required" };
  assert.throws(() => enumerate({ game: doc("game", {
    blobUses: [], resources: [root],
    references: [ref, { ...ref, semantic: "second", policy: "optional" }]
  }) }), /semantic duplicate reference/);
  const blob = { source: root.id, sha256: "a".repeat(64), path: "/b", role: "source", mime: "image/png", policy: "required" };
  assert.throws(() => enumerate({ game: doc("game", {
    references: [], resources: [root], blobUses: [blob, { ...blob, role: "derived" }]
  }) }), /semantic duplicate blob/);
});
test("uses target resource owner domain and retains nominal O(1) lookup", () => {
  const owner = enumerate();
  assert.equal(hasProjectSchemaResourceV3(owner, { kind: "asset", value: "asset-root" }), true);
  assert.throws(() => hasProjectSchemaResourceV3(
    Object.freeze({ ...owner }), { kind: "asset", value: "asset-root" }), /forged/);
});
test("rejects symbols, accessors, shared bytes, and mutation aliases", () => {
  const symbolic = doc("game") as RawDocument & Record<PropertyKey, unknown>;
  symbolic[Symbol("x")] = 1;
  assert.throws(() => issueFixtureDomainOwnerV3("p", "game", 1, [symbolic]), /symbols/);
  if (typeof SharedArrayBuffer !== "undefined") {
    const bad = doc("game");
    Object.defineProperty(bad, "canonicalBytes", {
      value: new Uint8Array(new SharedArrayBuffer(8))
    });
    assert.throws(() => issueFixtureDomainOwnerV3("p", "game", 1, [bad]), /authority/);
  }
});
