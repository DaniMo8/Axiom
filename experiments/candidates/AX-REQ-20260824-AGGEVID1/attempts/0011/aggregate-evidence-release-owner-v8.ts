import { createHash } from "node:crypto";
const HASH = /^[a-f0-9]{64}$/u, CONTRACT = /^AX-[A-Z]{3}-\d{3}$/u;
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const MAX_RELEASES = 256, MAX_ROWS = 4096, MAX_FILE = 67_108_864;
const MAX_BYTES = 1_073_741_824, MAX_CANONICAL = 16_777_216;
const encoder = new TextEncoder(), compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export interface VerifiedReleaseBatchOwnerV8 { readonly releaseId: string;
  readonly releaseCount: number; readonly outputRowCount: number;
  readonly uniqueOutputCount: number; readonly retainedSourceBytes: 0 }
export interface AggregateReleaseOwnerV8 { readonly releaseId: string;
  readonly aggregatePublicationSha256: string; readonly releaseCount: number;
  readonly outputRowCount: number; readonly uniqueOutputCount: number;
  readonly retainedSourceBytes: 0 }
export interface AggregateBindingOwnerV8 { readonly projectId: string;
  readonly expectedRevision: number; readonly nextRevision: number;
  readonly aggregatePublicationSha256: string }
type Meta = Readonly<{ path: string; sha256: string }>;
type Row = Readonly<{ contractId: string; releaseId: string; pFinal: Meta;
  pTemplate: Meta; outputInventory: readonly Meta[]; evidenceSha256: string }>;
type ReleaseState = { readonly releaseId: string; readonly aggregatePublicationSha256: string;
  rows: readonly Row[]; outputRowCount: number; uniqueOutputCount: number };
type BatchState = { readonly aggregate: AggregateReleaseOwnerV8;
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
  if (Object.getOwnPropertyNames(value).sort(compare).join("\0") !== [...fields].sort(compare).join("\0"))
    throw new TypeError(`${label} fields`);
  return Object.fromEntries(fields.map(field => [field, own(value, field, label)])); }
function dense(value: unknown, max: number, label: string, allowEmpty = false): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || !Object.isFrozen(value) ||
      Object.getOwnPropertySymbols(value).length)
    throw new TypeError(`${label} array`);
  const length = own(value, "length", label);
  if (!Number.isSafeInteger(length) || (length as number) < (allowEmpty ? 0 : 1) || (length as number) > max)
    throw new RangeError(`${label} count`);
  const names = ["length", ...Array.from({ length: length as number }, (_, i) => String(i))].sort(compare);
  if (Object.getOwnPropertyNames(value).sort(compare).join("\0") !== names.join("\0")) throw new TypeError(`${label} adorned`);
  return Array.from({ length: length as number }, (_, i) => own(value, String(i), label)); }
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
const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const digest = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
function copy(value: PreRef, label: string): Uint8Array { let bytes: Uint8Array;
  try { bytes = Uint8Array.prototype.slice.call(value.bytes) as Uint8Array; } catch { throw new RangeError(`${label} detached`); }
  if (bytes.byteLength !== value.byteLength || digest(bytes) !== value.sha256) throw new RangeError(`${label} bytes disagree`);
  return bytes; }
function scanRecord(value: unknown, fields: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype ||
      !Object.isFrozen(value) || Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} shape`);
  const names = Object.getOwnPropertyNames(value);
  if (names.length !== fields.length) throw new TypeError(`${label} fields`);
  for (const field of fields) { const descriptor = Object.getOwnPropertyDescriptor(value, field);
    if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label}.${field} accessor`);
  }
  return value as Record<string, unknown>; }
function scanArray(value: unknown, max: number, label: string, allowEmpty = false): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || !Object.isFrozen(value) ||
      Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} array`);
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length"), length = lengthDescriptor?.value;
  if (!Number.isSafeInteger(length) || length < (allowEmpty ? 0 : 1) || length > max) throw new RangeError(`${label} count`);
  if (Object.getOwnPropertyNames(value).length !== length + 1) throw new TypeError(`${label} adorned`);
  for (let i = 0; i < length; i++) { const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label} accessor`); }
  return value as readonly unknown[];
}
function scanByteView(value: unknown, label: string): number {
  if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype ||
      Object.getPrototypeOf(value.buffer) !== ArrayBuffer.prototype) throw new RangeError(`${label} bytes`);
  let length: number; try { length = value.byteLength; } catch { throw new RangeError(`${label} detached`); }
  if (length < 1 || length > MAX_FILE || (value.buffer as ArrayBuffer & { resizable?: boolean }).resizable === true)
    throw new RangeError(`${label} bytes`);
  return length;
}
function completePreflight(value: unknown): void {
  const root = scanRecord(value, ["format", "releaseId", "releases"], "aggregate release");
  if (root["format"] !== "AXCAPAGGLOAD1" || typeof root["releaseId"] !== "string" || !UUID7.test(root["releaseId"]))
    throw new RangeError("aggregate release identity");
  const releases = scanArray(root["releases"], MAX_RELEASES, "releases");
  let total = 0, outputRows = 0, previousContract = "";
  const add = (amount: number) => { total += amount;
    if (!Number.isSafeInteger(total) || total > MAX_BYTES) throw new RangeError("aggregate bytes exceed limit"); };
  for (let i = 0; i < releases.length; i++) {
    const row = scanRecord(releases[i], ["contractId", "releaseId", "pFinal", "pTemplate", "outputInventory",
      "evidenceSha256", "evidenceBytes"], `release[${i}]`);
    if (typeof row["contractId"] !== "string" || !CONTRACT.test(row["contractId"]) ||
        row["releaseId"] !== root["releaseId"] || compare(previousContract, row["contractId"]) >= 0)
      throw new RangeError("mixed duplicate or unsorted release");
    previousContract = row["contractId"];
    for (const key of ["pFinal", "pTemplate"] as const) { const ref = scanRecord(row[key], ["path", "sha256", "bytes"],
      `release[${i}].${key}`); portablePath(ref["path"], key); if (typeof ref["sha256"] !== "string" || !HASH.test(ref["sha256"]))
        throw new RangeError(`${key} digest`); add(scanByteView(ref["bytes"], key)); }
    const outputs = scanArray(row["outputInventory"], MAX_ROWS, `release[${i}].outputs`);
    outputRows += outputs.length; if (outputRows > MAX_ROWS) throw new RangeError("aggregate output rows exceed 4096");
    let previousPath = "";
    for (let j = 0; j < outputs.length; j++) { const ref = scanRecord(outputs[j], ["path", "sha256", "bytes"], `output[${j}]`);
      const path = portablePath(ref["path"], `output[${j}]`), sha = ref["sha256"];
      if (typeof sha !== "string" || !HASH.test(sha) || (j && compare(previousPath, path) >= 0))
        throw new RangeError("output paths not unique sorted");
      previousPath = path; add(scanByteView(ref["bytes"], `output[${j}]`)); }
    if (typeof row["evidenceSha256"] !== "string" || !HASH.test(row["evidenceSha256"])) throw new RangeError("evidence digest");
    add(scanByteView(row["evidenceBytes"], `release[${i}].evidence`));
  }
}
export function issueVerifiedReleaseBatchOwnerV8(
  value: unknown): VerifiedReleaseBatchOwnerV8 {
  completePreflight(value);
  const root = exact(value, ["format", "releaseId", "releases"], "aggregate release");
  if (root["format"] !== "AXCAPAGGLOAD1" || typeof root["releaseId"] !== "string" || !UUID7.test(root["releaseId"]))
    throw new RangeError("aggregate release identity");
  const releaseId = root["releaseId"], source = dense(root["releases"], MAX_RELEASES, "releases");
  const pre: Array<Readonly<{ contractId: string; pFinal: PreRef; pTemplate: PreRef;
    outputs: readonly PreRef[]; evidenceSha256: string; evidence: Uint8Array; evidenceLength: number }>> = [];
  let outputRows = 0, bytes = 0, prior = ""; const claimedPaths = new Map<string, string>();
  const add = (amount: number) => { bytes += amount;
    if (!Number.isSafeInteger(bytes) || bytes > MAX_BYTES) throw new RangeError("aggregate bytes exceed limit"); };
  for (let i = 0; i < source.length; i++) { const row = exact(source[i], ["contractId", "releaseId", "pFinal",
    "pTemplate", "outputInventory", "evidenceSha256", "evidenceBytes"], `release[${i}]`);
    if (typeof row["contractId"] !== "string" || !CONTRACT.test(row["contractId"]) || row["releaseId"] !== releaseId ||
        compare(prior, row["contractId"]) >= 0) throw new RangeError("mixed duplicate or unsorted release");
    const pFinal = preRef(row["pFinal"], `release[${i}].pFinal`), pTemplate = preRef(row["pTemplate"], `release[${i}].pTemplate`);
    add(pFinal.byteLength); add(pTemplate.byteLength);
    const rawOutputs = dense(row["outputInventory"], MAX_ROWS, `release[${i}].outputs`), outputs: PreRef[] = [];
    outputRows += rawOutputs.length; if (outputRows > MAX_ROWS) throw new RangeError("aggregate output rows exceed 4096");
    for (let j = 0; j < rawOutputs.length; j++) { const output = preRef(rawOutputs[j], `release[${i}].outputs[${j}]`);
      if (j && compare(outputs[j - 1]!.path, output.path) >= 0) throw new RangeError("output paths not unique sorted");
      const claimed = claimedPaths.get(output.path);
      if (claimed && claimed !== output.sha256) throw new RangeError("cross-release output path conflict");
      claimedPaths.set(output.path, output.sha256);
      add(output.byteLength); outputs.push(output); }
    const evidence = preBytes(row["evidenceBytes"], `release[${i}].evidence`); add(evidence.byteLength);
    if (typeof row["evidenceSha256"] !== "string" || !HASH.test(row["evidenceSha256"])) throw new RangeError("evidence digest");
    pre.push({ contractId: row["contractId"], pFinal, pTemplate, outputs, evidenceSha256: row["evidenceSha256"],
      evidence: evidence.bytes, evidenceLength: evidence.byteLength }); prior = row["contractId"]; }
  const rows: Row[] = [], global = new Map<string, string>();
  for (let i = 0; i < pre.length; i++) { const item = pre[i]!, finalBytes = copy(item.pFinal, "P-final"), templateBytes = copy(item.pTemplate, "P-template");
    void finalBytes; void templateBytes; const outputs = item.outputs.map((output, j) => { void copy(output, `output[${j}]`);
      const old = global.get(output.path); if (old && old !== output.sha256) throw new RangeError("cross-release output path conflict");
      global.set(output.path, output.sha256); return meta(output); });
    const body = { pFinal: meta(item.pFinal), pTemplate: meta(item.pTemplate), outputInventory: outputs };
    const canonical = encoder.encode(pretty(body)); if (canonical.byteLength > MAX_CANONICAL) throw new RangeError("canonical evidence limit");
    let evidence: Uint8Array; try { evidence = Uint8Array.prototype.slice.call(item.evidence) as Uint8Array; }
    catch { throw new RangeError("evidence detached"); }
    if (evidence.byteLength !== item.evidenceLength || evidence.byteLength !== canonical.byteLength ||
        evidence.some((byte, j) => byte !== canonical[j]) || digest(evidence) !== item.evidenceSha256)
      throw new RangeError("evidence bytes or digest disagree");
    rows.push(Object.freeze({ contractId: item.contractId, releaseId, pFinal: meta(item.pFinal),
      pTemplate: meta(item.pTemplate), outputInventory: Object.freeze(outputs), evidenceSha256: item.evidenceSha256 })); }
  const frozen = Object.freeze(rows), aggregateBytes = encoder.encode(pretty({ releaseId, releases: frozen }));
  if (aggregateBytes.byteLength > MAX_CANONICAL) throw new RangeError("aggregate canonical limit");
  const aggregatePublicationSha256 = digest(aggregateBytes), aggregate = Object.freeze({ releaseId,
    aggregatePublicationSha256, releaseCount: frozen.length, outputRowCount: outputRows,
    uniqueOutputCount: global.size, retainedSourceBytes: 0 as const });
  const batch = Object.freeze({ releaseId, releaseCount: frozen.length,
    outputRowCount: outputRows, uniqueOutputCount: global.size,
    retainedSourceBytes: 0 as const });
  owners.set(aggregate, { releaseId, aggregatePublicationSha256, rows: frozen,
    outputRowCount: outputRows, uniqueOutputCount: global.size, active: false });
  batches.set(batch, { aggregate, releaseId, releaseCount: frozen.length,
    outputRowCount: outputRows, uniqueOutputCount: global.size, consumed: false });
  return batch; }
export function activateAggregateReleaseOwnerV8(
  batch: VerifiedReleaseBatchOwnerV8): AggregateReleaseOwnerV8 {
  const batchState = batches.get(batch as object);
  if (!batchState || batchState.consumed) {
    throw new TypeError("verified release batch is foreign or consumed");
  }
  const aggregateState = owners.get(batchState.aggregate as object)!;
  aggregateState.active = true;
  batchState.consumed = true;
  return batchState.aggregate;
}
export function bindAggregateReleaseOwnerV8(release: AggregateReleaseOwnerV8, projectId: unknown,
  expectedRevision: unknown): AggregateBindingOwnerV8 { const state = owners.get(release as object);
  if (!state || !state.active) throw new TypeError("foreign or inactive release owner");
  if (typeof projectId !== "string" || !UUID7.test(projectId) || !Number.isSafeInteger(expectedRevision) ||
      (expectedRevision as number) < 0 || expectedRevision === Number.MAX_SAFE_INTEGER) throw new RangeError("binding invalid");
  const owner = Object.freeze({ projectId, expectedRevision: expectedRevision as number,
    nextRevision: (expectedRevision as number) + 1, aggregatePublicationSha256: state.aggregatePublicationSha256 });
  bindings.set(owner, { ...owner, releaseId: state.releaseId }); return owner; }
const deep = <T>(value: T): T => !value || typeof value !== "object" ? value : Array.isArray(value)
  ? Object.freeze(value.map(deep)) as T : Object.freeze(Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, deep(v)]))) as T;
export function inspectAggregateReleaseOwnerV8(owner: AggregateReleaseOwnerV8) { const state = owners.get(owner as object);
  if (!state || !state.active) throw new TypeError("foreign or inactive release owner");
  const { active: _active, ...projection } = state;
  return deep({ ...projection, retainedSourceBytes: 0 as const }); }
export function inspectVerifiedReleaseBatchOwnerV8(owner: VerifiedReleaseBatchOwnerV8) {
  const state = batches.get(owner as object);
  if (!state) throw new TypeError("foreign verified release batch");
  return Object.freeze({ releaseId: state.releaseId,
    releaseCount: state.releaseCount, outputRowCount: state.outputRowCount,
    uniqueOutputCount: state.uniqueOutputCount, consumed: state.consumed,
    retainedSourceBytes: 0 as const });
}
export function inspectAggregateBindingOwnerV8(owner: AggregateBindingOwnerV8) { const state = bindings.get(owner as object);
  if (!state) throw new TypeError("foreign binding owner"); return deep(state); }
