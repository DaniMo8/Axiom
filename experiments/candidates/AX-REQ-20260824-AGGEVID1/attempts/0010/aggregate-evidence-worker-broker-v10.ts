import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import { activateAggregateReleaseOwnerV7, inspectAggregateReleaseOwnerV7,
  issueVerifiedReleaseBatchOwnerV7 }
  from "../0007/aggregate-evidence-release-owner-v7.ts";

const HASH = /^[a-f0-9]{64}$/u;
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const CONTRACT = /^AX-[A-Z]{3}-\d{3}$/u;
const compare = (left: string, right: string) => left < right ? -1 : left > right ? 1 : 0;
const pretty = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
type Meta = Readonly<{ path: string; sha256: string }>;
type Row = Readonly<{ contractId: string; releaseId: string; pFinal: Meta;
  pTemplate: Meta; outputInventory: readonly Meta[]; evidenceSha256: string }>;
export interface AggregateEvidenceWorkerOwnerV10 { readonly releaseId: string;
  readonly aggregatePublicationSha256: string; readonly releaseCount: number;
  readonly outputRowCount: number; readonly uniqueOutputCount: number;
  readonly retainedSourceBytes: 0 }
export interface AggregateEvidenceWorkerReceiptV10 { readonly owner: AggregateEvidenceWorkerOwnerV10;
  readonly mode: 0 | 1 | 2; readonly preflightMs: number; readonly dispatchSettleMs: number;
  readonly hostValidationMs: number; readonly mergeMs: number; readonly fullMs: number;
  readonly longestMainThreadSpanMs: number;
  readonly workerVerifyMs: readonly number[]; readonly copiedInputBytes: number }
type OwnerState = Readonly<{ rows: readonly Row[] }>;

function descriptor(value: object, key: string, label: string): unknown {
  const found = Object.getOwnPropertyDescriptor(value, key);
  if (!found || !("value" in found)) throw new TypeError(`${label}.${key} accessor`);
  return found.value;
}
function exact(value: unknown, fields: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype || !Object.isFrozen(value) ||
      Object.getOwnPropertySymbols(value).length !== 0) throw new TypeError(`${label} shape`);
  const names = Object.getOwnPropertyNames(value).sort(compare);
  if (names.join("\0") !== [...fields].sort(compare).join("\0")) throw new TypeError(`${label} fields`);
  return Object.fromEntries(fields.map(field => [field, descriptor(value, field, label)]));
}
function dense(value: unknown, maximum: number, label: string): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      !Object.isFrozen(value) || Object.getOwnPropertySymbols(value).length !== 0)
    throw new TypeError(`${label} array`);
  const length = descriptor(value, "length", label);
  if (!Number.isSafeInteger(length) || (length as number) < 1 || (length as number) > maximum)
    throw new RangeError(`${label} count`);
  const names = ["length", ...Array.from({ length: length as number }, (_, index) => String(index))].sort(compare);
  if (Object.getOwnPropertyNames(value).sort(compare).join("\0") !== names.join("\0"))
    throw new TypeError(`${label} adorned`);
  return Array.from({ length: length as number }, (_, index) =>
    descriptor(value, String(index), label));
}
function copyBytes(value: unknown, label: string): Uint8Array {
  if (!(value instanceof Uint8Array) || Object.getPrototypeOf(value) !== Uint8Array.prototype ||
      Object.getPrototypeOf(value.buffer) !== ArrayBuffer.prototype) throw new TypeError(`${label} bytes`);
  let length: number;
  try { length = value.byteLength; } catch { throw new RangeError(`${label} detached`); }
  const buffer = value.buffer as ArrayBuffer & { resizable?: boolean };
  if (length < 1 || length > 67_108_864 || buffer.resizable === true)
    throw new RangeError(`${label} bytes`);
  return Uint8Array.prototype.slice.call(value) as Uint8Array;
}
function snapshotReference(value: unknown, label: string,
  ledger: { bytes: number }): Readonly<{ path: string; sha256: string; bytes: Uint8Array }> {
  const source = exact(value, ["path", "sha256", "bytes"], label);
  const bytes = copyBytes(source["bytes"], label);
  ledger.bytes += bytes.byteLength;
  if (!Number.isSafeInteger(ledger.bytes) || ledger.bytes > 1_073_741_824)
    throw new RangeError("aggregate bytes exceed limit");
  return Object.freeze({ path: source["path"] as string,
    sha256: source["sha256"] as string, bytes });
}
function snapshotInput(value: unknown): Readonly<{ format: string; releaseId: string;
  releases: readonly unknown[]; copiedInputBytes: number }> {
  const root = exact(value, ["format", "releaseId", "releases"], "aggregate release");
  const releases = dense(root["releases"], 256, "releases");
  const ledger = { bytes: 0 }; let outputRows = 0;
  const copied = releases.map((item, releaseIndex) => {
    const row = exact(item, ["contractId", "releaseId", "pFinal", "pTemplate",
      "outputInventory", "evidenceSha256", "evidenceBytes"], `release[${releaseIndex}]`);
    const outputs = dense(row["outputInventory"], 4096,
      `release[${releaseIndex}].outputs`);
    outputRows += outputs.length;
    if (outputRows > 4096) throw new RangeError("aggregate output rows exceed 4096");
    const pFinal = snapshotReference(row["pFinal"], "P-final", ledger);
    const pTemplate = snapshotReference(row["pTemplate"], "P-template", ledger);
    const outputInventory = Object.freeze(outputs.map((output, outputIndex) =>
      snapshotReference(output, `output[${outputIndex}]`, ledger)));
    const evidenceBytes = copyBytes(row["evidenceBytes"], "evidence");
    ledger.bytes += evidenceBytes.byteLength;
    if (!Number.isSafeInteger(ledger.bytes) || ledger.bytes > 1_073_741_824)
      throw new RangeError("aggregate bytes exceed limit");
    return Object.freeze({ contractId: row["contractId"], releaseId: row["releaseId"],
      pFinal, pTemplate, outputInventory, evidenceSha256: row["evidenceSha256"], evidenceBytes });
  });
  return Object.freeze({ format: root["format"] as string,
    releaseId: root["releaseId"] as string, releases: Object.freeze(copied),
    copiedInputBytes: ledger.bytes });
}
function validateMeta(value: unknown, label: string): Meta {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).sort(compare).join("|") !== "path|sha256") throw new TypeError(`${label} result`);
  const record = value as Record<string, unknown>;
  if (typeof record["path"] !== "string" || typeof record["sha256"] !== "string" ||
      !HASH.test(record["sha256"])) throw new RangeError(`${label} result`);
  return Object.freeze({ path: record["path"], sha256: record["sha256"] });
}
function expectedRow(value: unknown): Row {
  const row = value as { contractId: string; releaseId: string; pFinal: Meta;
    pTemplate: Meta; outputInventory: readonly Meta[]; evidenceSha256: string };
  const meta = (entry: Meta): Meta => Object.freeze({ path: entry.path, sha256: entry.sha256 });
  return Object.freeze({ contractId: row.contractId, releaseId: row.releaseId,
    pFinal: meta(row.pFinal), pTemplate: meta(row.pTemplate),
    outputInventory: Object.freeze(row.outputInventory.map(meta)),
    evidenceSha256: row.evidenceSha256 });
}
function validateRows(value: unknown, expected: readonly Row[]): readonly Row[] {
  if (!Array.isArray(value) || value.length !== expected.length) throw new RangeError("partition membership mismatch");
  return Object.freeze(value.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        Object.keys(item).sort(compare).join("|") !==
        "contractId|evidenceSha256|outputInventory|pFinal|pTemplate|releaseId")
      throw new TypeError("worker row result");
    const row = item as Record<string, unknown>;
    const wanted = expected[index]!;
    if (row["contractId"] !== wanted.contractId || row["releaseId"] !== wanted.releaseId ||
        typeof row["contractId"] !== "string" || !CONTRACT.test(row["contractId"]) ||
        typeof row["evidenceSha256"] !== "string" || !HASH.test(row["evidenceSha256"]) ||
        !Array.isArray(row["outputInventory"])) throw new RangeError("partition membership mismatch");
    const accepted = Object.freeze({ contractId: row["contractId"], releaseId: wanted.releaseId,
      pFinal: validateMeta(row["pFinal"], "P-final"),
      pTemplate: validateMeta(row["pTemplate"], "P-template"),
      outputInventory: Object.freeze(row["outputInventory"].map((output, outputIndex) =>
        validateMeta(output, `output[${outputIndex}]`))), evidenceSha256: row["evidenceSha256"] });
    if (pretty(accepted) !== pretty(wanted))
      throw new RangeError("worker result does not match preflight snapshot");
    return accepted;
  }));
}

export async function createAggregateEvidenceWorkerBrokerV10(mode: 0 | 1 | 2) {
  if (mode !== 0 && mode !== 1 && mode !== 2) throw new RangeError("worker mode invalid");
  const workers: Worker[] = []; const startupStarted = performance.now();
  for (let index = 0; index < mode; index += 1) {
    const worker = new Worker(new URL("./worker.mjs", import.meta.url), {
      type: "module", execArgv: ["--experimental-strip-types"] });
    await new Promise<void>((resolve, reject) => {
      const ready = (message: unknown) => { if ((message as { kind?: string })?.kind === "ready") {
        worker.off("error", reject); worker.off("message", ready); resolve(); } };
      worker.on("message", ready); worker.once("error", reject);
    });
    workers.push(worker);
  }
  const startupMs = performance.now() - startupStarted;
  const owners = new WeakMap<object, OwnerState>(); let operation = 0, busy = false, destroyed = false;
  const verify = async (value: unknown, reverseCompletion = false): Promise<AggregateEvidenceWorkerReceiptV10> => {
    if (destroyed || busy) throw new Error("worker broker unavailable");
    busy = true; const fullStarted = performance.now(); const preflightStarted = performance.now();
    try {
      const snapshot = snapshotInput(value); const preflightMs = performance.now() - preflightStarted;
      let rows: readonly Row[], dispatchSettleMs = 0, hostValidationMs = 0,
        workerVerifyMs: number[] = [];
      if (mode === 0) {
        const batch = issueVerifiedReleaseBatchOwnerV7(Object.freeze({
          format: snapshot.format, releaseId: snapshot.releaseId,
          releases: snapshot.releases }));
        const active = activateAggregateReleaseOwnerV7(batch);
        rows = inspectAggregateReleaseOwnerV7(active).rows as readonly Row[];
      } else {
        operation += 1; const generation = 1;
        const partitions = Array.from({ length: Math.min(mode, snapshot.releases.length) }, () => [] as unknown[]);
        snapshot.releases.forEach((row, index) => partitions[index % partitions.length]!.push(row));
        const dispatchStarted = performance.now();
        const results = await Promise.all(partitions.map((partition, index) =>
          new Promise<{ rows: readonly Row[]; verifyMs: number; validationMs: number }>((resolve, reject) => {
            const worker = workers[index]!; const expected = partition.map(expectedRow);
            const timeout = setTimeout(() => {
              cleanup(); reject(new Error("worker verification timeout")); }, 10_000);
            const cleanup = () => { clearTimeout(timeout); worker.off("message", receive); worker.off("error", fail); };
            const fail = (error: Error) => { cleanup(); reject(error); };
            const receive = (message: unknown) => {
              const response = message as Record<string, unknown>;
              if (response?.["operation"] !== operation || response["generation"] !== generation ||
                  response["partition"] !== index) return;
              cleanup();
              if (response["kind"] !== "success" || response["retainedSourceBytes"] !== 0 ||
                  typeof response["verifyMs"] !== "number") return reject(new Error("worker verification failed"));
              try { const validationStarted = performance.now();
                const accepted = validateRows(response["rows"], expected);
                resolve({ rows: accepted, verifyMs: response["verifyMs"],
                  validationMs: performance.now() - validationStarted });
              } catch (error) { reject(error); }
            };
            worker.on("message", receive); worker.once("error", fail);
            worker.postMessage({ kind: "verify", operation, generation, partition: index,
              input: Object.freeze({ format: snapshot.format, releaseId: snapshot.releaseId,
                releases: Object.freeze(partition) }),
              delayMs: reverseCompletion ? (partitions.length - index) * 5 : 0 });
          })));
        dispatchSettleMs = performance.now() - dispatchStarted;
        workerVerifyMs = results.map(result => result.verifyMs);
        hostValidationMs = results.reduce((total, result) => total + result.validationMs, 0);
        rows = Object.freeze(results.flatMap(result => result.rows).sort((left, right) =>
          compare(left.contractId, right.contractId)));
      }
      const mergeStarted = performance.now();
      if (!UUID7.test(snapshot.releaseId) || rows.length !== snapshot.releases.length)
        throw new RangeError("complete membership mismatch");
      let prior = "", outputRowCount = 0; const paths = new Map<string, string>();
      for (const row of rows) {
        if (compare(prior, row.contractId) >= 0) throw new RangeError("release order mismatch");
        outputRowCount += row.outputInventory.length;
        if (outputRowCount > 4096) throw new RangeError("output row mismatch");
        for (const output of row.outputInventory) { const old = paths.get(output.path);
          if (old !== undefined && old !== output.sha256) throw new RangeError("output conflict");
          paths.set(output.path, output.sha256); }
        prior = row.contractId;
      }
      const aggregatePublicationSha256 = digest(pretty({ releaseId: snapshot.releaseId, releases: rows }));
      const owner = Object.freeze({ releaseId: snapshot.releaseId, aggregatePublicationSha256,
        releaseCount: rows.length, outputRowCount, uniqueOutputCount: paths.size,
        retainedSourceBytes: 0 as const });
      owners.set(owner, { rows }); const mergeMs = performance.now() - mergeStarted;
      const fullMs = performance.now() - fullStarted;
      return Object.freeze({ owner, mode, preflightMs, dispatchSettleMs, hostValidationMs, mergeMs,
        fullMs,
        longestMainThreadSpanMs: mode === 0 ? fullMs :
          Math.max(preflightMs, hostValidationMs, mergeMs),
        workerVerifyMs: Object.freeze(workerVerifyMs), copiedInputBytes: snapshot.copiedInputBytes });
    } finally { busy = false; }
  };
  const inspect = (owner: AggregateEvidenceWorkerOwnerV10) => {
    const state = owners.get(owner as object); if (!state) throw new TypeError("foreign worker aggregate owner");
    return Object.freeze({ ...owner, rows: state.rows });
  };
  const destroy = async () => { if (destroyed) return; destroyed = true;
    await Promise.all(workers.map(worker => worker.terminate())); };
  return Object.freeze({ mode, startupMs, verify, inspect, destroy });
}
