import { createHash } from "node:crypto";
import { inspectAggregateReleaseOwnerV3, issueAggregateReleaseOwnerV3 }
  from "../0003/aggregate-evidence-release-owner-v3.ts";

const compare = (left: string, right: string) =>
  left < right ? -1 : left > right ? 1 : 0;
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

export interface VerifiedReleaseBatchOwnerV6 {
  readonly releaseId: string;
  readonly releaseCount: number;
  readonly outputRowCount: number;
  readonly uniqueOutputCount: number;
  readonly retainedSourceBytes: 0;
}
export interface AggregateReleaseOwnerV6 extends VerifiedReleaseBatchOwnerV6 {
  readonly aggregatePublicationSha256: string;
}
type Metadata = Readonly<{ path: string; sha256: string }>;
type ReleaseRow = Readonly<{ contractId: string; releaseId: string;
  pFinal: Metadata; pTemplate: Metadata;
  outputInventory: readonly Metadata[]; evidenceSha256: string }>;
type BatchState = { readonly releaseId: string; readonly rows: readonly ReleaseRow[];
  readonly outputRowCount: number; readonly uniqueOutputCount: number;
  consumed: boolean };
type AggregateState = Readonly<{ releaseId: string;
  aggregatePublicationSha256: string; rows: readonly ReleaseRow[];
  outputRowCount: number; uniqueOutputCount: number }>;

export function createAggregateEvidenceBatchFactoryV6() {
  const batches = new WeakMap<object, BatchState>();
  const aggregates = new WeakMap<object, AggregateState>();

  const issueVerifiedReleaseBatch = (value: unknown): VerifiedReleaseBatchOwnerV6 => {
    const temporary = issueAggregateReleaseOwnerV3(value);
    const projection = inspectAggregateReleaseOwnerV3(temporary);
    const rows = projection.rows as readonly ReleaseRow[];
    const paths = new Map<string, string>();
    let outputRowCount = 0;
    for (const row of rows) {
      outputRowCount += row.outputInventory.length;
      for (const output of row.outputInventory) {
        const prior = paths.get(output.path);
        if (prior !== undefined && prior !== output.sha256) {
          throw new RangeError("verified batch output conflict");
        }
        paths.set(output.path, output.sha256);
      }
    }
    const owner = Object.freeze({ releaseId: projection.releaseId,
      releaseCount: rows.length, outputRowCount,
      uniqueOutputCount: paths.size, retainedSourceBytes: 0 as const });
    batches.set(owner, { releaseId: projection.releaseId, rows,
      outputRowCount, uniqueOutputCount: paths.size, consumed: false });
    return owner;
  };

  const composeAggregateRelease = (
    batch: VerifiedReleaseBatchOwnerV6): AggregateReleaseOwnerV6 => {
    const state = batches.get(batch as object);
    if (!state || state.consumed) {
      throw new TypeError("verified release batch is foreign or consumed");
    }
    const aggregatePublicationSha256 = digest(pretty({
      releaseId: state.releaseId, releases: state.rows
    }));
    const owner = Object.freeze({ releaseId: state.releaseId,
      aggregatePublicationSha256, releaseCount: state.rows.length,
      outputRowCount: state.outputRowCount,
      uniqueOutputCount: state.uniqueOutputCount,
      retainedSourceBytes: 0 as const });
    aggregates.set(owner, { releaseId: state.releaseId,
      aggregatePublicationSha256, rows: state.rows,
      outputRowCount: state.outputRowCount,
      uniqueOutputCount: state.uniqueOutputCount });
    state.consumed = true;
    return owner;
  };

  const inspectVerifiedReleaseBatch = (owner: VerifiedReleaseBatchOwnerV6) => {
    const state = batches.get(owner as object);
    if (!state) throw new TypeError("verified release batch is foreign");
    return Object.freeze({ releaseId: state.releaseId,
      releaseCount: state.rows.length, outputRowCount: state.outputRowCount,
      uniqueOutputCount: state.uniqueOutputCount, consumed: state.consumed,
      retainedSourceBytes: 0 as const });
  };
  const inspectAggregateRelease = (owner: AggregateReleaseOwnerV6) => {
    const state = aggregates.get(owner as object);
    if (!state) throw new TypeError("aggregate release is foreign");
    return Object.freeze({ releaseId: state.releaseId,
      aggregatePublicationSha256: state.aggregatePublicationSha256,
      releaseCount: state.rows.length, outputRowCount: state.outputRowCount,
      uniqueOutputCount: state.uniqueOutputCount,
      retainedSourceBytes: 0 as const });
  };
  return Object.freeze({ issueVerifiedReleaseBatch, composeAggregateRelease,
    inspectVerifiedReleaseBatch, inspectAggregateRelease });
}
