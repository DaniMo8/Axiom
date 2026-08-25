import assert from "node:assert/strict";
import test from "node:test";
import { enumerateProjectSchemaClosureV5, issueFixtureDomainOwnerV5,
  issueFixtureRegistryOwnerV5, type Domain, type RawDocument } from "./project-schema-enumeration-owner-v5.ts";
function canonical(value: unknown): string { if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`; const r = value as Record<string, unknown>;
  return `{${Object.keys(r).sort().map((k) => `${JSON.stringify(k)}:${canonical(r[k])}`).join(",")}}`; }
function doc(domain: Domain, generation = 1): RawDocument { const id = { kind: domain, value: `${domain}-root` } as const;
  return { id, revision: 1, generation, schemaId: `axiom.fixture.${domain}`, schemaVersion: 1,
    canonicalBytes: new TextEncoder().encode(canonical({ blobUses: [], references: [],
      resources: [{ id, path: "/", role: "root" }] })) }; }
function enumerate(projectId: string) { const owners = (["game", "scene", "asset", "data"] as const).map((domain) =>
  issueFixtureDomainOwnerV5(projectId, domain, 1, [doc(domain)])); return enumerateProjectSchemaClosureV5(
    owners[0]!, owners[1]!, owners[2]!, owners[3]!, issueFixtureRegistryOwnerV5()); }
test("Project ID is bound into the digest", () => assert.notEqual(enumerate("p1").digest, enumerate("p2").digest));
test("caller byte mutation after issue does not alter enumeration", () => { const game = doc("game");
  const owners = (["game", "scene", "asset", "data"] as const).map((domain) =>
    issueFixtureDomainOwnerV5("p", domain, 1, [domain === "game" ? game : doc(domain)]));
  game.canonicalBytes.fill(0); const first = enumerateProjectSchemaClosureV5(
    owners[0]!, owners[1]!, owners[2]!, owners[3]!, issueFixtureRegistryOwnerV5());
  assert.equal(first.resourceCount, 4); });
test("corrupt resource placement is rejected before target direction", () => { const bad = doc("asset");
  const payload = { blobUses: [], references: [], resources: [
    { id: { kind: "data", value: "asset-root" }, path: "/", role: "root" }] };
  (bad as { canonicalBytes: Uint8Array }).canonicalBytes =
    new TextEncoder().encode(canonical(payload));
  assert.throws(() => issueFixtureDomainOwnerV5("p", "asset", 1, [bad]), /placement/); });
test("descriptor-safe issuer rejects accessor arrays without invocation", () => { let calls = 0; const docs: RawDocument[] = [];
  Object.defineProperty(docs, "0", { get() { calls += 1; return doc("game"); } }); docs.length = 1;
  assert.throws(() => issueFixtureDomainOwnerV5("p", "game", 1, docs), /accessor/); assert.equal(calls, 0); });
