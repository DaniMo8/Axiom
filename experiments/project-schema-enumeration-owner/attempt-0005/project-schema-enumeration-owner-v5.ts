import { createHash } from "node:crypto";
export type Domain = "game" | "scene" | "asset" | "data";
type Kind = "game" | "scene" | "entity" | "component" | "asset" | "data";
type Id = Readonly<{ kind: Kind; value: string }>;
export type RawDocument = Readonly<{ id: Id; revision: number; generation: number;
  schemaId: string; schemaVersion: number; canonicalBytes: Uint8Array }>;
export type DomainOwner = Readonly<{ projectId: string; domain: Domain;
  revision: number; indexDigest: string }>;
export type RegistryOwner = Readonly<{ digest: string }>;
export type EnumerationOwner = Readonly<{ projectId: string; digest: string;
  clean: boolean; resourceCount: number; referenceCount: number; blobUseCount: number }>;
type Resource = Readonly<{ id: Id; owner: Id; ownerDomain: Domain; path: string; role: string }>;
type Reference = Readonly<{ source: Id; target: Id; owner: Id; ownerDomain: Domain;
  path: string; semantic: string; policy: "required" | "optional" }>;
type BlobUse = Readonly<{ source: Id; owner: Id; path: string; sha256: string;
  role: string; mime: string; policy: "required" | "optional" }>;
type Document = Readonly<{ id: Id; revision: number; generation: number;
  schemaId: string; schemaVersion: number; payloadDigest: string;
  enumerationDigest: string; resources: readonly Resource[];
  references: readonly Reference[]; blobUses: readonly BlobUse[] }>;
type DomainState = { documents: readonly Document[]; totalBytes: number; totalStrings: number };
type Projection = Readonly<{ resources: readonly Resource[];
  references: readonly Reference[]; blobUses: readonly BlobUse[];
  findings: readonly Readonly<{ code: string; detail: string; blocking: boolean }>[];
  documents: readonly Readonly<{ id: Id; revision: number; generation: number;
    payloadDigest: string; enumerationDigest: string }>[] }>;
const registryStates = new WeakSet<object>();
const domainStates = new WeakMap<object, DomainState>();
const enumerationStates = new WeakMap<object,
  { projection: Projection; lookup: ReadonlyMap<string, Resource> }>();
const rootKind: Readonly<Record<Domain, readonly Kind[]>> = {
  game: ["game"], scene: ["scene", "entity", "component"], asset: ["asset"], data: ["data"]
};
const targetDomain: Readonly<Record<Kind, Domain>> = {
  game: "game", scene: "scene", entity: "scene", component: "scene", asset: "asset", data: "data"
};
const allowed: Readonly<Record<Domain, readonly Domain[]>> = {
  game: ["game", "scene", "asset", "data"], scene: ["scene", "asset", "data"],
  asset: ["asset"], data: ["data"]
};
const LIMIT = { bytesPerDocument: 16_777_216, depth: 64, recordsPerDocument: 100_000,
  recordsProject: 1_000_000, bytesProject: 1_073_741_824, stringsProject: 64_000_000 } as const;
function hash(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}
function compare(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }
function canonical(value: unknown, depth = 0): string {
  if (depth > LIMIT.depth) throw new RangeError("depth limit");
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonical(v, depth + 1)).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort(compare).map((key) =>
    `${JSON.stringify(key)}:${canonical(record[key], depth + 1)}`).join(",")}}`;
}
function own(object: object, key: string, label: string): unknown {
  const d = Object.getOwnPropertyDescriptor(object, key);
  if (!d || !("value" in d)) throw new TypeError(`${label}.${key} accessor or missing`);
  return d.value;
}
function exact(value: unknown, fields: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} shape`);
  if (Object.getOwnPropertyNames(value).sort().join("\0") !== [...fields].sort().join("\0")) {
    throw new TypeError(`${label} fields`);
  }
  return Object.fromEntries(fields.map((field) => [field, own(value, field, label)]));
}
function dense(value: unknown, label: string): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} shape`);
  const length = own(value, "length", label);
  if (!Number.isSafeInteger(length) || (length as number) < 0 ||
      (length as number) > LIMIT.recordsPerDocument) throw new RangeError(`${label} limit`);
  const output: unknown[] = [];
  for (let i = 0; i < (length as number); i += 1) output.push(own(value, String(i), label));
  return output;
}
function string(value: unknown, label: string, pattern: RegExp, max = 512): string {
  if (typeof value !== "string" || value.length < 1 || value.length > max || !pattern.test(value)) {
    throw new TypeError(`${label} invalid`);
  }
  return value;
}
function id(value: unknown, label: string): Id {
  const item = exact(value, ["kind", "value"], label);
  const kind = string(item["kind"], `${label}.kind`,
    /^(game|scene|entity|component|asset|data)$/) as Kind;
  return Object.freeze({ kind, value: string(item["value"], `${label}.value`, /^[\w.:-]+$/, 256) });
}
function policy(value: unknown): "required" | "optional" {
  if (value !== "required" && value !== "optional") throw new TypeError("policy invalid");
  return value;
}
function copyBytes(value: unknown): Uint8Array {
  if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype ||
      value.buffer instanceof SharedArrayBuffer) throw new TypeError("byte owner invalid");
  if (value.byteLength > LIMIT.bytesPerDocument) throw new RangeError("document byte limit");
  const output = new Uint8Array(value.byteLength);
  for (let i = 0; i < value.byteLength; i += 1) output[i] = own(value, String(i), "bytes") as number;
  return output;
}
function checkedAdd(left: number, right: number, maximum: number, label: string): number {
  const result = left + right;
  if (!Number.isSafeInteger(result) || result > maximum) throw new RangeError(`${label} limit`);
  return result;
}
function parseDocument(raw: RawDocument, domain: Domain): { document: Document;
  bytes: number; strings: number } {
  const meta = exact(raw,
    ["canonicalBytes", "generation", "id", "revision", "schemaId", "schemaVersion"], "document");
  const bytes = copyBytes(meta["canonicalBytes"]);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const parsed = JSON.parse(text) as unknown;
  if (canonical(parsed) !== text) throw new RangeError("noncanonical document bytes");
  const payload = exact(parsed, ["blobUses", "references", "resources"], "payload");
  const owner = id(meta["id"], "document.id");
  const resources = dense(payload["resources"], "resources").map((rawResource): Resource => {
    const item = exact(rawResource, ["id", "path", "role"], "resource");
    const resourceId = id(item["id"], "resource.id");
    if (!rootKind[domain].includes(resourceId.kind)) throw new RangeError("resource placement invalid");
    return Object.freeze({ id: resourceId, owner, ownerDomain: domain,
      path: string(item["path"], "path", /^\/(?:[^/~]|~[01])*$/),
      role: string(item["role"], "role", /^[a-z][a-z0-9.-]*$/, 64) });
  });
  const references = dense(payload["references"], "references").map((rawRef): Reference => {
    const item = exact(rawRef, ["path", "policy", "semantic", "source", "target"], "reference");
    return Object.freeze({ source: id(item["source"], "source"), target: id(item["target"], "target"),
      owner, ownerDomain: domain, path: string(item["path"], "path", /^\/(?:[^/~]|~[01])*$/),
      semantic: string(item["semantic"], "semantic", /^[a-z][a-z0-9.-]*$/, 64),
      policy: policy(item["policy"]) });
  });
  const blobUses = dense(payload["blobUses"], "blobUses").map((rawBlob): BlobUse => {
    const item = exact(rawBlob, ["mime", "path", "policy", "role", "sha256", "source"], "blobUse");
    return Object.freeze({ source: id(item["source"], "source"), owner,
      path: string(item["path"], "path", /^\/(?:[^/~]|~[01])*$/),
      sha256: string(item["sha256"], "sha256", /^[0-9a-f]{64}$/, 64),
      role: string(item["role"], "role", /^[a-z][a-z0-9.-]*$/, 64),
      mime: string(item["mime"], "mime", /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/, 127),
      policy: policy(item["policy"]) });
  });
  const count = resources.length + references.length + blobUses.length;
  if (count > LIMIT.recordsPerDocument) throw new RangeError("document record limit");
  const revision = meta["revision"]; const generation = meta["generation"];
  if (!Number.isSafeInteger(revision) || !Number.isSafeInteger(generation)) throw new TypeError("fence invalid");
  const schemaId = string(meta["schemaId"], "schemaId", /^[\w.:-]+$/, 128);
  const schemaVersion = meta["schemaVersion"];
  if (!Number.isSafeInteger(schemaVersion)) throw new TypeError("schema version invalid");
  const payloadDigest = hash(bytes);
  const enumerationDigest = hash(canonical({ resources, references, blobUses }));
  return { bytes: bytes.byteLength, strings: text.length,
    document: Object.freeze({ id: owner, revision: revision as number,
      generation: generation as number, schemaId, schemaVersion: schemaVersion as number,
      payloadDigest, enumerationDigest, resources: Object.freeze(resources),
      references: Object.freeze(references), blobUses: Object.freeze(blobUses) }) };
}
export function issueFixtureRegistryOwnerV5(): RegistryOwner {
  const owner = Object.freeze({ digest: hash("fixed-fixture-registry-v5") });
  registryStates.add(owner); return owner;
}
export function issueFixtureDomainOwnerV5(projectId: string, domain: Domain, revision: number,
  rawDocuments: readonly RawDocument[]): DomainOwner {
  const inputs = dense(rawDocuments, "documents") as readonly RawDocument[];
  const documents: Document[] = []; let totalBytes = 0; let totalStrings = 0; let records = 0;
  for (const input of inputs) {
    const parsed = parseDocument(input, domain);
    totalBytes = checkedAdd(totalBytes, parsed.bytes, LIMIT.bytesProject, "domain bytes");
    totalStrings = checkedAdd(totalStrings, parsed.strings, LIMIT.stringsProject, "domain strings");
    records = checkedAdd(records, parsed.document.resources.length +
      parsed.document.references.length + parsed.document.blobUses.length,
    LIMIT.recordsProject, "domain records");
    documents.push(parsed.document);
  }
  documents.sort((a, b) => compare(`${a.id.kind}:${a.id.value}`, `${b.id.kind}:${b.id.value}`));
  const indexDigest = hash(canonical(documents.map((d) => ({ id: d.id, revision: d.revision,
    generation: d.generation, payloadDigest: d.payloadDigest, enumerationDigest: d.enumerationDigest }))));
  const owner = Object.freeze({ projectId, domain, revision, indexDigest });
  domainStates.set(owner, { documents: Object.freeze(documents), totalBytes, totalStrings });
  return owner;
}
export function enumerateProjectSchemaClosureV5(game: DomainOwner, scene: DomainOwner,
  asset: DomainOwner, data: DomainOwner, registry: RegistryOwner): EnumerationOwner {
  if (!registryStates.has(registry)) throw new TypeError("forged registry");
  const owners = [game, scene, asset, data]; const expected: Domain[] = ["game", "scene", "asset", "data"];
  const states = owners.map((owner, i) => { const state = domainStates.get(owner);
    if (!state || owner.domain !== expected[i]) throw new TypeError("forged domain owner"); return state; });
  const projectId = owners[0]!.projectId;
  if (owners.some((owner) => owner.projectId !== projectId)) throw new RangeError("Project mismatch");
  let bytes = 0; let strings = 0; let records = 0;
  for (const state of states) { bytes = checkedAdd(bytes, state.totalBytes, LIMIT.bytesProject, "Project bytes");
    strings = checkedAdd(strings, state.totalStrings, LIMIT.stringsProject, "Project strings");
    for (const doc of state.documents) records = checkedAdd(records,
      doc.resources.length + doc.references.length + doc.blobUses.length,
      LIMIT.recordsProject, "Project records"); }
  const resources = states.flatMap((s) => s.documents.flatMap((d) => d.resources));
  const references = states.flatMap((s) => s.documents.flatMap((d) => d.references));
  const blobUses = states.flatMap((s) => s.documents.flatMap((d) => d.blobUses));
  const lookup = new Map<string, Resource>(); const raw = new Set<string>();
  for (const resource of resources) { const key = `${resource.id.kind}:${resource.id.value}`;
    if (lookup.has(key) || raw.has(resource.id.value)) throw new RangeError("ID collision");
    lookup.set(key, resource); raw.add(resource.id.value); }
  const findings: { code: string; detail: string; blocking: boolean }[] = [];
  for (const reference of references) { const local = lookup.get(`${reference.source.kind}:${reference.source.value}`);
    if (!local || `${local.owner.kind}:${local.owner.value}` !== `${reference.owner.kind}:${reference.owner.value}`) {
      throw new RangeError("source ownership invalid");
    }
    const declared = targetDomain[reference.target.kind];
    if (!allowed[reference.ownerDomain].includes(declared)) throw new RangeError("illegal direction");
    const target = lookup.get(`${reference.target.kind}:${reference.target.value}`);
    if (target && target.ownerDomain !== declared) throw new RangeError("corrupt target placement");
    if (!target) findings.push({ code: `missing-${reference.policy}-target`,
      detail: `${reference.target.kind}:${reference.target.value}`,
      blocking: reference.policy === "required" }); }
  const documents = states.flatMap((s) => s.documents.map((d) => ({ id: d.id,
    revision: d.revision, generation: d.generation, payloadDigest: d.payloadDigest,
    enumerationDigest: d.enumerationDigest })));
  const projection: Projection = Object.freeze({ resources: Object.freeze(resources),
    references: Object.freeze(references), blobUses: Object.freeze(blobUses),
    findings: Object.freeze(findings.map((finding) => Object.freeze(finding))),
    documents: Object.freeze(documents.map((document) => Object.freeze(document))) });
  const fences = owners.map((o) => ({ domain: o.domain, revision: o.revision, indexDigest: o.indexDigest }));
  const digest = hash(canonical({ projectId, registryDigest: registry.digest, fences, projection }));
  const owner = Object.freeze({ projectId, digest, clean: !findings.some((f) => f.blocking),
    resourceCount: resources.length, referenceCount: references.length, blobUseCount: blobUses.length });
  enumerationStates.set(owner, { projection, lookup }); return owner;
}
export function inspectProjectSchemaEnumerationV5(owner: EnumerationOwner): Projection {
  const state = enumerationStates.get(owner); if (!state) throw new TypeError("forged enumeration owner");
  return structuredClone(state.projection) as Projection;
}
export function hasProjectSchemaResourceV5(owner: EnumerationOwner, resourceId: Id): boolean {
  const state = enumerationStates.get(owner); if (!state) throw new TypeError("forged enumeration owner");
  return state.lookup.has(`${resourceId.kind}:${resourceId.value}`);
}
