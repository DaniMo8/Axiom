import { createHash } from "node:crypto";
import { inspectAggregateReleaseOwnerV3, issueAggregateReleaseOwnerV3 }
  from "../0003/aggregate-evidence-release-owner-v3.ts";
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
export interface PublicationReleaseChainOwnerV4 { readonly releaseId: string;
  readonly contractId: string; readonly evidenceSha256: string; readonly outputCount: number }
export interface AggregateReleaseOwnerV4 { readonly releaseId: string;
  readonly aggregatePublicationSha256: string; readonly releaseCount: number;
  readonly outputRowCount: number; readonly uniqueOutputCount: number; readonly retainedSourceBytes: 0 }
type Meta = Readonly<{ path: string; sha256: string }>;
type Row = Readonly<{ contractId: string; releaseId: string; pFinal: Meta; pTemplate: Meta;
  outputInventory: readonly Meta[]; evidenceSha256: string }>;
export function createAggregateEvidenceOwnerFactoryV4() {
  const chains = new WeakMap<object, { row: Row; used: boolean }>();
  const aggregates = new WeakMap<object, Readonly<{ releaseId: string;
    aggregatePublicationSha256: string; rows: readonly Row[]; outputRowCount: number;
    uniqueOutputCount: number }>>();
  const issuePublicationReleaseChain = (value: unknown): PublicationReleaseChainOwnerV4 => {
    if (!value || typeof value !== "object" || Array.isArray(value) || !Object.isFrozen(value))
      throw new TypeError("publication chain input invalid");
    const releaseId = Object.getOwnPropertyDescriptor(value, "releaseId")?.value;
    const verified = issueAggregateReleaseOwnerV3(Object.freeze({ format: "AXCAPAGGLOAD1",
      releaseId, releases: Object.freeze([value]) }));
    const row = inspectAggregateReleaseOwnerV3(verified).rows[0]! as Row;
    const owner = Object.freeze({ releaseId: row.releaseId, contractId: row.contractId,
      evidenceSha256: row.evidenceSha256, outputCount: row.outputInventory.length });
    chains.set(owner, { row, used: false }); return owner;
  };
  const composeAggregateRelease = (value: unknown): AggregateReleaseOwnerV4 => {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
        !Object.isFrozen(value) || value.length < 1 || value.length > 256)
      throw new TypeError("chain owner array invalid");
    const states = value.map(owner => chains.get(owner as object));
    if (states.some(state => !state || state.used)) throw new TypeError("foreign or replayed chain owner");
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
  const inspectPublicationReleaseChain = (owner: PublicationReleaseChainOwnerV4) => {
    const state = chains.get(owner as object); if (!state) throw new TypeError("foreign chain owner");
    return Object.freeze({ ...state.row, outputInventory: Object.freeze(state.row.outputInventory.map(item =>
      Object.freeze({ ...item }))), consumed: state.used, retainedSourceBytes: 0 as const }); };
  const inspectAggregateRelease = (owner: AggregateReleaseOwnerV4) => { const state = aggregates.get(owner as object);
    if (!state) throw new TypeError("foreign aggregate owner");
    return Object.freeze({ ...state, rows: Object.freeze(state.rows.map(row => Object.freeze({ ...row,
      pFinal: Object.freeze({ ...row.pFinal }), pTemplate: Object.freeze({ ...row.pTemplate }),
      outputInventory: Object.freeze(row.outputInventory.map(item => Object.freeze({ ...item }))) }))),
      retainedSourceBytes: 0 as const }); };
  return Object.freeze({ issuePublicationReleaseChain, composeAggregateRelease,
    inspectPublicationReleaseChain, inspectAggregateRelease });
}
