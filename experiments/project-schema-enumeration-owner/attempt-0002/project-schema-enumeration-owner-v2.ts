import { createHash } from "node:crypto";

export type Domain = "game" | "scene" | "asset" | "data";
export type Kind = "game" | "scene" | "entity" | "component" | "asset" | "data";
export type Id = Readonly<{ kind: Kind; value: string }>;
export type RawDocument = Readonly<{
  id: Id; revision: number; schemaId: string; schemaVersion: number; canonicalBytes: Uint8Array;
}>;
export type DomainOwner = Readonly<{ projectId: string; domain: Domain; revision: number; indexDigest: string }>;
export type RegistryOwner = Readonly<{ registryDigest: string }>;
export type EnumerationOwner = Readonly<{ projectId: string; digest: string; clean: boolean }>;
export type Finding = Readonly<{ code: string; documentId: Id; path?: string; blocking: boolean; detail: string }>;

type Document = RawDocument & { bytes: Uint8Array; payloadDigest: string };
type Resource = Readonly<{ id: Id; owner: Id; ownerDomain: Domain; revision: number; path: string; role: string }>;
type Reference = Readonly<{ source: Id; target: Id; owner: Id; ownerDomain: Domain; revision: number;
  path: string; semantic: string; policy: "required" | "optional" }>;
type BlobUse = Readonly<{ source: Id; owner: Id; ownerDomain: Domain; revision: number; path: string;
  sha256: string; role: string; mime: string; policy: "required" | "optional" }>;
type Binding = Readonly<{ domain: Domain; schemaId: string; version: number; critical: boolean;
  artifactHash: string; evidenceHash: string }>;
type RegistryState = { exact: ReadonlyMap<string, Binding>; families: ReadonlyMap<string, Binding> };
type DomainState = { documents: readonly Document[] };
type EnumerationState = { resources: readonly Resource[]; references: readonly Reference[];
  blobUses: readonly BlobUse[]; findings: readonly Finding[] };

const registryStates = new WeakMap<object, RegistryState>();
const domainStates = new WeakMap<object, DomainState>();
const enumerationStates = new WeakMap<object, EnumerationState>();
const domains: readonly Domain[] = ["game", "scene", "asset", "data"];
const roots: Readonly<Record<Domain, Kind>> = { game: "game", scene: "scene", asset: "asset", data: "data" };
const directions: Readonly<Record<Domain, readonly Kind[]>> = {
  game: ["game", "scene", "entity", "component", "asset", "data"],
  scene: ["scene", "entity", "component", "asset", "data"], asset: ["asset"], data: ["data"]
};
const LIMITS = { documents: 4096, resources: 300_000, references: 1_000_000, blobUses: 1_000_000 } as const;
const fixedBindings: readonly Binding[] = domains.map((domain) => Object.freeze({
  domain, schemaId: `axiom.fixture.${domain}`, version: 1, critical: domain !== "scene",
  artifactHash: hash(`fixture-adapter:${domain}:v1`), evidenceHash: hash(`fixture-evidence:${domain}:v1`)
}));

function hash(value: string | Uint8Array): string { return createHash("sha256").update(value).digest("hex"); }
function compare(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }
function canonical(value: unknown): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non-finite JSON number");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError("canonical JSON contains an unsupported object");
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort(compare).map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
}
function data(object: object, key: string, label: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label}.${key} must be a data property`);
  return descriptor.value;
}
function dense<T>(value: unknown, label: string): readonly T[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) {
    throw new TypeError(`${label} must be a plain array`);
  }
  const length = data(value, "length", label);
  if (!Number.isSafeInteger(length) || (length as number) < 0) throw new TypeError(`${label}.length is invalid`);
  const output: T[] = [];
  for (let index = 0; index < (length as number); index += 1) output.push(data(value, String(index), label) as T);
  return output;
}
function id(value: unknown, label: string): Id {
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) throw new TypeError(`${label} invalid`);
  const kind = data(value, "kind", label); const raw = data(value, "value", label);
  if (!Object.values(roots).includes(kind as Kind) && !["entity", "component"].includes(String(kind))) throw new TypeError(`${label}.kind invalid`);
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 256) throw new TypeError(`${label}.value invalid`);
  return Object.freeze({ kind: kind as Kind, value: raw });
}
function bytes(value: unknown, label: string): Uint8Array {
  if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype) throw new TypeError(`${label} invalid`);
  const output = new Uint8Array(value.byteLength);
  for (let index = 0; index < value.byteLength; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label}[${index}] unsafe`);
    output[index] = descriptor.value as number;
  }
  return output;
}
function key(domain: Domain, schemaId: string, version: number): string { return `${domain}\0${schemaId}\0${version}`; }
function family(domain: Domain, schemaId: string): string { return `${domain}\0${schemaId}`; }
function idKey(value: Id): string { return `${value.kind}:${value.value}`; }

export function issueFixtureRegistryOwnerV2(): RegistryOwner {
  const exact = new Map<string, Binding>(); const families = new Map<string, Binding>();
  for (const binding of fixedBindings) { exact.set(key(binding.domain, binding.schemaId, binding.version), binding);
    families.set(family(binding.domain, binding.schemaId), binding); }
  const sorted = [...exact.values()].sort((a, b) => compare(
    key(a.domain, a.schemaId, a.version), key(b.domain, b.schemaId, b.version)
  ));
  const registryDigest = hash(canonical(sorted));
  const owner = Object.freeze({ registryDigest }); registryStates.set(owner, { exact, families }); return owner;
}

export function issueFixtureDomainOwnerV2(projectId: string, domain: Domain, revision: number,
  rawDocuments: readonly RawDocument[]): DomainOwner {
  if (!domains.includes(domain) || !Number.isSafeInteger(revision) || revision < 0) throw new TypeError("invalid domain fence");
  const raw = dense<RawDocument>(rawDocuments, "documents");
  if (raw.length > LIMITS.documents) throw new RangeError("document limit exceeded");
  const documents = raw.map((candidate, index): Document => {
    if (!candidate || typeof candidate !== "object" || Object.getPrototypeOf(candidate) !== Object.prototype) throw new TypeError(`document ${index} invalid`);
    const copiedBytes = bytes(data(candidate, "canonicalBytes", `document ${index}`), `document ${index}.canonicalBytes`);
    const text = new TextDecoder("utf-8", { fatal: true }).decode(copiedBytes); const parsed = JSON.parse(text) as unknown;
    if (canonical(parsed) !== text) throw new RangeError(`document ${index} bytes are not canonical`);
    const documentId = id(data(candidate, "id", `document ${index}`), `document ${index}.id`);
    const documentRevision = data(candidate, "revision", `document ${index}`);
    const schemaId = data(candidate, "schemaId", `document ${index}`); const schemaVersion = data(candidate, "schemaVersion", `document ${index}`);
    if (!Number.isSafeInteger(documentRevision) || (documentRevision as number) < 0 ||
        typeof schemaId !== "string" || !Number.isSafeInteger(schemaVersion)) {
      throw new TypeError(`document ${index} metadata invalid`);
    }
    return Object.freeze({ id: documentId, revision: documentRevision as number, schemaId,
      schemaVersion: schemaVersion as number, canonicalBytes: copiedBytes, bytes: copiedBytes, payloadDigest: hash(copiedBytes) });
  }).sort((a, b) => compare(idKey(a.id), idKey(b.id)));
  const indexDigest = hash(canonical(documents.map((item) => ({ id: item.id, revision: item.revision,
    schemaId: item.schemaId, schemaVersion: item.schemaVersion, payloadDigest: item.payloadDigest }))));
  const owner = Object.freeze({ projectId, domain, revision, indexDigest }); domainStates.set(owner, { documents }); return owner;
}

function adapt(document: Document, domain: Domain): { resources: Resource[]; references: Reference[]; blobUses: BlobUse[] } {
  const payload = JSON.parse(new TextDecoder().decode(document.bytes)) as Record<string, unknown>;
  const resources = dense<Record<string, unknown>>(payload["resources"] ?? [], "resources").map((item) => ({
    id: id(data(item, "id", "resource"), "resource.id"), owner: document.id, ownerDomain: domain,
    revision: document.revision, path: String(data(item, "path", "resource")), role: String(data(item, "role", "resource")) }));
  const references = dense<Record<string, unknown>>(payload["references"] ?? [], "references").map((item): Reference => ({
    source: id(data(item, "source", "reference"), "reference.source"),
    target: id(data(item, "target", "reference"), "reference.target"),
    owner: document.id, ownerDomain: domain, revision: document.revision,
    path: String(data(item, "path", "reference")),
    semantic: String(data(item, "semantic", "reference")), policy: data(item, "policy", "reference") === "optional" ? "optional" : "required" }));
  const blobUses = dense<Record<string, unknown>>(payload["blobUses"] ?? [], "blobUses").map((item): BlobUse => ({
    source: id(data(item, "source", "blobUse"), "blobUse.source"), owner: document.id, ownerDomain: domain,
    revision: document.revision, path: String(data(item, "path", "blobUse")),
    sha256: String(data(item, "sha256", "blobUse")),
    role: String(data(item, "role", "blobUse")), mime: String(data(item, "mime", "blobUse")),
    policy: data(item, "policy", "blobUse") === "optional" ? "optional" : "required" }));
  return { resources, references, blobUses };
}

export function enumerateProjectSchemaClosureV2(game: DomainOwner, scene: DomainOwner, asset: DomainOwner,
  dataOwner: DomainOwner, registry: RegistryOwner): EnumerationOwner {
  const registryState = registryStates.get(registry); if (!registryState) throw new TypeError("forged registry");
  const inputs = [game, scene, asset, dataOwner]; const states = inputs.map((owner, index) => {
    const state = domainStates.get(owner); if (!state || owner.domain !== domains[index]) throw new TypeError(`forged ${domains[index]} owner`); return state;
  });
  const projectId = inputs[0]!.projectId; if (inputs.some((owner) => owner.projectId !== projectId)) throw new RangeError("Project mismatch");
  const resources: Resource[] = []; const references: Reference[] = []; const blobUses: BlobUse[] = []; const findings: Finding[] = [];
  for (let domainIndex = 0; domainIndex < domains.length; domainIndex += 1) for (const document of states[domainIndex]!.documents) {
    const domain = domains[domainIndex]!; const binding = registryState.exact.get(key(domain, document.schemaId, document.schemaVersion));
    if (!binding) { const policy = registryState.families.get(family(domain, document.schemaId));
      findings.push({ code: policy?.critical === false ? "opaque-optional-schema" : "unknown-critical-schema",
        documentId: document.id, blocking: true, detail: `${domain}/${document.schemaId}/${document.schemaVersion}` }); continue; }
    const result = adapt(document, domain); const local = new Set(result.resources.map((item) => idKey(item.id)));
    const hasRoot = result.resources.some((item) =>
      idKey(item.id) === idKey(document.id) && item.id.kind === roots[domain]);
    if (!hasRoot) throw new RangeError(`missing document root ${idKey(document.id)}`);
    for (const item of [...result.references, ...result.blobUses]) {
      if (!local.has(idKey(item.source))) {
        throw new RangeError(`source not owned by document ${idKey(item.source)}`);
      }
    }
    resources.push(...result.resources); references.push(...result.references); blobUses.push(...result.blobUses);
  }
  if (resources.length > LIMITS.resources || references.length > LIMITS.references ||
      blobUses.length > LIMITS.blobUses) {
    throw new RangeError("aggregate limit exceeded");
  }
  const typed = new Set<string>(); const raw = new Set<string>();
  for (const resource of resources) { if (typed.has(idKey(resource.id))) throw new RangeError("duplicate typed ID");
    if (raw.has(resource.id.value)) throw new RangeError("duplicate raw ID"); typed.add(idKey(resource.id)); raw.add(resource.id.value); }
  const refSet = new Set<string>(); for (const reference of references) { const recordKey = canonical(reference);
    if (refSet.has(recordKey)) throw new RangeError("duplicate reference"); refSet.add(recordKey);
    if (!directions[reference.ownerDomain].includes(reference.target.kind)) findings.push({ code: "illegal-direction", documentId: reference.owner,
      path: reference.path, blocking: true, detail: `${reference.ownerDomain}->${reference.target.kind}` });
    if (!typed.has(idKey(reference.target))) findings.push({ code: `missing-${reference.policy}-target`, documentId: reference.owner,
      path: reference.path, blocking: reference.policy === "required", detail: idKey(reference.target) }); }
  const blobSet = new Set<string>(); const constraints = new Map<string, string>(); for (const use of blobUses) {
    if (!/^[0-9a-f]{64}$/.test(use.sha256)) throw new RangeError("invalid blob digest"); const recordKey = canonical(use);
    if (blobSet.has(recordKey)) throw new RangeError("duplicate blob use"); blobSet.add(recordKey);
    const constraint = canonical({ role: use.role, mime: use.mime }); const prior = constraints.get(use.sha256);
    if (prior && prior !== constraint) throw new RangeError("conflicting blob constraints"); constraints.set(use.sha256, constraint); }
  const sort = <T>(items: T[]): readonly T[] => items.sort((a, b) => compare(canonical(a), canonical(b)));
  const state = { resources: sort(resources), references: sort(references), blobUses: sort(blobUses), findings: sort(findings) };
  const digest = hash(canonical({ registryDigest: registry.registryDigest,
    fences: inputs.map((owner) => ({ domain: owner.domain, revision: owner.revision, indexDigest: owner.indexDigest })), ...state }));
  const owner = Object.freeze({ projectId, digest, clean: !findings.some((finding) => finding.blocking) }); enumerationStates.set(owner, state); return owner;
}

export function inspectProjectSchemaEnumerationV2(owner: EnumerationOwner): Readonly<EnumerationState> {
  const state = enumerationStates.get(owner); if (!state) throw new TypeError("forged enumeration owner");
  return structuredClone(state) as EnumerationState;
}
