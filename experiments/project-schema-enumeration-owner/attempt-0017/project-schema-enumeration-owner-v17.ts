import { createHash } from "node:crypto";
export type Domain = "game" | "scene" | "asset" | "data";
type Kind = Domain | "entity" | "component";
export type Id = Readonly<{ kind: Kind; value: string }>;
export type RawDocument = Readonly<{ id: Id; revision: number; generation: number;
  schemaId: string; schemaVersion: number; canonicalBytes: Uint8Array }>;
export type DomainOwner = Readonly<{ projectId: string; domain: Domain;
  revision: number; indexDigest: string }>;
export type RegistryOwner = Readonly<{ digest: string }>;
export type EnumerationOwner = Readonly<{ projectId: string; digest: string;
  semanticGraphDigest: string; exactClosureDigest: string; clean: boolean;
  resourceCount: number;
  referenceCount: number; blobUseCount: number }>;
export type DigestProjection = Readonly<{ purpose: "semantic-graph" | "exact-closure";
  digest: string }>;
export type ReadinessProjection = Readonly<{ clean: boolean;
  completeness: "complete" | "opaque" | "blocked"; resourceCount: number;
  referenceCount: number; blobUseCount: number; documentCount: number;
  findingCount: number; blockerCount: number; requiredMissingCount: number;
  optionalMissingCount: number; opaqueCriticalCount: number;
  opaqueOptionalCount: number }>;
type Resource = Readonly<{ id: Id; owner: Id; domain: Domain; path: string; role: string;
  sourceRevision: number; sourceGeneration: number; sourceSchemaId: string;
  sourceSchemaVersion: number; sourcePayloadDigest: string }>;
type Ref = Readonly<{ source: Id; target: Id; owner: Id; domain: Domain; path: string;
  semantic: string; policy: "required" | "optional"; sourceRevision: number;
  sourceGeneration: number; sourceSchemaId: string; sourceSchemaVersion: number;
  sourcePayloadDigest: string }>;
type Blob = Readonly<{ source: Id; owner: Id; path: string; sha256: string;
  role: string; mime: string; policy: "required" | "optional";
  provenancePolicy: string; sourceRevision: number; sourceGeneration: number;
  sourceSchemaId: string; sourceSchemaVersion: number; sourcePayloadDigest: string }>;
type Doc = Readonly<{ id: Id; revision: number; generation: number; schemaId: string;
  schemaVersion: number; payloadDigest: string; enumerationDigest: string;
  byteLength: number; stringLength: number;
  resources: readonly Resource[]; references: readonly Ref[]; blobs: readonly Blob[] }>;
type Finding = Readonly<{ code: string; detail: string; semanticDetail: string;
  blocking: boolean;
  documentId: Id; revision: number; generation: number; schemaId: string;
  schemaVersion: number; payloadDigest: string; path: string }>;
type Opaque = Readonly<{ id: Id; revision: number; generation: number;
  schemaId: string; schemaVersion: number; payloadDigest: string;
  byteLength: number; critical: boolean; bytes: Uint8Array }>;
type DomainState = Readonly<{ documents: readonly Doc[]; opaque: readonly Opaque[];
  bytes: number; strings: number; records: number }>;
export type Projection = Readonly<{ resources: readonly Resource[];
  references: readonly Ref[]; blobUses: readonly Blob[]; findings: readonly Finding[];
  documents: readonly Readonly<{ id: Id; revision: number; generation: number;
    schemaId: string; schemaVersion: number; payloadDigest: string;
    enumerationDigest: string; completeness: "complete" | "opaque" }>[] }>;
const domains = new WeakMap<object, DomainState>();
type RegistryState = Readonly<{ families: ReadonlyMap<string, boolean>;
  roots: ReadonlyMap<Domain, Id>; multiplicity: ReadonlyMap<Domain,
    Readonly<{ resource: "single" | "multiple";
      reference: "single" | "multiple"; blob: "single" | "multiple" }>> }>;
const registries = new WeakMap<object, RegistryState>();
const enumerations = new WeakMap<object,
  { projection: Projection; lookup: ReadonlyMap<string, Resource>;
    resourceUseLookup: ReadonlyMap<string, readonly Resource[]>;
    referenceLookup: ReadonlyMap<string, readonly Ref[]>;
    blobLookup: ReadonlyMap<string, readonly Blob[]>;
    opaqueBytes: ReadonlyMap<string, Uint8Array>; readiness: ReadinessProjection }>();
const roots: Readonly<Record<Domain, readonly Kind[]>> = {
  game: ["game"], scene: ["scene", "entity", "component"], asset: ["asset"], data: ["data"]
};
const targetDomain: Readonly<Record<Kind, Domain>> = {
  game: "game", scene: "scene", entity: "scene", component: "scene", asset: "asset", data: "data"
};
const allowed: Readonly<Record<Domain, readonly Domain[]>> = {
  game: ["game", "scene", "asset", "data"], scene: ["scene", "asset", "data"],
  asset: ["asset"], data: ["data"]
};
const LIMIT = { bytes: 16_777_216, depth: 64, perDoc: 100_000, project: 1_000_000 };
const hash = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
function canonical(value: unknown, depth = 0): string {
  if (depth > LIMIT.depth) throw new RangeError("depth limit");
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonical(v, depth + 1)).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort(compare).map((key) =>
    `${JSON.stringify(key)}:${canonical(record[key], depth + 1)}`).join(",")}}`;
}
function own(value: object, key: string, label: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label}.${key} accessor`);
  return descriptor.value;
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
      Object.getOwnPropertySymbols(value).length) {
    throw new TypeError(`${label} array`);
  }
  const length = own(value, "length", label);
  if (!Number.isSafeInteger(length) || (length as number) < 0 ||
      (length as number) > LIMIT.perDoc) throw new RangeError(`${label} limit`);
  const expected = ["length", ...Array.from({ length: length as number },
    (_, index) => String(index))].sort(compare);
  if (Object.getOwnPropertyNames(value).sort(compare).join("\0") !== expected.join("\0")) {
    throw new TypeError(`${label} adorned array`);
  }
  return Array.from({ length: length as number }, (_, index) => own(value, String(index), label));
}
function text(value: unknown, label: string, pattern: RegExp, max = 512): string {
  if (typeof value !== "string" || !pattern.test(value) ||
      new TextEncoder().encode(value).byteLength > max) {
    throw new TypeError(`${label} invalid`);
  }
  return value;
}
function pointer(value: unknown, label: string): string {
  let invalidSurrogate = false;
  let noncharacter = false;
  if (typeof value === "string") for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) invalidSurrogate = true;
      else index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) invalidSurrogate = true;
  }
  if (typeof value === "string") for (const character of value) {
    const code = character.codePointAt(0)!;
    if ((code >= 0xfdd0 && code <= 0xfdef) || (code & 0xffff) >= 0xfffe) {
      noncharacter = true;
    }
  }
  if (typeof value !== "string" || new TextEncoder().encode(value).byteLength > 512 ||
      /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u
        .test(value) || invalidSurrogate || noncharacter ||
      value.normalize("NFC") !== value ||
      !(value === "" || /^(?:\/(?:[^~/]|~[01])*)+$/u.test(value))) {
    throw new TypeError(`${label} invalid`);
  }
  return value;
}
function copyId(value: unknown, label: string): Id {
  const record = exact(value, ["kind", "value"], label);
  return Object.freeze({ kind: text(record["kind"], label, /^(game|scene|entity|component|asset|data)$/) as Kind,
    value: text(record["value"], label, /^[\w.:-]+$/, 256) });
}
function fence(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new TypeError(`${label} invalid`);
  return value as number;
}
function policy(value: unknown): "required" | "optional" {
  if (value !== "required" && value !== "optional") throw new TypeError("policy invalid");
  return value;
}
function copyBytes(value: unknown, label: string): Uint8Array {
  if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype ||
      value.buffer instanceof SharedArrayBuffer || value.byteLength > LIMIT.bytes) {
    throw new TypeError(`${label} invalid`);
  }
  const buffer = value.buffer as ArrayBuffer & { resizable?: boolean };
  if (buffer.resizable === true) throw new TypeError(`${label} resizable`);
  try {
    ArrayBuffer.prototype.slice.call(buffer, 0, 0);
  } catch {
    throw new TypeError(`${label} detached`);
  }
  const output = new Uint8Array(value.byteLength);
  for (let index = 0; index < value.byteLength; index += 1) {
    output[index] = own(value, String(index), label) as number;
  }
  return output;
}
function checkedAggregate(current: number, added: number, maximum: number, label: string): number {
  const result = current + added;
  if (!Number.isSafeInteger(result) || result > maximum) throw new RangeError(`${label} limit`);
  return result;
}
function parse(raw: RawDocument, domain: Domain): Doc {
  const record = exact(raw,
    ["canonicalBytes", "generation", "id", "revision", "schemaId", "schemaVersion"], "document");
  const bytes = copyBytes(record["canonicalBytes"], "bytes");
  const encoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const decoded = JSON.parse(encoded) as unknown;
  if (canonical(decoded) !== encoded) throw new RangeError("noncanonical bytes");
  const payload = exact(decoded, ["blobUses", "references", "resources"], "payload");
  const owner = copyId(record["id"], "document.id");
  if (!roots[domain].includes(owner.kind)) throw new RangeError("document placement");
  const resources = dense(payload["resources"], "resources").map((value) => {
    const item = exact(value, ["id", "path", "role"], "resource");
    const resourceId = copyId(item["id"], "resource.id");
    if (!roots[domain].includes(resourceId.kind)) throw new RangeError("resource placement");
    return Object.freeze({ id: resourceId, owner, domain,
      path: pointer(item["path"], "path"),
      role: text(item["role"], "role", /^[a-z][a-z0-9.-]*$/, 64) });
  }) as unknown as Resource[];
  if (!resources.some((item) => key(item.id) === key(owner))) throw new RangeError("missing root");
  const references = dense(payload["references"], "references").map((value) => {
    const item = exact(value,
      ["path", "policy", "semantic", "source", "target"], "reference");
    return Object.freeze({ source: copyId(item["source"], "source"),
      target: copyId(item["target"], "target"), owner, domain,
      path: pointer(item["path"], "path"),
      semantic: text(item["semantic"], "semantic", /^[a-z][a-z0-9.-]*$/, 64),
      policy: policy(item["policy"]) });
  }) as unknown as Ref[];
  const blobs = dense(payload["blobUses"], "blobUses").map((value) => {
    const item = exact(value, ["mime", "path", "policy", "provenancePolicy",
      "role", "sha256", "source"], "blob");
    return Object.freeze({ source: copyId(item["source"], "source"), owner,
      path: pointer(item["path"], "path"),
      sha256: text(item["sha256"], "digest", /^[0-9a-f]{64}$/, 64),
      role: text(item["role"], "role", /^[a-z][a-z0-9.-]*$/, 64),
      mime: text(item["mime"], "mime", /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/, 127),
      provenancePolicy: text(item["provenancePolicy"], "provenancePolicy",
        /^[a-z][a-z0-9.-]*$/, 64),
      policy: policy(item["policy"]) });
  }) as unknown as Blob[];
  if (resources.length + references.length + blobs.length > LIMIT.perDoc) {
    throw new RangeError("document record limit");
  }
  const schemaId = text(record["schemaId"], "schemaId", /^[\w.:-]+$/, 128);
  const schemaVersion = fence(record["schemaVersion"], "schemaVersion");
  const revision = fence(record["revision"], "revision");
  const generation = fence(record["generation"], "generation");
  const payloadDigest = hash(bytes);
  const sourceFence = { sourceRevision: revision, sourceGeneration: generation,
    sourceSchemaId: schemaId, sourceSchemaVersion: schemaVersion,
    sourcePayloadDigest: payloadDigest };
  for (let index = 0; index < resources.length; index += 1) {
    resources[index] = Object.freeze({ ...resources[index]!, ...sourceFence });
  }
  for (let index = 0; index < references.length; index += 1) {
    references[index] = Object.freeze({ ...references[index]!, ...sourceFence });
  }
  for (let index = 0; index < blobs.length; index += 1) {
    blobs[index] = Object.freeze({ ...blobs[index]!, ...sourceFence });
  }
  resources.sort((a, b) => compare(canonical(a), canonical(b)));
  references.sort((a, b) => compare(canonical(a), canonical(b)));
  blobs.sort((a, b) => compare(canonical(a), canonical(b)));
  const semanticRecord = (value: Resource | Ref | Blob) => {
    const { sourcePayloadDigest: _payload, ...semantic } = value;
    return semantic;
  };
  const enumerationDigest = hash(canonical({ resources: resources.map(semanticRecord),
    references: references.map(semanticRecord), blobs: blobs.map(semanticRecord) }));
  return Object.freeze({ id: owner, revision, generation, schemaId, schemaVersion,
    payloadDigest, enumerationDigest, byteLength: bytes.byteLength,
    stringLength: encoded.length, resources: Object.freeze(resources),
    references: Object.freeze(references), blobs: Object.freeze(blobs) });
}
const key = (value: Id) => `${value.kind}:${value.value}`;
export function issueFixtureRegistryOwnerV17(): RegistryOwner {
  const families = new Map<string, boolean>([
    ["game\0axiom.fixture.game", true], ["scene\0axiom.fixture.scene", false],
    ["asset\0axiom.fixture.asset", true], ["data\0axiom.fixture.data", true]
  ]);
  const roots = new Map<Domain, Id>([
    ["game", Object.freeze({ kind: "game", value: "game-root" })],
    ["scene", Object.freeze({ kind: "scene", value: "scene-root" })],
    ["asset", Object.freeze({ kind: "asset", value: "asset-root" })],
    ["data", Object.freeze({ kind: "data", value: "data-root" })]
  ]);
  const multiplicity = new Map<Domain, Readonly<{ resource: "single" | "multiple";
    reference: "single" | "multiple"; blob: "single" | "multiple" }>>([
    ["game", Object.freeze({ resource: "single", reference: "single", blob: "single" })],
    ["scene", Object.freeze({ resource: "single", reference: "multiple", blob: "single" })],
    ["asset", Object.freeze({ resource: "single", reference: "single", blob: "multiple" })],
    ["data", Object.freeze({ resource: "multiple", reference: "single", blob: "single" })]
  ]);
  const owner = Object.freeze({ digest: hash(canonical({ families: [...families],
    roots: [...roots], multiplicity: [...multiplicity] })) });
  registries.set(owner, { families, roots, multiplicity }); return owner;
}
export function issueFixtureDomainOwnerV17(projectId: string, domain: Domain, revision: number,
  inputs: readonly RawDocument[], registry: RegistryOwner): DomainOwner {
  text(projectId, "projectId", /^[A-Za-z0-9][A-Za-z0-9._:-]*$/, 128);
  fence(revision, "domain revision");
  const registryState = registries.get(registry);
  if (!registryState) throw new TypeError("forged registry");
  const families = registryState.families;
  const rawInputs = dense(inputs, "documents") as readonly RawDocument[];
  if (rawInputs.length === 0) throw new RangeError("domain root inventory is empty");
  const documents: Doc[] = []; const opaque: Opaque[] = []; const seenDocuments = new Set<string>();
  const seenRawDocuments = new Set<string>();
  let totalBytes = 0; let totalStrings = 0; let totalRecords = 0;
  for (const input of rawInputs) {
    const metadata = exact(input,
      ["canonicalBytes", "generation", "id", "revision", "schemaId", "schemaVersion"], "document");
    const documentId = copyId(metadata["id"], "document.id");
    if (!roots[domain].includes(documentId.kind)) throw new RangeError("document placement invalid");
    if (seenDocuments.has(key(documentId))) throw new RangeError("duplicate document ID");
    if (seenRawDocuments.has(documentId.value)) throw new RangeError("duplicate raw document ID");
    seenDocuments.add(key(documentId));
    seenRawDocuments.add(documentId.value);
    const schemaId = text(metadata["schemaId"], "schemaId", /^[\w.:-]+$/, 128);
    const schemaVersion = fence(metadata["schemaVersion"], "schemaVersion");
    const critical = families.get(`${domain}\0${schemaId}`);
    if (critical === undefined || schemaVersion !== 1) {
      const bytes = copyBytes(metadata["canonicalBytes"], "opaque bytes");
      totalBytes = checkedAggregate(totalBytes, bytes.byteLength,
        268_435_456, "domain bytes");
      totalStrings = checkedAggregate(totalStrings, schemaId.length + documentId.value.length,
        64_000_000, "domain strings");
      opaque.push(Object.freeze({ id: documentId,
        revision: fence(metadata["revision"], "revision"),
        generation: fence(metadata["generation"], "generation"), schemaId,
        schemaVersion, payloadDigest: hash(bytes), byteLength: bytes.byteLength,
        critical: critical !== false, bytes }));
      continue;
    }
    const parsed = parse(input, domain);
    documents.push(parsed);
    totalBytes = checkedAggregate(totalBytes, parsed.byteLength,
      268_435_456, "domain bytes");
    totalStrings = checkedAggregate(totalStrings, parsed.stringLength,
      64_000_000, "domain strings");
    totalRecords = checkedAggregate(totalRecords,
      parsed.resources.length + parsed.references.length + parsed.blobs.length,
      LIMIT.project, "domain records");
    if (totalBytes > 268_435_456 || totalStrings > 64_000_000 ||
        totalRecords > LIMIT.project) throw new RangeError("domain aggregate limit");
  }
  const designatedRoot = registryState.roots.get(domain)!;
  const domainRoots = documents.filter((document) => key(document.id) === key(designatedRoot) &&
    document.resources.some((resource) => key(resource.id) === key(document.id) &&
      resource.path === "/" && resource.role === "root"));
  const opaqueRoots = opaque.filter((document) => key(document.id) === key(designatedRoot));
  const extraKnownRoots = documents.filter((document) => key(document.id) !== key(designatedRoot) &&
    document.resources.some((resource) => key(resource.id) === key(document.id) &&
      resource.path === "/" && resource.role === "root"));
  if (domainRoots.length + opaqueRoots.length !== 1 || extraKnownRoots.length !== 0) {
    throw new RangeError("domain requires exactly one typed root");
  }
  const ids = new Set<string>(); for (const document of documents) {
    if (ids.has(key(document.id))) throw new RangeError("duplicate document ID"); ids.add(key(document.id));
  }
  documents.sort((a, b) => compare(key(a.id), key(b.id)));
  const indexEntries = documents.map((d) => ({ id: d.id, revision: d.revision,
    generation: d.generation, schemaId: d.schemaId, schemaVersion: d.schemaVersion,
    payloadDigest: d.payloadDigest, enumerationDigest: d.enumerationDigest,
    completeness: "complete" })).concat(opaque.map((d) => ({
      id: d.id, revision: d.revision, generation: d.generation, schemaId: d.schemaId,
      schemaVersion: d.schemaVersion, enumerationDigest: hash("opaque"),
      payloadDigest: d.payloadDigest, completeness: "opaque" })));
  indexEntries.sort((a, b) => compare(canonical(a), canonical(b)));
  const indexDigest = hash(canonical(indexEntries));
  const owner = Object.freeze({ projectId, domain, revision, indexDigest });
  domains.set(owner, Object.freeze({ documents: Object.freeze(documents),
    opaque: Object.freeze(opaque), bytes: totalBytes, strings: totalStrings,
    records: totalRecords })); return owner;
}
export function enumerateProjectSchemaClosureV17(game: DomainOwner, scene: DomainOwner,
  asset: DomainOwner, data: DomainOwner, registry: RegistryOwner): EnumerationOwner {
  const registryState = registries.get(registry);
  if (!registryState) throw new TypeError("forged registry");
  const families = registryState.families;
  const owners = [game, scene, asset, data]; const order: Domain[] = ["game", "scene", "asset", "data"];
  const states = owners.map((owner, index) => { const value = domains.get(owner);
    if (!value || owner.domain !== order[index]) throw new TypeError("forged domain owner"); return value; });
  const projectId = game.projectId;
  if (owners.some((owner) => owner.projectId !== projectId)) throw new RangeError("Project mismatch");
  const known: Doc[] = []; const findings: Finding[] = [];
  let aggregateBytes = 0; let aggregateStrings = 0; let aggregateRecords = 0;
  for (const state of states) {
    aggregateBytes = checkedAggregate(aggregateBytes, state.bytes,
      268_435_456, "Project bytes");
    aggregateStrings = checkedAggregate(aggregateStrings, state.strings,
      64_000_000, "Project strings");
    aggregateRecords = checkedAggregate(aggregateRecords, state.records,
      LIMIT.project, "Project records");
  }
  if (aggregateBytes > 268_435_456 || aggregateStrings > 64_000_000 ||
      aggregateRecords > LIMIT.project) throw new RangeError("Project aggregate limit");
  for (let i = 0; i < states.length; i += 1) for (const doc of states[i]!.documents) {
    const critical = families.get(`${order[i]}\0${doc.schemaId}`);
    if (critical === undefined || doc.schemaVersion !== 1) {
    findings.push(Object.freeze({ code: critical === false ? "opaque-optional-schema" :
        "unknown-critical-schema", detail: key(doc.id),
      semanticDetail: `${key(doc.id)}|${doc.schemaId}@${doc.schemaVersion}`,
      blocking: true,
      documentId: doc.id, revision: doc.revision, generation: doc.generation,
      schemaId: doc.schemaId, schemaVersion: doc.schemaVersion,
      payloadDigest: doc.payloadDigest, path: "/" }));
    } else known.push(doc);
  }
  for (const state of states) for (const opaque of state.opaque) {
    findings.push(Object.freeze({ code: opaque.critical ? "unknown-critical-schema" :
      "opaque-optional-schema", detail: `${key(opaque.id)}@${opaque.revision}`,
      semanticDetail: `${key(opaque.id)}|${opaque.schemaId}@${opaque.schemaVersion}`,
      blocking: true, documentId: opaque.id, revision: opaque.revision,
      generation: opaque.generation, schemaId: opaque.schemaId,
      schemaVersion: opaque.schemaVersion, payloadDigest: opaque.payloadDigest,
      path: "/" }));
  }
  const resources = known.flatMap((d) => d.resources);
  const references = known.flatMap((d) => d.references);
  const blobUses = known.flatMap((d) => d.blobs);
  if (resources.length + references.length + blobUses.length > LIMIT.project) {
    throw new RangeError("Project record limit");
  }
  const lookup = new Map<string, Resource>(); const raw = new Set<string>();
  const resourceUses = new Set<string>();
  const documentTyped = new Set<string>(); const documentRaw = new Set<string>();
  for (const state of states) for (const document of [...state.documents, ...state.opaque]) {
    if (documentTyped.has(key(document.id)) || documentRaw.has(document.id.value)) {
      throw new RangeError("global document ID collision");
    }
    documentTyped.add(key(document.id)); documentRaw.add(document.id.value);
  }
  for (const resource of resources) {
    const resourceUse = `${key(resource.owner)}\0${resource.path}`;
    if (resourceUses.has(resourceUse) &&
        registryState.multiplicity.get(resource.domain)!.resource === "single") {
      throw new RangeError("ambiguous resource use-site");
    }
    resourceUses.add(resourceUse);
    const isDeclaredRoot = documentTyped.has(key(resource.id)) &&
      key(resource.owner) === key(resource.id) && resource.path === "/" &&
      (resource.role === "root" || resource.role === "document");
    if (documentTyped.has(key(resource.id)) && !isDeclaredRoot) {
      throw new RangeError("document/resource typed collision");
    }
    if (documentRaw.has(resource.id.value) && !isDeclaredRoot) {
      throw new RangeError("document/resource raw collision");
    }
    if (lookup.has(key(resource.id))) throw new RangeError("typed collision");
    if (raw.has(resource.id.value)) throw new RangeError("raw collision");
    lookup.set(key(resource.id), resource); raw.add(resource.id.value);
  }
  const refKeys = new Set<string>();
  const referenceUses = new Map<string, Ref[]>();
  for (const reference of references) {
    const source = lookup.get(key(reference.source));
    if (!source || key(source.owner) !== key(reference.owner)) throw new RangeError("reference source ownership");
    const semantic = `${key(reference.source)}\0${key(reference.target)}\0${reference.path}`;
    if (refKeys.has(semantic)) throw new RangeError("duplicate reference"); refKeys.add(semantic);
    const use = `${key(reference.owner)}\0${key(reference.source)}\0${reference.path}`;
    const useRecords = referenceUses.get(use) ?? [];
    if (useRecords.length > 0 &&
        registryState.multiplicity.get(reference.domain)!.reference === "single") {
      throw new RangeError("ambiguous reference use-site");
    }
    useRecords.push(reference); referenceUses.set(use, useRecords);
    if (!allowed[reference.domain].includes(targetDomain[reference.target.kind])) {
      throw new RangeError("illegal direction");
    }
    if (!lookup.has(key(reference.target))) findings.push(Object.freeze({
      code: `missing-${reference.policy}-target`, detail: key(reference.target),
      semanticDetail: key(reference.target),
      blocking: reference.policy === "required", documentId: reference.owner,
      revision: reference.sourceRevision, generation: reference.sourceGeneration,
      schemaId: reference.sourceSchemaId, schemaVersion: reference.sourceSchemaVersion,
      payloadDigest: reference.sourcePayloadDigest,
      path: reference.path }));
  }
  const blobKeys = new Set<string>(); const constraints = new Map<string, string>();
  const blobUsesBySite = new Map<string, Blob[]>();
  for (const blob of blobUses) { const source = lookup.get(key(blob.source));
    if (!source || key(source.owner) !== key(blob.owner)) throw new RangeError("blob source ownership");
    const semantic = `${key(blob.source)}\0${blob.sha256}\0${blob.path}`;
    if (blobKeys.has(semantic)) throw new RangeError("duplicate blob"); blobKeys.add(semantic);
    const use = `${key(blob.owner)}\0${key(blob.source)}\0${blob.path}`;
    const sourceDomain = lookup.get(key(blob.source))!.domain;
    const useRecords = blobUsesBySite.get(use) ?? [];
    if (useRecords.length > 0 &&
        registryState.multiplicity.get(sourceDomain)!.blob === "single") {
      throw new RangeError("ambiguous blob use-site");
    }
    useRecords.push(blob); blobUsesBySite.set(use, useRecords);
    const constraint = `${blob.role}\0${blob.mime}\0${blob.provenancePolicy}`;
    const prior = constraints.get(blob.sha256);
    if (prior && prior !== constraint) throw new RangeError("blob constraint conflict");
    constraints.set(blob.sha256, constraint); }
  const sort = <T>(values: T[]) => Object.freeze(values.sort((a, b) =>
    compare(canonical(a), canonical(b))));
  const completeDocuments: Projection["documents"][number][] = known.map((d) =>
    Object.freeze({ id: d.id, revision: d.revision, generation: d.generation,
      schemaId: d.schemaId, schemaVersion: d.schemaVersion,
      payloadDigest: d.payloadDigest, enumerationDigest: d.enumerationDigest,
      completeness: "complete" as const }));
  const opaqueDocuments: Projection["documents"][number][] = states.flatMap((state) =>
    state.opaque.map((item) => Object.freeze({ id: item.id,
          revision: item.revision, generation: item.generation,
          schemaId: item.schemaId, schemaVersion: item.schemaVersion,
          payloadDigest: item.payloadDigest, enumerationDigest: hash("opaque"),
          completeness: "opaque" as const })));
  const documentProjection = sort([...completeDocuments, ...opaqueDocuments]);
  const projection: Projection = Object.freeze({ resources: sort(resources),
    references: sort(references), blobUses: sort(blobUses), findings: sort(findings),
    documents: documentProjection });
  const resourceBuckets = new Map<string, Resource[]>();
  for (const resource of projection.resources) {
    const use = `${key(resource.owner)}\0${resource.path}`;
    const bucket = resourceBuckets.get(use);
    if (bucket) bucket.push(resource); else resourceBuckets.set(use, [resource]);
  }
  const referenceBuckets = new Map<string, Ref[]>();
  for (const reference of projection.references) {
    const use = `${key(reference.owner)}\0${key(reference.source)}\0${reference.path}`;
    const bucket = referenceBuckets.get(use);
    if (bucket) bucket.push(reference); else referenceBuckets.set(use, [reference]);
  }
  const blobBuckets = new Map<string, Blob[]>();
  for (const blob of projection.blobUses) {
    const use = `${key(blob.owner)}\0${key(blob.source)}\0${blob.path}`;
    const bucket = blobBuckets.get(use);
    if (bucket) bucket.push(blob); else blobBuckets.set(use, [blob]);
  }
  const freezeBuckets = <T>(buckets: Map<string, T[]>): ReadonlyMap<string, readonly T[]> =>
    new Map([...buckets].map(([use, records]) => [use, Object.freeze(records)]));
  const resourceUseLookup = freezeBuckets(resourceBuckets);
  const referenceLookup = freezeBuckets(referenceBuckets);
  const blobLookup = freezeBuckets(blobBuckets);
  const fences = owners.map((o) => ({ domain: o.domain, revision: o.revision,
    indexDigest: o.indexDigest }));
  const semanticRecord = (value: Resource | Ref | Blob) => {
    const { sourcePayloadDigest: _payload, sourceRevision: _revision,
      sourceGeneration: _generation, ...semantic } = value;
    return semantic;
  };
  const semanticFinding = (finding: Finding) => {
    const { payloadDigest: _payload, revision: _revision,
      generation: _generation, detail: _exactDetail,
      semanticDetail, ...semantic } = finding;
    return { ...semantic, detail: semanticDetail };
  };
  const semanticGraphDigest = hash(canonical({
    resources: projection.resources.map(semanticRecord),
    references: projection.references.map(semanticRecord),
    blobUses: projection.blobUses.map(semanticRecord),
    findings: projection.findings.map(semanticFinding)
  }));
  const exactClosureDigest = hash(canonical({ projectId,
    registry: registry.digest, fences, projection }));
  const owner = Object.freeze({ projectId, digest: exactClosureDigest,
    semanticGraphDigest, exactClosureDigest,
    clean: !findings.some((f) => f.blocking),
    resourceCount: resources.length, referenceCount: references.length,
    blobUseCount: blobUses.length });
  const opaqueBytes = new Map<string, Uint8Array>();
  for (const state of states) for (const item of state.opaque) {
    opaqueBytes.set(key(item.id), new Uint8Array(item.bytes));
  }
  const findingCodes = projection.findings.map((finding) => finding.code);
  const opaqueCriticalCount = findingCodes.filter((code) =>
    code === "unknown-critical-schema").length;
  const opaqueOptionalCount = findingCodes.filter((code) =>
    code === "opaque-optional-schema").length;
  const blockerCount = projection.findings.filter((finding) => finding.blocking).length;
  const readiness = Object.freeze({ clean: owner.clean,
    completeness: (opaqueCriticalCount + opaqueOptionalCount > 0 ? "opaque" :
      blockerCount > 0 ? "blocked" : "complete") as "complete" | "opaque" | "blocked",
    resourceCount: owner.resourceCount, referenceCount: owner.referenceCount,
    blobUseCount: owner.blobUseCount, documentCount: projection.documents.length,
    findingCount: projection.findings.length, blockerCount,
    requiredMissingCount: findingCodes.filter((code) =>
      code === "missing-required-target").length,
    optionalMissingCount: findingCodes.filter((code) =>
      code === "missing-optional-target").length,
    opaqueCriticalCount, opaqueOptionalCount });
  enumerations.set(owner, { projection, lookup, resourceUseLookup, referenceLookup,
    blobLookup, opaqueBytes, readiness }); return owner;
}
function deepCopy<T>(value: T): T {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return Object.freeze(value.map(deepCopy)) as T;
  return Object.freeze(Object.fromEntries(Object.entries(value as object).map(([k, v]) =>
    [k, deepCopy(v)]))) as T;
}
export function inspectProjectSchemaEnumerationV17(owner: EnumerationOwner): Projection {
  const state = enumerations.get(owner); if (!state) throw new TypeError("forged enumeration");
  return deepCopy(state.projection);
}
export function hasProjectSchemaResourceV17(owner: EnumerationOwner, value: Id): boolean {
  const state = enumerations.get(owner); if (!state) throw new TypeError("forged enumeration");
  return state.lookup.has(key(copyId(value, "lookup")));
}
export function copyOpaqueProjectDocumentBytesV17(
  owner: EnumerationOwner, documentId: Id): Uint8Array {
  const state = enumerations.get(owner); if (!state) throw new TypeError("forged enumeration");
  const bytes = state.opaqueBytes.get(key(copyId(documentId, "opaque document ID")));
  if (!bytes) throw new RangeError("opaque document unavailable");
  return new Uint8Array(bytes);
}
function requireEnumeration(owner: EnumerationOwner) {
  const state = enumerations.get(owner);
  if (!state) throw new TypeError("forged enumeration");
  return state;
}
export function projectSchemaDigestV17(owner: EnumerationOwner,
  purpose: unknown): DigestProjection {
  requireEnumeration(owner);
  if (purpose !== "semantic-graph" && purpose !== "exact-closure") {
    throw new TypeError("digest purpose must be semantic-graph or exact-closure");
  }
  if (purpose === "semantic-graph") {
    return Object.freeze({ purpose, digest: owner.semanticGraphDigest });
  }
  return Object.freeze({ purpose, digest: owner.exactClosureDigest });
}
export function projectSchemaReadinessV17(owner: EnumerationOwner): ReadinessProjection {
  return requireEnumeration(owner).readiness;
}
export function projectSchemaFindingsV17(owner: EnumerationOwner): readonly Finding[] {
  return deepCopy(requireEnumeration(owner).projection.findings);
}
export function findProjectSchemaResourceV17(owner: EnumerationOwner,
  resourceId: Id): Readonly<Resource> | undefined {
  const found = requireEnumeration(owner).lookup.get(key(copyId(resourceId, "resource ID")));
  return found ? deepCopy(found) : undefined;
}
export function findProjectSchemaResourceUsesV17(owner: EnumerationOwner,
  documentId: Id, path: string): readonly Readonly<Resource>[] {
  const state = requireEnumeration(owner);
  const use = `${key(copyId(documentId, "document ID"))}\0${pointer(path, "path")}`;
  return deepCopy(state.resourceUseLookup.get(use) ?? []);
}
export function findProjectSchemaReferenceUseV17(owner: EnumerationOwner,
  documentId: Id, sourceId: Id, path: string): readonly Readonly<Ref>[] {
  const state = requireEnumeration(owner);
  const use = `${key(copyId(documentId, "document ID"))}\0` +
    `${key(copyId(sourceId, "source ID"))}\0${pointer(path, "path")}`;
  return deepCopy(state.referenceLookup.get(use) ?? []);
}
export function findProjectSchemaBlobUseV17(owner: EnumerationOwner,
  documentId: Id, sourceId: Id, path: string): readonly Readonly<Blob>[] {
  const state = requireEnumeration(owner);
  const use = `${key(copyId(documentId, "document ID"))}\0` +
    `${key(copyId(sourceId, "source ID"))}\0${pointer(path, "path")}`;
  return deepCopy(state.blobLookup.get(use) ?? []);
}

