import { createHash } from "node:crypto";
import { enumerateProjectSchemaClosureV2, inspectProjectSchemaEnumerationV2,
  issueFixtureDomainOwnerV2, issueFixtureRegistryOwnerV2, type Domain,
  type RawDocument } from "../attempt-0002/project-schema-enumeration-owner-v2.ts";

export type { Domain, RawDocument };
export type DomainOwnerV3 = Readonly<{ projectId: string; domain: Domain; revision: number; indexDigest: string }>;
export type RegistryOwnerV3 = Readonly<{ registryDigest: string }>;
export type EnumerationOwnerV3 = Readonly<{ projectId: string; digest: string; clean: boolean }>;
type StoredDomain = { v2: ReturnType<typeof issueFixtureDomainOwnerV2>; records: readonly RecordSet[] };
type RecordSet = { domain: Domain; documentId: Id; resources: readonly Resource[];
  references: readonly Reference[]; blobs: readonly Blob[] };
type Id = Readonly<{ kind: "game" | "scene" | "entity" | "component" | "asset" | "data"; value: string }>;
type Resource = { id: Id; path: string; role: string };
type Reference = { source: Id; target: Id; path: string; semantic: string; policy: "required" | "optional" };
type Blob = { source: Id; sha256: string; path: string; role: string; mime: string; policy: "required" | "optional" };
type Projection = Readonly<{ resources: readonly unknown[]; references: readonly unknown[];
  blobUses: readonly unknown[]; findings: readonly unknown[] }>;

const domainStates = new WeakMap<object, StoredDomain>();
const registryStates = new WeakMap<object, ReturnType<typeof issueFixtureRegistryOwnerV2>>();
const enumerationStates = new WeakMap<object, { projection: Projection; lookup: ReadonlyMap<string, Resource> }>();
const kinds: Readonly<Record<Domain, readonly Id["kind"][]>> = {
  game: ["game"], scene: ["scene", "entity", "component"], asset: ["asset"], data: ["data"]
};
const directions: Readonly<Record<Domain, readonly Domain[]>> = {
  game: ["game", "scene", "asset", "data"], scene: ["scene", "asset", "data"], asset: ["asset"], data: ["data"]
};
const LIMIT = { bytes: 16 * 1024 * 1024, records: 100_000, aggregate: 1_000_000, depth: 64 } as const;

function hash(value: string): string { return createHash("sha256").update(value).digest("hex"); }
function key(id: Id): string { return `${id.kind}:${id.value}`; }
function exactObject(value: unknown, fields: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) throw new TypeError(`${label} shape`);
  if (Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} symbols`);
  const names = Object.getOwnPropertyNames(value).sort();
  if (names.join("\0") !== [...fields].sort().join("\0")) throw new TypeError(`${label} fields`);
  const output: Record<string, unknown> = {};
  for (const name of names) { const descriptor = Object.getOwnPropertyDescriptor(value, name)!;
    if (!("value" in descriptor)) throw new TypeError(`${label}.${name} accessor`); output[name] = descriptor.value; }
  return output;
}
function dense(value: unknown, label: string): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} shape`);
  const length = Object.getOwnPropertyDescriptor(value, "length")?.value;
  if (!Number.isSafeInteger(length) || length < 0 || length > LIMIT.records) throw new RangeError(`${label} limit`);
  const result: unknown[] = [];
  for (let index = 0; index < length; index += 1) { const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label} accessor`); result.push(descriptor.value); }
  return result;
}
function text(value: unknown, label: string, pattern: RegExp, max = 512): string {
  if (typeof value !== "string" || value.length === 0 || value.length > max || !pattern.test(value)) throw new TypeError(`${label} invalid`);
  return value;
}
function id(value: unknown, label: string): Id {
  const record = exactObject(value, ["kind", "value"], label);
  const kind = text(record["kind"], `${label}.kind`, /^(game|scene|entity|component|asset|data)$/) as Id["kind"];
  return Object.freeze({ kind, value: text(record["value"], `${label}.value`, /^[A-Za-z0-9._:-]+$/, 256) });
}
function policy(value: unknown, label: string): "required" | "optional" {
  if (value !== "required" && value !== "optional") throw new TypeError(`${label} invalid`); return value;
}
function records(document: RawDocument, domain: Domain): RecordSet {
  const raw = exactObject(document, ["canonicalBytes", "id", "revision", "schemaId", "schemaVersion"], "document");
  const sourceBytes = raw["canonicalBytes"];
  if (!(sourceBytes instanceof Uint8Array) || Object.getPrototypeOf(sourceBytes) !== Uint8Array.prototype ||
      sourceBytes.buffer instanceof SharedArrayBuffer) throw new TypeError("canonicalBytes authority");
  if (sourceBytes.byteLength > LIMIT.bytes) throw new RangeError("document byte limit");
  const payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(sourceBytes)) as unknown;
  const root = exactObject(payload, ["blobUses", "references", "resources"], "payload");
  const resources = dense(root["resources"], "resources").map((value): Resource => {
    const item = exactObject(value, ["id", "path", "role"], "resource");
    const resourceId = id(item["id"], "resource.id");
    if (!kinds[domain].includes(resourceId.kind)) {
      throw new RangeError("resource kind outside owning domain");
    }
    return { id: resourceId, path: text(item["path"], "resource.path", /^\/(?:[^/~]|~[01])*$/),
      role: text(item["role"], "resource.role", /^[a-z][a-z0-9.-]*$/, 64) };
  });
  const references = dense(root["references"], "references").map((value): Reference => {
    const item = exactObject(value,
      ["path", "policy", "semantic", "source", "target"], "reference");
    return { source: id(item["source"], "reference.source"), target: id(item["target"], "reference.target"),
      path: text(item["path"], "reference.path", /^\/(?:[^/~]|~[01])*$/),
      semantic: text(item["semantic"], "reference.semantic", /^[a-z][a-z0-9.-]*$/, 64),
      policy: policy(item["policy"], "reference.policy") };
  });
  const blobs = dense(root["blobUses"], "blobUses").map((value): Blob => {
    const item = exactObject(value,
      ["mime", "path", "policy", "role", "sha256", "source"], "blobUse");
    return { source: id(item["source"], "blobUse.source"),
      sha256: text(item["sha256"], "blobUse.sha256", /^[0-9a-f]{64}$/, 64),
      path: text(item["path"], "blobUse.path", /^\/(?:[^/~]|~[01])*$/),
      role: text(item["role"], "blobUse.role", /^[a-z][a-z0-9.-]*$/, 64),
      mime: text(item["mime"], "blobUse.mime",
        /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/, 127),
      policy: policy(item["policy"], "blobUse.policy") };
  });
  return { domain, documentId: id(raw["id"], "document.id"), resources, references, blobs };
}

export function issueFixtureRegistryOwnerV3(): RegistryOwnerV3 { const v2 = issueFixtureRegistryOwnerV2();
  const owner = Object.freeze({ registryDigest: hash(`v3\0${v2.registryDigest}`) }); registryStates.set(owner, v2); return owner; }
export function issueFixtureDomainOwnerV3(projectId: string, domain: Domain, revision: number,
  documents: readonly RawDocument[]): DomainOwnerV3 {
  const copied = dense(documents, "documents") as readonly RawDocument[];
  const parsed = copied.map((item) => records(item, domain));
  const total = parsed.reduce((sum, item) =>
    sum + item.resources.length + item.references.length + item.blobs.length, 0);
  if (total > LIMIT.aggregate) throw new RangeError("domain aggregate limit");
  const v2 = issueFixtureDomainOwnerV2(projectId, domain, revision, copied);
  const owner = Object.freeze({ ...v2 });
  domainStates.set(owner, { v2, records: parsed });
  return owner;
}
export function enumerateProjectSchemaClosureV3(game: DomainOwnerV3, scene: DomainOwnerV3, asset: DomainOwnerV3,
  data: DomainOwnerV3, registry: RegistryOwnerV3): EnumerationOwnerV3 {
  const registryV2 = registryStates.get(registry); if (!registryV2) throw new TypeError("forged registry");
  const inputs = [game, scene, asset, data];
  const states = inputs.map((owner) => {
    const state = domainStates.get(owner);
    if (!state) throw new TypeError("forged domain owner");
    return state;
  });
  const all = states.flatMap((state) => state.records);
  const total = all.reduce((sum, item) =>
    sum + item.resources.length + item.references.length + item.blobs.length, 0);
  if (total > LIMIT.aggregate) throw new RangeError("Project aggregate limit");
  const lookup = new Map<string, Resource & { domain: Domain }>();
  for (const set of all) for (const resource of set.resources) {
    lookup.set(key(resource.id), { ...resource, domain: set.domain });
  }
  const refKeys = new Set<string>(); const blobKeys = new Set<string>(); for (const set of all) {
    for (const reference of set.references) { const semantic = `${key(reference.source)}\0${key(reference.target)}\0${reference.path}`;
      if (refKeys.has(semantic)) throw new RangeError("semantic duplicate reference"); refKeys.add(semantic);
      const target = lookup.get(key(reference.target));
      if (target && !directions[set.domain].includes(target.domain)) {
        throw new RangeError("illegal owner-domain direction");
      }
    }
    for (const blob of set.blobs) { const semantic = `${key(blob.source)}\0${blob.sha256}\0${blob.path}`;
      if (blobKeys.has(semantic)) throw new RangeError("semantic duplicate blob use"); blobKeys.add(semantic); }
  }
  const v2 = enumerateProjectSchemaClosureV2(states[0]!.v2, states[1]!.v2, states[2]!.v2, states[3]!.v2, registryV2);
  const projection = Object.freeze(structuredClone(inspectProjectSchemaEnumerationV2(v2))) as Projection;
  const owner = Object.freeze({ projectId: v2.projectId, digest: hash(`v3\0${v2.digest}`), clean: v2.clean });
  enumerationStates.set(owner, { projection, lookup }); return owner;
}
export function inspectProjectSchemaEnumerationV3(owner: EnumerationOwnerV3): Projection { const state = enumerationStates.get(owner);
  if (!state) throw new TypeError("forged enumeration owner"); return Object.freeze(structuredClone(state.projection)) as Projection; }
export function hasProjectSchemaResourceV3(owner: EnumerationOwnerV3, resourceId: Id): boolean { const state = enumerationStates.get(owner);
  if (!state) throw new TypeError("forged enumeration owner"); return state.lookup.has(key(id(resourceId, "lookup.id"))); }
