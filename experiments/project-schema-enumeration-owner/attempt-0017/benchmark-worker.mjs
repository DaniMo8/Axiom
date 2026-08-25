import { performance } from "node:perf_hooks";
import {
  enumerateProjectSchemaClosureV17,
  findProjectSchemaResourceUsesV17,
  issueFixtureDomainOwnerV17,
  issueFixtureRegistryOwnerV17
} from "./project-schema-enumeration-owner-v17.ts";

const count = Number(process.argv[2]);
if (!Number.isSafeInteger(count) || count < 1 || count > 100_000) {
  throw new RangeError("count must be 1..100000");
}
const canonical = (value) => value === null || typeof value !== "object"
  ? JSON.stringify(value)
  : Array.isArray(value) ? `[${value.map(canonical).join(",")}]`
    : `{${Object.keys(value).sort().map((key) =>
      `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
const bytes = (value) => new TextEncoder().encode(canonical(value));
const root = (domain) => ({ id: { kind: domain, value: `${domain}-root` },
  path: "/", role: "root" });
const document = (domain, resources = [root(domain)]) => ({
  id: { kind: domain, value: `${domain}-root` }, revision: 1, generation: 1,
  schemaId: `axiom.fixture.${domain}`, schemaVersion: 1,
  canonicalBytes: bytes({ blobUses: [], references: [], resources })
});
const resources = [root("data")];
for (let index = 1; index < count; index += 1) resources.push({
  id: { kind: "data", value: `r${index}` }, path: "/", role: "child"
});
const before = process.memoryUsage(); const registry = issueFixtureRegistryOwnerV17();
const issueStart = performance.now();
const owners = ["game", "scene", "asset", "data"].map((domain) =>
  issueFixtureDomainOwnerV17("bench", domain, 1,
    [document(domain, domain === "data" ? resources : undefined)], registry));
const issued = performance.now();
const owner = enumerateProjectSchemaClosureV17(
  owners[0], owners[1], owners[2], owners[3], registry);
const enumerated = performance.now();
const found = findProjectSchemaResourceUsesV17(
  owner, { kind: "data", value: "data-root" }, "/");
const lookedUp = performance.now(); const after = process.memoryUsage();
if (found.length !== count) throw new Error("lookup count mismatch");
process.stdout.write(JSON.stringify({ count, digest: owner.digest,
  issueParseMs: issued - issueStart,
  enumerateMergeSortDigestIndexMs: enumerated - issued,
  lookupCopyMs: lookedUp - enumerated, totalMs: lookedUp - issueStart,
  rssDelta: after.rss - before.rss, heapDelta: after.heapUsed - before.heapUsed }));
