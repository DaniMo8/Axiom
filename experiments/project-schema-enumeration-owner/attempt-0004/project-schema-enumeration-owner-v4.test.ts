import assert from "node:assert/strict";
import test from "node:test";
import { enumerateProjectSchemaClosureV4, inspectProjectSchemaEnumerationV4,
  issueFixtureDomainOwnerV4, issueFixtureRegistryOwnerV4,
  type Domain, type RawDocument } from "./project-schema-enumeration-owner-v4.ts";

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) =>
    `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
}
function doc(domain: Domain, payload?: unknown): RawDocument {
  return { id: { kind: domain, value: `${domain}-root` }, revision: 1,
    schemaId: `axiom.fixture.${domain}`, schemaVersion: 1,
    canonicalBytes: new TextEncoder().encode(canonical(payload ?? {
      blobUses: [], references: [], resources: [
        { id: { kind: domain, value: `${domain}-root` }, path: "/", role: "root" }
      ]
    })) };
}
function owners(changes: Partial<Record<Domain, RawDocument>> = {}) {
  return (["game", "scene", "asset", "data"] as const).map((domain) =>
    issueFixtureDomainOwnerV4("p", domain, 1, [changes[domain] ?? doc(domain)]));
}
test("declared missing target kind enforces direction matrix", () => {
  const root = { id: { kind: "asset", value: "asset-root" }, path: "/", role: "root" };
  const asset = doc("asset", { blobUses: [], resources: [root], references: [{
    source: root.id, target: { kind: "data", value: "missing-data" },
    path: "/bad", semantic: "bad", policy: "optional"
  }] });
  const input = owners({ asset });
  assert.throws(() => enumerateProjectSchemaClosureV4(
    input[0]!, input[1]!, input[2]!, input[3]!, issueFixtureRegistryOwnerV4()
  ), /illegal declared target direction/);
});
test("actual forbidden target direction is rejected", () => {
  const root = { id: { kind: "asset", value: "asset-root" }, path: "/", role: "root" };
  const asset = doc("asset", { blobUses: [], resources: [root], references: [{
    source: root.id, target: { kind: "data", value: "data-root" },
    path: "/bad", semantic: "bad", policy: "required"
  }] });
  const input = owners({ asset });
  assert.throws(() => enumerateProjectSchemaClosureV4(
    input[0]!, input[1]!, input[2]!, input[3]!, issueFixtureRegistryOwnerV4()
  ), /illegal declared target direction/);
});
test("projection is deeply copied/frozen and caller byte mutation is isolated", () => {
  const game = doc("game");
  const input = owners({ game });
  game.canonicalBytes.fill(120);
  const owner = enumerateProjectSchemaClosureV4(
    input[0]!, input[1]!, input[2]!, input[3]!, issueFixtureRegistryOwnerV4());
  const projection = inspectProjectSchemaEnumerationV4(owner);
  assert.ok(Object.isFrozen(projection));
  assert.ok(Object.isFrozen(projection.resources));
  assert.ok(Object.isFrozen(projection.resources[0]!));
  const first = projection.resources[0] as { id: object };
  assert.ok(Object.isFrozen(first.id));
  assert.throws(() => { (first.id as { value?: string }).value = "mutated"; });
  assert.equal(owner.digest,
    enumerateProjectSchemaClosureV4(
      ...owners() as [never, never, never, never], issueFixtureRegistryOwnerV4()
    ).digest);
});
test("document exact shape rejects extra, symbol, and accessor properties", () => {
  const extra = { ...doc("game"), extra: 1 } as RawDocument;
  assert.throws(() => issueFixtureDomainOwnerV4("p", "game", 1, [extra]), /extra/);
  const symbolic = doc("game") as RawDocument & Record<PropertyKey, unknown>;
  symbolic[Symbol("x")] = 1;
  assert.throws(() => issueFixtureDomainOwnerV4("p", "game", 1, [symbolic]), /symbol/);
  const accessor = { ...doc("game") };
  Object.defineProperty(accessor, "revision", { get() { return 1; } });
  assert.throws(() => issueFixtureDomainOwnerV4("p", "game", 1, [accessor]), /accessor/);
});
