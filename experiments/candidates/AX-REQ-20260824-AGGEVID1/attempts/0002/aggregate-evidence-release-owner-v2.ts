import { createHash } from "node:crypto";

const HASH = /^[a-f0-9]{64}$/u;
const CONTRACT = /^AX-[A-Z]{3}-\d{3}$/u;
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MAX_RELEASES = 256, MAX_OUTPUTS_PER_RELEASE = 4096;
const MAX_OUTPUTS = 65_536, MAX_CANONICAL_BYTES = 16_777_216;
const MAX_FILE_BYTES = 67_108_864, MAX_AGGREGATE_FILE_BYTES = 1_073_741_824;

export interface AggregateEvidenceReleaseOwnerV2 {
  readonly releaseId: string;
  readonly aggregatePublicationSha256: string;
  readonly releaseCount: number;
  readonly outputCount: number;
}
export interface AggregateEvidenceBindingOwnerV2 {
  readonly projectId: string;
  readonly expectedRevision: number;
  readonly nextRevision: number;
  readonly aggregatePublicationSha256: string;
}
type Reference = Readonly<{ path: string; sha256: string; bytes: Uint8Array }>;
type Release = Readonly<{ contractId: string; releaseId: string; pFinal: Reference;
  pTemplate: Reference; outputInventory: readonly Reference[]; evidenceSha256: string }>;
type ProjectedRelease = Readonly<{ contractId: string; releaseId: string;
  pFinal: Readonly<{ path: string; sha256: string }>;
  pTemplate: Readonly<{ path: string; sha256: string }>;
  outputInventory: readonly Readonly<{ path: string; sha256: string }>[];
  evidenceSha256: string }>;
type ReleaseState = Readonly<{ releaseId: string; aggregatePublicationSha256: string;
  releases: readonly Release[]; outputCount: number }>;
type BindingState = Readonly<{ projectId: string; expectedRevision: number;
  nextRevision: number; releaseId: string; aggregatePublicationSha256: string }>;
const releases = new WeakMap<object, ReleaseState>();
const bindings = new WeakMap<object, BindingState>();
const compare = (left: string, right: string) => left < right ? -1 : left > right ? 1 : 0;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const sha256Bytes = (value: Uint8Array) => createHash("sha256").update(value).digest("hex");

function own(value: object, key: string, label: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label}.${key} accessor`);
  return descriptor.value;
}
function exact(value: unknown, fields: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype ||
      Object.getOwnPropertySymbols(value).length !== 0) throw new TypeError(`${label} shape`);
  const names = Object.getOwnPropertyNames(value).sort(compare);
  if (names.join("\0") !== [...fields].sort(compare).join("\0")) {
    throw new TypeError(`${label} fields`);
  }
  return Object.fromEntries(fields.map((field) => [field, own(value, field, label)]));
}
function dense(value: unknown, maximum: number, label: string): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      Object.getOwnPropertySymbols(value).length !== 0) throw new TypeError(`${label} array`);
  const length = own(value, "length", label);
  if (!Number.isSafeInteger(length) || (length as number) < 1 ||
      (length as number) > maximum) throw new RangeError(`${label} count`);
  const expected = ["length", ...Array.from({ length: length as number },
    (_, index) => String(index))].sort(compare);
  if (Object.getOwnPropertyNames(value).sort(compare).join("\0") !== expected.join("\0")) {
    throw new TypeError(`${label} adorned`);
  }
  return Array.from({ length: length as number }, (_, index) =>
    own(value, String(index), label));
}
function path(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 1024 ||
      value.startsWith("/") || value.includes("\\") || value.includes("\0") ||
      value.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new RangeError(`${label} path`);
  }
  return value;
}
function copyBytes(value: unknown, label: string): Uint8Array {
  if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype ||
      Object.getPrototypeOf(value.buffer) !== ArrayBuffer.prototype ||
      value.byteLength < 1 || value.byteLength > MAX_FILE_BYTES) {
    throw new RangeError(`${label} bytes`);
  }
  try { return Uint8Array.prototype.slice.call(value) as Uint8Array; }
  catch { throw new RangeError(`${label} detached bytes`); }
}
function reference(value: unknown, label: string): Reference {
  const row = exact(value, ["path", "sha256", "bytes"], label);
  if (typeof row["sha256"] !== "string" || !HASH.test(row["sha256"])) {
    throw new RangeError(`${label} digest`);
  }
  const bytes = copyBytes(row["bytes"], label);
  if (sha256Bytes(bytes) !== row["sha256"]) throw new RangeError(`${label} bytes disagree`);
  return Object.freeze({ path: path(row["path"], label), sha256: row["sha256"], bytes });
}
const referenceProjection = (value: Reference) =>
  Object.freeze({ path: value.path, sha256: value.sha256 });
function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort(compare).map((key) =>
    `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
}
function boundedCanonical(value: unknown): string {
  const result = canonical(value);
  if (new TextEncoder().encode(result).byteLength > MAX_CANONICAL_BYTES) {
    throw new RangeError("aggregate canonical bytes exceed limit");
  }
  return result;
}

export function issueAggregateEvidenceReleaseOwnerV2(
  value: unknown): AggregateEvidenceReleaseOwnerV2 {
  const input = exact(value, ["format", "releaseId", "releases"], "aggregate release");
  if (input["format"] !== "AXCAPAGGLOAD1" || typeof input["releaseId"] !== "string" ||
      !UUID7.test(input["releaseId"])) throw new RangeError("aggregate release identity");
  const releaseId = input["releaseId"], source = dense(input["releases"],
    MAX_RELEASES, "aggregate releases");
  const owned: Release[] = []; let outputCount = 0, totalFileBytes = 0, priorContract = "";
  const retainBytes = (byteLength: number) => {
    totalFileBytes += byteLength;
    if (!Number.isSafeInteger(totalFileBytes) || totalFileBytes > MAX_AGGREGATE_FILE_BYTES) {
      throw new RangeError("aggregate file bytes exceed limit");
    }
  };
  for (let index = 0; index < source.length; index += 1) {
    const row = exact(source[index], ["contractId", "releaseId", "pFinal", "pTemplate",
      "outputInventory", "evidenceSha256", "evidenceBytes"], `release[${index}]`);
    if (typeof row["contractId"] !== "string" || !CONTRACT.test(row["contractId"]) ||
        row["releaseId"] !== releaseId || compare(priorContract, row["contractId"]) >= 0) {
      throw new RangeError("mixed, duplicate, or unsorted release");
    }
    const pFinal = reference(row["pFinal"], `release[${index}].pFinal`);
    const pTemplate = reference(row["pTemplate"], `release[${index}].pTemplate`);
    retainBytes(pFinal.bytes.byteLength); retainBytes(pTemplate.bytes.byteLength);
    const outputSource = dense(row["outputInventory"], MAX_OUTPUTS_PER_RELEASE,
      `release[${index}].outputs`), outputs: Reference[] = [];
    for (let outputIndex = 0; outputIndex < outputSource.length; outputIndex += 1) {
      const output = reference(outputSource[outputIndex],
        `release[${index}].outputs[${outputIndex}]`);
      retainBytes(output.bytes.byteLength); outputs.push(output);
    }
    for (let outputIndex = 1; outputIndex < outputs.length; outputIndex += 1) {
      if (compare(outputs[outputIndex - 1]!.path, outputs[outputIndex]!.path) >= 0) {
        throw new RangeError("output paths must be unique and code-unit sorted");
      }
    }
    outputCount += outputs.length;
    if (!Number.isSafeInteger(outputCount) || outputCount > MAX_OUTPUTS) {
      throw new RangeError("aggregate output count exceeds limit");
    }
    const evidenceBody = { pFinal: referenceProjection(pFinal),
      pTemplate: referenceProjection(pTemplate),
      outputInventory: outputs.map(referenceProjection) };
    const canonicalEvidence = new TextEncoder().encode(boundedCanonical(evidenceBody));
    const evidenceBytes = copyBytes(row["evidenceBytes"], `release[${index}].evidence`);
    retainBytes(evidenceBytes.byteLength);
    if (evidenceBytes.byteLength !== canonicalEvidence.byteLength ||
        evidenceBytes.some((byte, byteIndex) => byte !== canonicalEvidence[byteIndex])) {
      throw new RangeError("evidence bytes are not exact canonical evidence");
    }
    const evidenceSha256 = sha256Bytes(evidenceBytes);
    if (typeof row["evidenceSha256"] !== "string" || row["evidenceSha256"] !== evidenceSha256) {
      throw new RangeError("evidence chain substitution");
    }
    owned.push(Object.freeze({ contractId: row["contractId"], releaseId, pFinal,
      pTemplate, outputInventory: Object.freeze(outputs), evidenceSha256 }));
    priorContract = row["contractId"];
  }
  const frozen = Object.freeze(owned);
  const aggregateProjection = frozen.map((item) => ({ contractId: item.contractId,
    releaseId: item.releaseId, pFinal: referenceProjection(item.pFinal),
    pTemplate: referenceProjection(item.pTemplate),
    outputInventory: item.outputInventory.map(referenceProjection),
    evidenceSha256: item.evidenceSha256 }));
  const aggregatePublicationSha256 = sha256(boundedCanonical({ releaseId,
    releases: aggregateProjection }));
  const owner = Object.freeze({ releaseId, aggregatePublicationSha256,
    releaseCount: frozen.length, outputCount });
  releases.set(owner, { releaseId, aggregatePublicationSha256,
    releases: frozen, outputCount });
  return owner;
}

export function bindAggregateEvidenceReleaseOwnerV2(release: AggregateEvidenceReleaseOwnerV2,
  projectId: unknown, expectedRevision: unknown): AggregateEvidenceBindingOwnerV2 {
  const state = releases.get(release as object);
  if (!state) throw new TypeError("aggregate release owner is foreign");
  if (typeof projectId !== "string" || !UUID7.test(projectId) ||
      !Number.isSafeInteger(expectedRevision) || (expectedRevision as number) < 0 ||
      expectedRevision === Number.MAX_SAFE_INTEGER) throw new RangeError("Project binding invalid");
  const nextRevision = (expectedRevision as number) + 1;
  const owner = Object.freeze({ projectId, expectedRevision: expectedRevision as number,
    nextRevision, aggregatePublicationSha256: state.aggregatePublicationSha256 });
  bindings.set(owner, { projectId, expectedRevision: expectedRevision as number,
    nextRevision, releaseId: state.releaseId,
    aggregatePublicationSha256: state.aggregatePublicationSha256 });
  return owner;
}

function copy<T>(value: T): T {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return Object.freeze(value.map(copy)) as T;
  return Object.freeze(Object.fromEntries(Object.entries(value as object).map(([key, item]) =>
    [key, copy(item)]))) as T;
}
export function inspectAggregateEvidenceReleaseOwnerV2(
  owner: AggregateEvidenceReleaseOwnerV2): Readonly<{ releaseId: string;
    aggregatePublicationSha256: string; releases: readonly ProjectedRelease[] }> {
  const state = releases.get(owner as object);
  if (!state) throw new TypeError("aggregate release owner is foreign");
  return copy({ releaseId: state.releaseId,
    aggregatePublicationSha256: state.aggregatePublicationSha256,
    releases: state.releases.map((item) => ({ contractId: item.contractId,
      releaseId: item.releaseId, pFinal: referenceProjection(item.pFinal),
      pTemplate: referenceProjection(item.pTemplate),
      outputInventory: item.outputInventory.map(referenceProjection),
      evidenceSha256: item.evidenceSha256 })) });
}
export function inspectAggregateEvidenceBindingOwnerV2(
  owner: AggregateEvidenceBindingOwnerV2): Readonly<BindingState> {
  const state = bindings.get(owner as object);
  if (!state) throw new TypeError("aggregate binding owner is foreign");
  return copy(state);
}
