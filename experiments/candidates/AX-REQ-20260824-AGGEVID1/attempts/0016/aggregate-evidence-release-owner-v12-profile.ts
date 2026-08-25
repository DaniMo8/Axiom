import { hash as oneShotHash } from "node:crypto";
const HASH = /^[a-f0-9]{64}$/u, CONTRACT = /^AX-[A-Z]{3}-\d{3}$/u;
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MAX_RELEASES = 256, MAX_ROWS = 4096, MAX_FILE = 67_108_864;
const MAX_BYTES = 1_073_741_824, MAX_CANONICAL = 16_777_216;
const encoder = new TextEncoder(), compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export type AggregateEvidenceProfileV1 = Readonly<{ descriptorPathPreflightMs: number;
  expectedEvidenceEmitEncodeMs: number; artifactCopyMs: number; spanHashMs: number;
  evidenceCopyCompareMs: number; evidenceHashMs: number; aggregateEmitMs: number;
  aggregateHashMs: number; ownerConstructionRegistrationMs: number; fullIssueMs: number;
  releaseCount: number; outputRowCount: number; copiedBytes: number; hashedBytes: number }>;
type MutableProfile = { -readonly [K in keyof AggregateEvidenceProfileV1]: number };
const blankProfile = (): MutableProfile => ({ descriptorPathPreflightMs: 0, expectedEvidenceEmitEncodeMs: 0,
  artifactCopyMs: 0, spanHashMs: 0, evidenceCopyCompareMs: 0, evidenceHashMs: 0, aggregateEmitMs: 0,
  aggregateHashMs: 0, ownerConstructionRegistrationMs: 0, fullIssueMs: 0, releaseCount: 0,
  outputRowCount: 0, copiedBytes: 0, hashedBytes: 0 });
export interface VerifiedReleaseBatchOwnerV12 { readonly releaseId: string;
  readonly releaseCount: number; readonly outputRowCount: number;
  readonly uniqueOutputCount: number; readonly retainedSourceBytes: 0 }
export interface AggregateReleaseOwnerV12 { readonly releaseId: string;
  readonly aggregatePublicationSha256: string; readonly releaseCount: number;
  readonly outputRowCount: number; readonly uniqueOutputCount: number;
  readonly retainedSourceBytes: 0 }
export interface AggregateBindingOwnerV12 { readonly projectId: string;
  readonly expectedRevision: number; readonly nextRevision: number;
  readonly aggregatePublicationSha256: string }
type Meta = Readonly<{ path: string; sha256: string }>;
type Row = Readonly<{ contractId: string; releaseId: string; pFinal: Meta;
  pTemplate: Meta; outputInventory: readonly Meta[]; evidenceSha256: string }>;
type ReleaseState = { readonly releaseId: string; readonly aggregatePublicationSha256: string;
  rows: readonly Row[]; outputRowCount: number; uniqueOutputCount: number };
type BatchState = { readonly aggregate: AggregateReleaseOwnerV12;
  readonly releaseId: string; readonly releaseCount: number;
  readonly outputRowCount: number; readonly uniqueOutputCount: number;
  consumed: boolean };
type AggregateState = ReleaseState & { active: boolean };
const batches = new WeakMap<object, BatchState>();
const owners = new WeakMap<object, AggregateState>();
const bindings = new WeakMap<object, Readonly<{ projectId: string; expectedRevision: number;
  nextRevision: number; releaseId: string; aggregatePublicationSha256: string }>>();
function own(value: object, key: string, label: string): unknown { const d = Object.getOwnPropertyDescriptor(value, key);
  if (!d || !("value" in d)) throw new TypeError(`${label}.${key} accessor`); return d.value; }
function exact(value: unknown, fields: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype ||
      !Object.isFrozen(value) || Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} shape`);
  if (Object.getOwnPropertyNames(value).length !== fields.length) throw new TypeError(`${label} fields`);
  for (const field of fields) own(value, field, label);
  return value as Record<string, unknown>; }
function dense(value: unknown, max: number, label: string, allowEmpty = false): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || !Object.isFrozen(value) ||
      Object.getOwnPropertySymbols(value).length)
    throw new TypeError(`${label} array`);
  const length = own(value, "length", label);
  if (!Number.isSafeInteger(length) || (length as number) < (allowEmpty ? 0 : 1) || (length as number) > max)
    throw new RangeError(`${label} count`);
  if (Object.getOwnPropertyNames(value).length !== (length as number) + 1) throw new TypeError(`${label} adorned`);
  for (let i = 0; i < (length as number); i++) own(value, String(i), label);
  return value; }
function portablePath(value: unknown, label: string): string {
  if (typeof value !== "string" || value !== value.normalize("NFC") || value.length < 1 || value.length > 1024 ||
      /[\\:\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u.test(value) || value.startsWith("/"))
    throw new RangeError(`${label} path`);
  let bad = false; for (let i = 0; i < value.length; i++) { const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) { const next = value.charCodeAt(++i); if (!(next >= 0xdc00 && next <= 0xdfff)) bad = true; }
    else if (code >= 0xdc00 && code <= 0xdfff) bad = true; }
  for (const char of value) { const code = char.codePointAt(0)!;
    if ((code >= 0xfdd0 && code <= 0xfdef) || (code & 0xffff) >= 0xfffe) bad = true; }
  const reserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;
  if (bad || value.split("/").some(part => !part || part === "." || part === ".." ||
      /[. ]$/u.test(part) || reserved.test(part))) throw new RangeError(`${label} path`);
  return value; }
type PreRef = Readonly<{ path: string; sha256: string; bytes: Uint8Array; byteLength: number }>;
function preBytes(value: unknown, label: string): Readonly<{ bytes: Uint8Array; byteLength: number }> {
  if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype ||
      Object.getPrototypeOf(value.buffer) !== ArrayBuffer.prototype) throw new RangeError(`${label} bytes`);
  let length: number; try { length = value.byteLength; } catch { throw new RangeError(`${label} detached`); }
  const buffer = value.buffer as ArrayBuffer & { resizable?: boolean };
  if (length < 1 || length > MAX_FILE || buffer.resizable === true) throw new RangeError(`${label} bytes`);
  return { bytes: value, byteLength: length }; }
function preRef(value: unknown, label: string): PreRef { const row = exact(value, ["path", "sha256", "bytes"], label);
  if (typeof row["sha256"] !== "string" || !HASH.test(row["sha256"])) throw new RangeError(`${label} digest`);
  return { path: portablePath(row["path"], label), sha256: row["sha256"], ...preBytes(row["bytes"], label) }; }
const meta = (value: PreRef): Meta => Object.freeze({ path: value.path, sha256: value.sha256 });
const quoted = (value: string): string => JSON.stringify(value);
const metaLines = (value: Meta, indent: string): string =>
  `{\n${indent}  "path": ${quoted(value.path)},\n${indent}  "sha256": ${quoted(value.sha256)}\n${indent}}`;
function emitEvidence(pFinal: Meta, pTemplate: Meta, outputs: readonly Meta[]): string {
  const inventory = outputs.length === 0 ? "[]" :
    `[\n${outputs.map(value => `    ${metaLines(value, "    ")}`).join(",\n")}\n  ]`;
  return `{\n  "pFinal": ${metaLines(pFinal, "  ")},\n  "pTemplate": ${metaLines(pTemplate, "  ")},\n` +
    `  "outputInventory": ${inventory}\n}\n`;
}
function rowLines(value: Row): string {
  const inventory = value.outputInventory.length === 0 ? "[]" :
    `[\n${value.outputInventory.map(item => `        ${metaLines(item, "        ")}`).join(",\n")}\n      ]`;
  return `    {\n      "contractId": ${quoted(value.contractId)},\n      "releaseId": ${quoted(value.releaseId)},\n` +
    `      "pFinal": ${metaLines(value.pFinal, "      ")},\n      "pTemplate": ${metaLines(value.pTemplate, "      ")},\n` +
    `      "outputInventory": ${inventory},\n      "evidenceSha256": ${quoted(value.evidenceSha256)}\n    }`;
}
function emitAggregate(releaseId: string, releases: readonly Row[]): string {
  const rows = releases.length === 0 ? "[]" : `[\n${releases.map(rowLines).join(",\n")}\n  ]`;
  return `{\n  "releaseId": ${quoted(releaseId)},\n  "releases": ${rows}\n}\n`;
}
const digest = (bytes: Uint8Array) => oneShotHash("sha256", bytes, "hex");
function copy(value: PreRef, label: string, profile: MutableProfile | null): Uint8Array { let bytes: Uint8Array;
  const copyStart = performance.now();
  try { bytes = Uint8Array.prototype.slice.call(value.bytes) as Uint8Array; } catch { throw new RangeError(`${label} detached`); }
  if (profile) { profile.artifactCopyMs += performance.now() - copyStart; profile.copiedBytes += bytes.byteLength; }
  const hashStart = performance.now(), actual = digest(bytes);
  if (profile) { profile.spanHashMs += performance.now() - hashStart; profile.hashedBytes += bytes.byteLength; }
  if (bytes.byteLength !== value.byteLength || actual !== value.sha256) throw new RangeError(`${label} bytes disagree`);
  return bytes; }
function issueVerifiedReleaseBatchOwnerV12Internal(
  value: unknown, profile: MutableProfile | null): VerifiedReleaseBatchOwnerV12 {
  const fullStart = performance.now(), firstDescriptorStart = performance.now();
  const root = exact(value, ["format", "releaseId", "releases"], "aggregate release");
  if (root["format"] !== "AXCAPAGGLOAD1" || typeof root["releaseId"] !== "string" || !UUID7.test(root["releaseId"]))
    throw new RangeError("aggregate release identity");
  const releaseId = root["releaseId"], source = dense(root["releases"], MAX_RELEASES, "releases");
  if (profile) profile.descriptorPathPreflightMs += performance.now() - firstDescriptorStart;
  const pre: Array<Readonly<{ contractId: string; pFinal: PreRef; pTemplate: PreRef;
    outputs: readonly PreRef[]; evidenceSha256: string; evidence: Uint8Array; evidenceLength: number;
    expectedEvidence: Uint8Array }>> = new Array(source.length);
  let outputRows = 0, bytes = 0, prior = ""; const claimedPaths = new Map<string, string>();
  const add = (amount: number) => { bytes += amount;
    if (!Number.isSafeInteger(bytes) || bytes > MAX_BYTES) throw new RangeError("aggregate bytes exceed limit"); };
  for (let i = 0; i < source.length; i++) { const descriptorStart = performance.now(), row = exact(source[i], ["contractId", "releaseId", "pFinal",
    "pTemplate", "outputInventory", "evidenceSha256", "evidenceBytes"], `release[${i}]`);
    if (typeof row["contractId"] !== "string" || !CONTRACT.test(row["contractId"]) || row["releaseId"] !== releaseId ||
        compare(prior, row["contractId"]) >= 0) throw new RangeError("mixed duplicate or unsorted release");
    const pFinal = preRef(row["pFinal"], `release[${i}].pFinal`), pTemplate = preRef(row["pTemplate"], `release[${i}].pTemplate`);
    add(pFinal.byteLength); add(pTemplate.byteLength);
    const rawOutputs = dense(row["outputInventory"], MAX_ROWS, `release[${i}].outputs`),
      outputs: PreRef[] = new Array(rawOutputs.length);
    outputRows += rawOutputs.length; if (outputRows > MAX_ROWS) throw new RangeError("aggregate output rows exceed 4096");
    for (let j = 0; j < rawOutputs.length; j++) { const output = preRef(rawOutputs[j], `release[${i}].outputs[${j}]`);
      if (j && compare(outputs[j - 1]!.path, output.path) >= 0) throw new RangeError("output paths not unique sorted");
      const claimed = claimedPaths.get(output.path);
      if (claimed && claimed !== output.sha256) throw new RangeError("cross-release output path conflict");
      claimedPaths.set(output.path, output.sha256);
      add(output.byteLength); outputs[j] = output; }
    const evidence = preBytes(row["evidenceBytes"], `release[${i}].evidence`); add(evidence.byteLength);
    if (typeof row["evidenceSha256"] !== "string" || !HASH.test(row["evidenceSha256"])) throw new RangeError("evidence digest");
    if (profile) profile.descriptorPathPreflightMs += performance.now() - descriptorStart;
    const emitStart = performance.now();
    const expectedEvidence = encoder.encode(emitEvidence(meta(pFinal), meta(pTemplate), outputs.map(meta)));
    if (profile) profile.expectedEvidenceEmitEncodeMs += performance.now() - emitStart;
    if (expectedEvidence.byteLength > MAX_CANONICAL) throw new RangeError("canonical evidence limit");
    pre[i] = { contractId: row["contractId"], pFinal, pTemplate, outputs, evidenceSha256: row["evidenceSha256"],
      evidence: evidence.bytes, evidenceLength: evidence.byteLength, expectedEvidence }; prior = row["contractId"]; }
  for (const item of pre) if (item.evidenceLength !== item.expectedEvidence.byteLength)
    throw new RangeError("evidence bytes or canonical length disagree");
  const rows: Row[] = new Array<Row>(pre.length);
  for (let i = 0; i < pre.length; i++) { const item = pre[i]!, finalBytes = copy(item.pFinal, "P-final", profile),
    templateBytes = copy(item.pTemplate, "P-template", profile);
    void finalBytes; void templateBytes; const outputs = new Array<Meta>(item.outputs.length);
    for (let j = 0; j < item.outputs.length; j++) { const output = item.outputs[j]!;
      void copy(output, `output[${j}]`, profile); outputs[j] = meta(output); }
    const evidenceStart = performance.now();
    let evidence: Uint8Array; try { evidence = Uint8Array.prototype.slice.call(item.evidence) as Uint8Array; }
    catch { throw new RangeError("evidence detached"); }
    const evidenceShapeMatches = evidence.byteLength === item.evidenceLength &&
      evidence.byteLength === item.expectedEvidence.byteLength && !evidence.some((byte, j) => byte !== item.expectedEvidence[j]);
    if (profile) { profile.evidenceCopyCompareMs += performance.now() - evidenceStart; profile.copiedBytes += evidence.byteLength; }
    const evidenceHashStart = performance.now(), evidenceDigest = digest(evidence);
    if (profile) { profile.evidenceHashMs += performance.now() - evidenceHashStart; profile.hashedBytes += evidence.byteLength; }
    if (!evidenceShapeMatches || evidenceDigest !== item.evidenceSha256)
      throw new RangeError("evidence bytes or digest disagree");
    rows[i] = Object.freeze({ contractId: item.contractId, releaseId, pFinal: meta(item.pFinal),
      pTemplate: meta(item.pTemplate), outputInventory: Object.freeze(outputs), evidenceSha256: item.evidenceSha256 }); }
  const frozen = Object.freeze(rows), aggregateEmitStart = performance.now(),
    aggregateBytes = encoder.encode(emitAggregate(releaseId, frozen));
  if (profile) profile.aggregateEmitMs += performance.now() - aggregateEmitStart;
  if (aggregateBytes.byteLength > MAX_CANONICAL) throw new RangeError("aggregate canonical limit");
  const aggregateHashStart = performance.now(), aggregatePublicationSha256 = digest(aggregateBytes);
  if (profile) { profile.aggregateHashMs += performance.now() - aggregateHashStart; profile.hashedBytes += aggregateBytes.byteLength; }
  const ownerStart = performance.now(), aggregate = Object.freeze({ releaseId,
    aggregatePublicationSha256, releaseCount: frozen.length, outputRowCount: outputRows,
    uniqueOutputCount: claimedPaths.size, retainedSourceBytes: 0 as const });
  const batch = Object.freeze({ releaseId, releaseCount: frozen.length,
    outputRowCount: outputRows, uniqueOutputCount: claimedPaths.size,
    retainedSourceBytes: 0 as const });
  owners.set(aggregate, { releaseId, aggregatePublicationSha256, rows: frozen,
    outputRowCount: outputRows, uniqueOutputCount: claimedPaths.size, active: false });
  batches.set(batch, { aggregate, releaseId, releaseCount: frozen.length,
    outputRowCount: outputRows, uniqueOutputCount: claimedPaths.size, consumed: false });
  if (profile) { profile.ownerConstructionRegistrationMs += performance.now() - ownerStart;
    profile.fullIssueMs = performance.now() - fullStart; profile.releaseCount = frozen.length;
    profile.outputRowCount = outputRows; }
  return batch; }
export function issueVerifiedReleaseBatchOwnerV12(value: unknown): VerifiedReleaseBatchOwnerV12 {
  return issueVerifiedReleaseBatchOwnerV12Internal(value, null); }
export function profileVerifiedReleaseBatchOwnerV12(value: unknown): Readonly<{
  batch: VerifiedReleaseBatchOwnerV12; profile: AggregateEvidenceProfileV1 }> {
  const profile = blankProfile(), batch = issueVerifiedReleaseBatchOwnerV12Internal(value, profile);
  return Object.freeze({ batch, profile: Object.freeze({ ...profile }) }); }
export function activateAggregateReleaseOwnerV12(
  batch: VerifiedReleaseBatchOwnerV12): AggregateReleaseOwnerV12 {
  const batchState = batches.get(batch as object);
  if (!batchState || batchState.consumed) {
    throw new TypeError("verified release batch is foreign or consumed");
  }
  const aggregateState = owners.get(batchState.aggregate as object)!;
  aggregateState.active = true;
  batchState.consumed = true;
  return batchState.aggregate;
}
export function bindAggregateReleaseOwnerV12(release: AggregateReleaseOwnerV12, projectId: unknown,
  expectedRevision: unknown): AggregateBindingOwnerV12 { const state = owners.get(release as object);
  if (!state || !state.active) throw new TypeError("foreign or inactive release owner");
  if (typeof projectId !== "string" || !UUID7.test(projectId) || !Number.isSafeInteger(expectedRevision) ||
      (expectedRevision as number) < 0 || expectedRevision === Number.MAX_SAFE_INTEGER) throw new RangeError("binding invalid");
  const owner = Object.freeze({ projectId, expectedRevision: expectedRevision as number,
    nextRevision: (expectedRevision as number) + 1, aggregatePublicationSha256: state.aggregatePublicationSha256 });
  bindings.set(owner, { ...owner, releaseId: state.releaseId }); return owner; }
const deep = <T>(value: T): T => !value || typeof value !== "object" ? value : Array.isArray(value)
  ? Object.freeze(value.map(deep)) as T : Object.freeze(Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, deep(v)]))) as T;
export function inspectAggregateReleaseOwnerV12(owner: AggregateReleaseOwnerV12) { const state = owners.get(owner as object);
  if (!state || !state.active) throw new TypeError("foreign or inactive release owner");
  const { active: _active, ...projection } = state;
  return deep({ ...projection, retainedSourceBytes: 0 as const }); }
export function inspectVerifiedReleaseBatchOwnerV12(owner: VerifiedReleaseBatchOwnerV12) {
  const state = batches.get(owner as object);
  if (!state) throw new TypeError("foreign verified release batch");
  return Object.freeze({ releaseId: state.releaseId,
    releaseCount: state.releaseCount, outputRowCount: state.outputRowCount,
    uniqueOutputCount: state.uniqueOutputCount, consumed: state.consumed,
    retainedSourceBytes: 0 as const });
}
export function inspectAggregateBindingOwnerV12(owner: AggregateBindingOwnerV12) { const state = bindings.get(owner as object);
  if (!state) throw new TypeError("foreign binding owner"); return deep(state); }





