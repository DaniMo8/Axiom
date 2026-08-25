import { createHash } from "node:crypto";
import { inspectAggregateReleaseOwnerV3, issueAggregateReleaseOwnerV3 }
  from "../0003/aggregate-evidence-release-owner-v3.ts";
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
export interface PublicationReleaseChainOwnerV5 { readonly releaseId: string;
  readonly contractId: string; readonly evidenceSha256: string; readonly outputCount: number }
export interface AggregateReleaseOwnerV5 { readonly releaseId: string;
  readonly aggregatePublicationSha256: string; readonly releaseCount: number;
  readonly outputRowCount: number; readonly uniqueOutputCount: number; readonly retainedSourceBytes: 0 }
type Meta = Readonly<{ path: string; sha256: string }>;
type Row = Readonly<{ contractId: string; releaseId: string; pFinal: Meta; pTemplate: Meta;
  outputInventory: readonly Meta[]; evidenceSha256: string }>;
export function createAggregateEvidenceOwnerFactoryV5() {
  const chains = new WeakMap<object, { row: Row; used: boolean; verifiedInputBytes: number }>();
  const aggregates = new WeakMap<object, Readonly<{ releaseId: string;
    aggregatePublicationSha256: string; rows: readonly Row[]; outputRowCount: number;
    uniqueOutputCount: number }>>();
  const denseOwners = (value: unknown, label: string): readonly unknown[] => {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
        !Object.isFrozen(value) || Object.getOwnPropertySymbols(value).length) throw new TypeError(`${label} array`);
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !("value" in lengthDescriptor) || !Number.isSafeInteger(lengthDescriptor.value) ||
        lengthDescriptor.value < 1 || lengthDescriptor.value > 256) throw new RangeError(`${label} count`);
    const expected = ["length", ...Array.from({ length: lengthDescriptor.value }, (_, index) => String(index))].sort(compare);
    if (Object.getOwnPropertyNames(value).sort(compare).join("\0") !== expected.join("\0"))
      throw new TypeError(`${label} sparse or adorned`);
    return Array.from({ length: lengthDescriptor.value }, (_, index) => { const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label} accessor`); return descriptor.value; });
  };
  const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
  const byteLengthGetter = Object.getOwnPropertyDescriptor(typedArrayPrototype, "byteLength")!.get!;
  const bufferGetter = Object.getOwnPropertyDescriptor(typedArrayPrototype, "buffer")!.get!;
  const byteLength = (value: unknown, label: string) => {
    if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype)
      throw new TypeError(`${label} bytes`);
    let length: number, buffer: ArrayBuffer;
    try { length = byteLengthGetter.call(value) as number; buffer = bufferGetter.call(value) as ArrayBuffer; }
    catch { throw new RangeError(`${label} detached bytes`); }
    if (Object.getPrototypeOf(buffer) !== ArrayBuffer.prototype ||
        (buffer as ArrayBuffer & { resizable?: boolean }).resizable === true || length < 1)
      throw new RangeError(`${label} bytes`);
    return length; };
  const rowBytes = (value: unknown): number => { const row = value as Record<string, unknown>;
    const read = (object: unknown, key: string, label: string) => { if (!object || typeof object !== "object") throw new TypeError(label);
      const descriptor = Object.getOwnPropertyDescriptor(object, key); if (!descriptor || !("value" in descriptor)) throw new TypeError(`${label} accessor`);
      return descriptor.value; };
    const final = read(row, "pFinal", "pFinal"), template = read(row, "pTemplate", "pTemplate");
    const outputs = denseOwners(read(row, "outputInventory", "outputs"), "outputs");
    let total = byteLength(read(final, "bytes", "pFinal"), "pFinal") +
      byteLength(read(template, "bytes", "pTemplate"), "pTemplate") +
      byteLength(read(row, "evidenceBytes", "evidence"), "evidence");
    for (const output of outputs) { total += byteLength(read(output, "bytes", "output"), "output");
      if (!Number.isSafeInteger(total) || total > 1_073_741_824) throw new RangeError("verified input bytes exceed limit"); }
    return total; };
  const issuePublicationReleaseChains = (value: unknown): readonly PublicationReleaseChainOwnerV5[] => {
    const source = denseOwners(value, "publication rows"), releaseId = Object.getOwnPropertyDescriptor(source[0] as object, "releaseId")?.value;
    const counts = source.map(rowBytes), verified = issueAggregateReleaseOwnerV3(Object.freeze({ format: "AXCAPAGGLOAD1",
      releaseId, releases: value })), rows = inspectAggregateReleaseOwnerV3(verified).rows as readonly Row[];
    return Object.freeze(rows.map((row, index) => { const owner = Object.freeze({ releaseId: row.releaseId,
      contractId: row.contractId, evidenceSha256: row.evidenceSha256, outputCount: row.outputInventory.length });
      chains.set(owner, { row, used: false, verifiedInputBytes: counts[index]! }); return owner; }));
  };
  const composeAggregateRelease = (value: unknown): AggregateReleaseOwnerV5 => {
    const source = denseOwners(value, "chain owners");
    const states = source.map(owner => chains.get(owner as object));
    if (states.some(state => !state || state.used)) throw new TypeError("foreign or replayed chain owner");
    let verifiedInputBytes = 0; for (const state of states) { verifiedInputBytes += state!.verifiedInputBytes;
      if (!Number.isSafeInteger(verifiedInputBytes) || verifiedInputBytes > 1_073_741_824)
        throw new RangeError("aggregate verified input bytes exceed 1 GiB"); }
    const rows = states.map(state => state!.row), releaseId = rows[0]!.releaseId;
    let outputRowCount = 0, prior = ""; const paths = new Map<string, string>();
    for (const row of rows) { if (row.releaseId !== releaseId || compare(prior, row.contractId) >= 0)
      throw new RangeError("mixed duplicate or unsorted chain owners");
      outputRowCount += row.outputInventory.length;
      if (outputRowCount > 4096) throw new RangeError("aggregate output rows exceed 4096");
      for (const output of row.outputInventory) { const old = paths.get(output.path);
        if (old && old !== output.sha256) throw new RangeError("cross-release output path conflict");
        paths.set(output.path, output.sha256); }
      prior = row.contractId; }
    const aggregatePublicationSha256 = digest(pretty({ releaseId, releases: rows }));
    const owner = Object.freeze({ releaseId, aggregatePublicationSha256,
      releaseCount: rows.length, outputRowCount, uniqueOutputCount: paths.size,
      retainedSourceBytes: 0 as const });
    aggregates.set(owner, { releaseId, aggregatePublicationSha256,
      rows: Object.freeze(rows), outputRowCount, uniqueOutputCount: paths.size });
    for (const state of states) state!.used = true; return owner;
  };
  const inspectPublicationReleaseChain = (owner: PublicationReleaseChainOwnerV5) => {
    const state = chains.get(owner as object); if (!state) throw new TypeError("foreign chain owner");
    return Object.freeze({ ...state.row, outputInventory: Object.freeze(state.row.outputInventory.map(item =>
      Object.freeze({ ...item }))), consumed: state.used, verifiedInputBytes: state.verifiedInputBytes,
      retainedSourceBytes: 0 as const }); };
  const inspectAggregateRelease = (owner: AggregateReleaseOwnerV5) => { const state = aggregates.get(owner as object);
    if (!state) throw new TypeError("foreign aggregate owner");
    return Object.freeze({ ...state, rows: Object.freeze(state.rows.map(row => Object.freeze({ ...row,
      pFinal: Object.freeze({ ...row.pFinal }), pTemplate: Object.freeze({ ...row.pTemplate }),
      outputInventory: Object.freeze(row.outputInventory.map(item => Object.freeze({ ...item }))) }))),
      retainedSourceBytes: 0 as const }); };
  return Object.freeze({ issuePublicationReleaseChains, composeAggregateRelease,
    inspectPublicationReleaseChain, inspectAggregateRelease });
}
