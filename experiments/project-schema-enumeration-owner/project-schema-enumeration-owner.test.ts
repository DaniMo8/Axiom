import assert from "node:assert/strict";
import test from "node:test";
import { enumerateProjectSchemaClosure, inspectProjectSchemaEnumeration,
  issueFixtureDomainOwner, issueFixtureRegistryOwner, type Domain, type RawDocument } from "./project-schema-enumeration-owner.ts";

const encoder = new TextEncoder();
const empty = { resources: [], references: [], blobUses: [] };
function doc(domain: Domain, overrides: Partial<RawDocument> = {}, payload: unknown = empty): RawDocument {
  return { id: { kind: domain, value: `${domain}-root` }, revision: 1,
    schemaId: `axiom.fixture.${domain}`, schemaVersion: 1, critical: true,
    canonicalBytes: encoder.encode(JSON.stringify(payload)), ...overrides } as RawDocument;
}
function owners(overrides: Partial<Record<Domain, readonly RawDocument[]>> = {}) {
  return (["game", "scene", "asset", "data"] as const).map((domain) =>
    issueFixtureDomainOwner("project-1", domain, 1, overrides[domain] ?? [doc(domain)]));
}

test("canonical enumeration is nominal, deterministic, and owns all record classes", () => {
  const payload = { resources: [{ id: { kind: "game", value: "game-resource" }, fieldPath: "/", role: "root" }],
    references: [{ source: { kind: "game", value: "game-resource" }, target: { kind: "asset", value: "missing" },
      fieldPath: "/asset", semantic: "art", policy: "optional" }],
    blobUses: [{ source: { kind: "game", value: "game-resource" }, sha256: "a".repeat(64), fieldPath: "/blob",
      role: "source", mimeConstraint: "application/octet-stream", policy: "required" }] };
  const first = owners({ game: [doc("game", {}, payload)] });
  const second = owners({ game: [doc("game", {}, payload)] });
  const registry = issueFixtureRegistryOwner();
  const a = enumerateProjectSchemaClosure(first[0]!, first[1]!, first[2]!, first[3]!, registry);
  const b = enumerateProjectSchemaClosure(second[0]!, second[1]!, second[2]!, second[3]!, registry);
  assert.equal(a.enumerationDigest, b.enumerationDigest);
  assert.equal(a.clean, true);
  const view = inspectProjectSchemaEnumeration(a);
  assert.equal(view.resources.length, 1);
  assert.equal(view.references.length, 1);
  assert.equal(view.blobUses.length, 1);
  assert.equal(view.findings[0]?.code, "missing-optional-target");
  assert.throws(() => inspectProjectSchemaEnumeration(Object.freeze({ ...a })), /not authentic/);
});

test("global raw IDs collide across kinds and illegal/missing required targets block", () => {
  const resource = (kind: "game" | "asset", value: string) => ({ id: { kind, value }, fieldPath: "/", role: "root" });
  const collision = owners({ game: [doc("game", {}, { ...empty, resources: [resource("game", "same")] })],
    asset: [doc("asset", {}, { ...empty, resources: [resource("asset", "same")] })] });
  assert.throws(() => enumerateProjectSchemaClosure(
    collision[0]!, collision[1]!, collision[2]!, collision[3]!, issueFixtureRegistryOwner()
  ), /duplicate raw ID/);
  const bad = owners({ asset: [doc("asset", {}, { ...empty, resources: [resource("asset", "source")], references: [
    { source: { kind: "asset", value: "source" }, target: { kind: "scene", value: "no-scene" },
      fieldPath: "/bad", semantic: "bad", policy: "required" }] })] });
  const result = enumerateProjectSchemaClosure(bad[0]!, bad[1]!, bad[2]!, bad[3]!, issueFixtureRegistryOwner());
  assert.equal(result.clean, false);
  assert.deepEqual(inspectProjectSchemaEnumeration(result).findings.map((finding) => finding.code),
    ["illegal-direction", "missing-required-target"]);
});

test("unknown critical and optional schemas are distinct honest blockers", () => {
  const result = owners({ game: [doc("game", { schemaVersion: 2, critical: true })],
    scene: [doc("scene", { schemaVersion: 2, critical: false })] });
  const owner = enumerateProjectSchemaClosure(result[0]!, result[1]!, result[2]!, result[3]!, issueFixtureRegistryOwner());
  assert.equal(owner.clean, false);
  assert.deepEqual(inspectProjectSchemaEnumeration(owner).findings.map((finding) => finding.code).sort(),
    ["opaque-optional-schema", "unknown-critical-schema"]);
});

test("raw document arrays reject accessors without invoking them", () => {
  let calls = 0;
  const hostile: RawDocument[] = [];
  Object.defineProperty(hostile, "0", { enumerable: true, configurable: true, get() { calls += 1; return doc("game"); } });
  hostile.length = 1;
  assert.throws(() => issueFixtureDomainOwner("project-1", "game", 1, hostile), /dense data property/);
  assert.equal(calls, 0);
});

test("forged registry/domain owners and mismatched projects fail", () => {
  const valid = owners();
  assert.throws(() => enumerateProjectSchemaClosure(valid[0]!, valid[1]!, valid[2]!, valid[3]!,
    Object.freeze({ registryDigest: "a".repeat(64) })), /not authentic/);
  const foreign = issueFixtureDomainOwner("project-2", "data", 1, [doc("data")]);
  assert.throws(() => enumerateProjectSchemaClosure(valid[0]!, valid[1]!, valid[2]!, foreign,
    issueFixtureRegistryOwner()), /Project IDs differ/);
});
