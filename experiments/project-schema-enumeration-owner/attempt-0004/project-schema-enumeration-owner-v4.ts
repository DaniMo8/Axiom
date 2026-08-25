import { createHash } from "node:crypto";
import { enumerateProjectSchemaClosureV3, inspectProjectSchemaEnumerationV3,
  issueFixtureDomainOwnerV3, issueFixtureRegistryOwnerV3, type Domain,
  type RawDocument } from "../attempt-0003/project-schema-enumeration-owner-v3.ts";

export type { Domain, RawDocument };
type Id = Readonly<{ kind: string; value: string }>;
type RefFence = Readonly<{ source: Id; target: Id; path: string }>;
export type DomainOwnerV4 = Readonly<{
  projectId: string; domain: Domain; revision: number; indexDigest: string;
}>;
export type RegistryOwnerV4 = Readonly<{ registryDigest: string }>;
export type EnumerationOwnerV4 = Readonly<{
  projectId: string; digest: string; clean: boolean;
}>;
type DomainState = {
  v3: ReturnType<typeof issueFixtureDomainOwnerV3>;
  references: readonly RefFence[];
  retainedCount: number;
};
type Projection = Readonly<{
  resources: readonly unknown[];
  references: readonly unknown[];
  blobUses: readonly unknown[];
  findings: readonly unknown[];
  fences: readonly Readonly<{
    domain: Domain; revision: number; indexDigest: string;
  }>[];
  registryDigest: string;
}>;

const domainStates = new WeakMap<object, DomainState>();
const registryStates = new WeakMap<object,
  ReturnType<typeof issueFixtureRegistryOwnerV3>>();
const enumerationStates = new WeakMap<object, Projection>();
const PROJECT_RECORD_LIMIT = 1_000_000;
const DOCUMENT_RECORD_LIMIT = 100_000;
const DOCUMENT_BYTE_LIMIT = 16 * 1024 * 1024;
const MAX_DEPTH = 64;
const targetDomains: Readonly<Record<string, Domain>> = {
  game: "game", scene: "scene", entity: "scene", component: "scene",
  asset: "asset", data: "data"
};
const directions: Readonly<Record<Domain, readonly Domain[]>> = {
  game: ["game", "scene", "asset", "data"],
  scene: ["scene", "asset", "data"], asset: ["asset"], data: ["data"]
};

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
function canonical(value: unknown, depth = 0): string {
  if (depth > MAX_DEPTH) throw new RangeError("canonical depth limit");
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonical(item, depth + 1)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort(compare).map((key) =>
    `${JSON.stringify(key)}:${canonical(record[key], depth + 1)}`).join(",")}}`;
}
function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
function depth(value: unknown, level = 0): number {
  if (level > MAX_DEPTH) throw new RangeError("document depth limit");
  if (!value || typeof value !== "object") return level;
  const children = Array.isArray(value) ? value : Object.values(value);
  for (const child of children) depth(child, level + 1);
  return level;
}
function ownData(object: object, key: string, label: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor || !("value" in descriptor)) {
    throw new TypeError(`${label}.${key} accessor or missing`);
  }
  return descriptor.value;
}
function exactDocument(value: RawDocument): void {
  if (Object.getOwnPropertySymbols(value).length) {
    throw new TypeError("document symbol property");
  }
  const expected = ["canonicalBytes", "id", "revision", "schemaId", "schemaVersion"];
  if (Object.getOwnPropertyNames(value).sort().join("\0") !== expected.sort().join("\0")) {
    throw new TypeError("document extra or missing field");
  }
  for (const field of expected) ownData(value, field, "document");
}
function copyFreeze<T>(value: T): T {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item) => copyFreeze(item))) as T;
  }
  const output: Record<string, unknown> = {};
  for (const key of Object.keys(value as object)) {
    output[key] = copyFreeze((value as Record<string, unknown>)[key]);
  }
  return Object.freeze(output) as T;
}
function inspectDocument(document: RawDocument): {
  references: readonly RefFence[]; count: number;
} {
  exactDocument(document);
  const sourceBytes = ownData(document, "canonicalBytes", "document");
  if (!(sourceBytes instanceof Uint8Array) ||
      sourceBytes.byteLength > DOCUMENT_BYTE_LIMIT) {
    throw new RangeError("document byte limit");
  }
  const parsed = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(sourceBytes)) as unknown;
  depth(parsed);
  const record = parsed as Record<string, unknown>;
  const resources = record["resources"] as unknown[];
  const references = record["references"] as Record<string, unknown>[];
  const blobs = record["blobUses"] as unknown[];
  const count = resources.length + references.length + blobs.length;
  if (count > DOCUMENT_RECORD_LIMIT) throw new RangeError("document record limit");
  return {
    count,
    references: references.map((reference) => copyFreeze({
      source: reference["source"] as Id, target: reference["target"] as Id,
      path: reference["path"] as string
    }))
  };
}

export function issueFixtureRegistryOwnerV4(): RegistryOwnerV4 {
  const v3 = issueFixtureRegistryOwnerV3();
  const owner = Object.freeze({ registryDigest: hash(`v4\0${v3.registryDigest}`) });
  registryStates.set(owner, v3);
  return owner;
}
export function issueFixtureDomainOwnerV4(projectId: string, domain: Domain,
  revision: number, documents: readonly RawDocument[]): DomainOwnerV4 {
  let retainedCount = 0;
  const references: RefFence[] = [];
  for (const document of documents) {
    const inspected = inspectDocument(document);
    retainedCount += inspected.count;
    if (retainedCount > PROJECT_RECORD_LIMIT) throw new RangeError("domain retained limit");
    references.push(...inspected.references);
  }
  const v3 = issueFixtureDomainOwnerV3(projectId, domain, revision, documents);
  const owner = Object.freeze({ ...v3 });
  domainStates.set(owner, {
    v3, retainedCount, references: Object.freeze(references)
  });
  return owner;
}
export function enumerateProjectSchemaClosureV4(game: DomainOwnerV4,
  scene: DomainOwnerV4, asset: DomainOwnerV4, data: DomainOwnerV4,
  registry: RegistryOwnerV4): EnumerationOwnerV4 {
  const registryV3 = registryStates.get(registry);
  if (!registryV3) throw new TypeError("forged registry");
  const owners = [game, scene, asset, data];
  const states = owners.map((owner) => {
    const state = domainStates.get(owner);
    if (!state) throw new TypeError("forged domain owner");
    return state;
  });
  const retained = states.reduce((sum, state) => sum + state.retainedCount, 0);
  if (retained > PROJECT_RECORD_LIMIT) throw new RangeError("Project retained limit");
  for (let index = 0; index < states.length; index += 1) {
    const sourceDomain = owners[index]!.domain;
    for (const reference of states[index]!.references) {
      const targetDomain = targetDomains[reference.target.kind];
      if (!targetDomain || !directions[sourceDomain].includes(targetDomain)) {
        throw new RangeError("illegal declared target direction");
      }
    }
  }
  const v3 = enumerateProjectSchemaClosureV3(
    states[0]!.v3, states[1]!.v3, states[2]!.v3, states[3]!.v3, registryV3);
  const strict = inspectProjectSchemaEnumerationV3(v3);
  const fences = owners.map((owner) => copyFreeze({
    domain: owner.domain, revision: owner.revision, indexDigest: owner.indexDigest
  }));
  const projection = copyFreeze({
    resources: strict.resources, references: strict.references,
    blobUses: strict.blobUses, findings: strict.findings,
    fences, registryDigest: registry.registryDigest
  });
  const digest = hash(canonical(projection));
  const owner = Object.freeze({ projectId: v3.projectId, digest, clean: v3.clean });
  enumerationStates.set(owner, projection);
  return owner;
}
export function inspectProjectSchemaEnumerationV4(
  owner: EnumerationOwnerV4): Projection {
  const projection = enumerationStates.get(owner);
  if (!projection) throw new TypeError("forged enumeration owner");
  return copyFreeze(projection);
}
