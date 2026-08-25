import { createHash } from "node:crypto";

export type Domain = "game" | "scene" | "asset" | "data";
export type IdKind = "game" | "scene" | "entity" | "component" | "asset" | "data";
export type StableId = Readonly<{ kind: IdKind; value: string }>;

export type RawDocument = Readonly<{
  id: StableId;
  revision: number;
  schemaId: string;
  schemaVersion: number;
  critical: boolean;
  canonicalBytes: Uint8Array;
}>;

export type Finding = Readonly<{
  code: string;
  documentId?: StableId;
  fieldPath?: string;
  detail: string;
  blocking: boolean;
}>;

type Resource = Readonly<{
  id: StableId;
  owningDocumentId: StableId;
  documentRevision: number;
  fieldPath: string;
  role: string;
}>;
type Reference = Readonly<{
  source: StableId;
  target: StableId;
  sourceDocumentId: StableId;
  sourceDocumentRevision: number;
  fieldPath: string;
  semantic: string;
  policy: "required" | "optional";
}>;
type BlobUse = Readonly<{
  source: StableId;
  sourceDocumentId: StableId;
  sourceDocumentRevision: number;
  fieldPath: string;
  sha256: string;
  role: string;
  mimeConstraint: string;
  policy: "required" | "optional";
}>;

export type RegistryOwner = Readonly<{ registryDigest: string }>;
export type DomainOwner = Readonly<{
  projectId: string;
  domain: Domain;
  revision: number;
  indexDigest: string;
}>;
export type EnumerationOwner = Readonly<{
  projectId: string;
  enumerationDigest: string;
  clean: boolean;
}>;

type OwnedDocument = Omit<RawDocument, "canonicalBytes"> & {
  canonicalBytes: Uint8Array;
  payloadDigest: string;
};
type RegistryState = { bindings: ReadonlySet<string> };
type DomainState = { documents: readonly OwnedDocument[] };
type EnumerationState = {
  resources: readonly Resource[];
  references: readonly Reference[];
  blobUses: readonly BlobUse[];
  findings: readonly Finding[];
  revisions: Readonly<Record<Domain, number>>;
  indexDigests: Readonly<Record<Domain, string>>;
  registryDigest: string;
};

const registries = new WeakMap<object, RegistryState>();
const domains = new WeakMap<object, DomainState>();
const enumerations = new WeakMap<object, EnumerationState>();
const domainOrder: readonly Domain[] = ["game", "scene", "asset", "data"];
const bindings = [
  ["game", "axiom.fixture.game", 1],
  ["scene", "axiom.fixture.scene", 1],
  ["asset", "axiom.fixture.asset", 1],
  ["data", "axiom.fixture.data", 1]
] as const;

function sha256(value: Uint8Array | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
}

function denseFrozenArray<T>(value: unknown, label: string): readonly T[] {
  if (!Array.isArray(value)) throw new TypeError(`${label} must be an array`);
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
  if (!lengthDescriptor || typeof lengthDescriptor.value !== "number") {
    throw new TypeError(`${label} has an unsafe length`);
  }
  const output: T[] = [];
  for (let index = 0; index < lengthDescriptor.value; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor)) {
      throw new TypeError(`${label}[${index}] must be a dense data property`);
    }
    output.push(descriptor.value as T);
  }
  return Object.freeze(output);
}

function stableId(value: unknown, label: string): StableId {
  if (!value || typeof value !== "object") throw new TypeError(`${label} must be an ID`);
  const record = value as Record<string, unknown>;
  const kind = record["kind"];
  const id = record["value"];
  if (!["game", "scene", "entity", "component", "asset", "data"].includes(String(kind)) ||
      typeof id !== "string" || id.length === 0) {
    throw new TypeError(`${label} is invalid`);
  }
  return Object.freeze({ kind: kind as IdKind, value: id });
}

function idKey(id: StableId): string { return `${id.kind}:${id.value}`; }
function bindingKey(domain: Domain, schemaId: string, version: number): string {
  return `${domain}\u0000${schemaId}\u0000${version}`;
}

export function issueFixtureRegistryOwner(): RegistryOwner {
  const keys = new Set(bindings.map(([domain, schemaId, version]) => bindingKey(domain, schemaId, version)));
  const owner = Object.freeze({ registryDigest: sha256([...keys].sort().join("\n")) });
  registries.set(owner, { bindings: keys });
  return owner;
}

export function issueFixtureDomainOwner(
  projectId: string,
  domain: Domain,
  revision: number,
  rawDocuments: readonly RawDocument[]
): DomainOwner {
  if (!domainOrder.includes(domain) || !Number.isSafeInteger(revision) || revision < 0) {
    throw new TypeError("invalid domain fence");
  }
  const documents = denseFrozenArray<RawDocument>(rawDocuments, "rawDocuments").map((document, index) => {
    if (!document || typeof document !== "object") throw new TypeError(`document ${index} is invalid`);
    const bytes = new Uint8Array(document.canonicalBytes);
    return Object.freeze({
      id: stableId(document.id, `document ${index} id`), revision: document.revision,
      schemaId: document.schemaId, schemaVersion: document.schemaVersion,
      critical: document.critical, canonicalBytes: bytes, payloadDigest: sha256(bytes)
    });
  });
  documents.sort((a, b) => idKey(a.id).localeCompare(idKey(b.id)));
  const indexDigest = sha256(canonical(documents.map((document) => ({
    id: document.id, revision: document.revision, schemaId: document.schemaId,
    schemaVersion: document.schemaVersion, payloadDigest: document.payloadDigest
  }))));
  const owner = Object.freeze({ projectId, domain, revision, indexDigest });
  domains.set(owner, { documents: Object.freeze(documents) });
  return owner;
}

type FixturePayload = { resources?: unknown; references?: unknown; blobUses?: unknown };

function adapt(document: OwnedDocument): { resources: Resource[]; references: Reference[]; blobUses: BlobUse[] } {
  const payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(document.canonicalBytes)) as FixturePayload;
  const resources = denseFrozenArray<Record<string, unknown>>(payload.resources ?? [], "resources").map((item) => ({
    id: stableId(item["id"], "resource id"), owningDocumentId: document.id,
    documentRevision: document.revision, fieldPath: String(item["fieldPath"]), role: String(item["role"])
  }));
  const references = denseFrozenArray<Record<string, unknown>>(payload.references ?? [], "references").map((item) => ({
    source: stableId(item["source"], "reference source"), target: stableId(item["target"], "reference target"),
    sourceDocumentId: document.id, sourceDocumentRevision: document.revision,
    fieldPath: String(item["fieldPath"]), semantic: String(item["semantic"]),
    policy: (item["policy"] === "optional" ? "optional" : "required") as "optional" | "required"
  }));
  const blobUses = denseFrozenArray<Record<string, unknown>>(payload.blobUses ?? [], "blobUses").map((item) => ({
    source: stableId(item["source"], "blob source"), sourceDocumentId: document.id,
    sourceDocumentRevision: document.revision, fieldPath: String(item["fieldPath"]),
    sha256: String(item["sha256"]), role: String(item["role"]), mimeConstraint: String(item["mimeConstraint"]),
    policy: (item["policy"] === "optional" ? "optional" : "required") as "optional" | "required"
  }));
  return { resources, references, blobUses };
}

const allowed: Readonly<Record<IdKind, readonly IdKind[]>> = {
  game: ["game", "scene", "entity", "component", "asset", "data"],
  scene: ["scene", "entity", "component", "asset", "data"], entity: ["scene", "entity", "component", "asset", "data"],
  component: ["scene", "entity", "component", "asset", "data"], asset: ["asset"], data: ["data"]
};

export function enumerateProjectSchemaClosure(
  game: DomainOwner, scene: DomainOwner, asset: DomainOwner, data: DomainOwner,
  registry: RegistryOwner
): EnumerationOwner {
  const registryState = registries.get(registry);
  if (!registryState) throw new TypeError("registry owner is not authentic");
  const inputs = [game, scene, asset, data];
  const states = inputs.map((owner, index) => {
    const state = domains.get(owner);
    if (!state || owner.domain !== domainOrder[index]) throw new TypeError(`invalid ${domainOrder[index]} owner`);
    return state;
  });
  const projectId = inputs[0]!.projectId;
  if (inputs.some((owner) => owner.projectId !== projectId)) throw new RangeError("Project IDs differ");
  const resources: Resource[] = [];
  const references: Reference[] = [];
  const blobUses: BlobUse[] = [];
  const findings: Finding[] = [];
  for (let domainIndex = 0; domainIndex < states.length; domainIndex += 1) {
    for (const document of states[domainIndex]!.documents) {
      const key = bindingKey(domainOrder[domainIndex]!, document.schemaId, document.schemaVersion);
      if (!registryState.bindings.has(key)) {
        findings.push(Object.freeze({ code: document.critical ? "unknown-critical-schema" : "opaque-optional-schema",
          documentId: document.id, detail: key, blocking: true }));
        continue;
      }
      const result = adapt(document);
      resources.push(...result.resources); references.push(...result.references); blobUses.push(...result.blobUses);
    }
  }
  const typed = new Map<string, Resource>();
  const raw = new Map<string, Resource>();
  for (const resource of resources) {
    if (typed.has(idKey(resource.id))) throw new RangeError(`duplicate typed ID ${idKey(resource.id)}`);
    if (raw.has(resource.id.value)) throw new RangeError(`duplicate raw ID ${resource.id.value}`);
    typed.set(idKey(resource.id), resource); raw.set(resource.id.value, resource);
  }
  for (const reference of references) {
    if (!typed.has(idKey(reference.source))) throw new RangeError(`missing reference source ${idKey(reference.source)}`);
    const target = typed.get(idKey(reference.target));
    if (!target) findings.push(Object.freeze({ code: `missing-${reference.policy}-target`,
      documentId: reference.sourceDocumentId, fieldPath: reference.fieldPath,
      detail: idKey(reference.target), blocking: reference.policy === "required" }));
    if (!allowed[reference.source.kind].includes(reference.target.kind)) {
      findings.push(Object.freeze({ code: "illegal-direction", documentId: reference.sourceDocumentId,
        fieldPath: reference.fieldPath, detail: `${reference.source.kind}->${reference.target.kind}`, blocking: true }));
    }
  }
  for (const use of blobUses) {
    if (!typed.has(idKey(use.source))) throw new RangeError(`missing blob source ${idKey(use.source)}`);
    if (!/^[0-9a-f]{64}$/.test(use.sha256)) throw new RangeError("invalid blob digest");
  }
  const sort = <T>(items: T[]): readonly T[] => Object.freeze(items.sort((a, b) => canonical(a).localeCompare(canonical(b))));
  const revisions = Object.freeze(Object.fromEntries(inputs.map((owner) => [owner.domain, owner.revision])) as Record<Domain, number>);
  const indexDigests = Object.freeze(Object.fromEntries(inputs.map((owner) => [owner.domain, owner.indexDigest])) as Record<Domain, string>);
  const state: EnumerationState = { resources: sort(resources), references: sort(references), blobUses: sort(blobUses),
    findings: sort(findings), revisions, indexDigests, registryDigest: registry.registryDigest };
  const enumerationDigest = sha256(canonical(state));
  const owner = Object.freeze({ projectId, enumerationDigest, clean: !state.findings.some((finding) => finding.blocking) });
  enumerations.set(owner, state);
  return owner;
}

export function inspectProjectSchemaEnumeration(owner: EnumerationOwner): Readonly<EnumerationState> {
  const state = enumerations.get(owner);
  if (!state) throw new TypeError("enumeration owner is not authentic");
  return Object.freeze({ ...state, resources: Object.freeze(state.resources.map((item) => Object.freeze({ ...item }))),
    references: Object.freeze(state.references.map((item) => Object.freeze({ ...item }))),
    blobUses: Object.freeze(state.blobUses.map((item) => Object.freeze({ ...item }))),
    findings: Object.freeze(state.findings.map((item) => Object.freeze({ ...item }))) });
}
