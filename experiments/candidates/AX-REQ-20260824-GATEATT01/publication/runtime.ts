import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

const HASH = /^[0-9a-f]{64}$/u;
const GATE = /^[a-z][a-z0-9-]{0,63}$/u;
const STATUSES = new Set(["passed", "failed"]);
const BINDING_KEYS = Object.freeze([
  "requestHash", "planHash", "publicationHash", "candidateHash",
  "dependencyHash", "policyHash", "invocationHash"
 ] as const);

type BindingKey = typeof BINDING_KEYS[number];
type Bindings = Record<BindingKey, string>;
type GateStatus = "passed" | "failed";
type AttemptStatus = "open" | "complete-passed" | "complete-failed";
interface GateResult { attemptId: string; gate: string; status: GateStatus; receiptHash: string; }
interface AttemptCore { format: "AXGATEATT1"; requestId: string; sequence: number; bindings: Bindings; plannedGates: string[]; }
interface Attempt extends AttemptCore { attemptId: string; status: AttemptStatus; results: GateResult[]; legacy?: true; contentHash: string; }
interface Ledger { format: "AXGATELEDGER1"; requestId: string; maxAttempts: number; maxGates: number; attempts: Attempt[]; }
interface LedgerOptions { maxAttempts?: number; maxGates?: number; }

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function hasCode(value: unknown, code: string): boolean {
  return isRecord(value) && value["code"] === code;
}

function fail(message: string): never { throw new TypeError(message); }
function clone<T>(value: T): T { return structuredClone(value); }
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (isRecord(value)) return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  return JSON.stringify(value) as string;
}
function hash(value: unknown): string { return createHash("sha256").update(canonical(value)).digest("hex"); }
function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function bindingsOf(input: unknown): Bindings {
  if (!isRecord(input)) fail("bindings must be an object");
  if (Object.keys(input).sort().join("|") !== [...BINDING_KEYS].sort().join("|")) fail("bindings must contain the exact binding keys");
  const output = {} as Bindings;
  for (const key of BINDING_KEYS) {
    const value = input[key];
    if (typeof value !== "string" || !HASH.test(value)) fail(`${key} must be a lowercase SHA-256 hash`);
    output[key] = value;
  }
  return output;
}
function gatesOf(input: unknown, maxGates: number): string[] {
  if (!Array.isArray(input) || input.length === 0 || input.length > maxGates) fail(`planned gates must contain 1..${maxGates} entries`);
  const gates = [...input] as unknown[];
  if (gates.some((gate) => typeof gate !== "string")) fail("gate names must be canonical");
  const sorted = (gates as string[]).sort();
  if (sorted.some((gate) => !GATE.test(gate))) fail("gate names must be canonical");
  if (new Set(sorted).size !== sorted.length) fail("planned gates must be unique");
  return sorted;
}
function attemptCore(attempt: Attempt): AttemptCore {
  return { format: attempt.format, requestId: attempt.requestId, sequence: attempt.sequence, bindings: attempt.bindings, plannedGates: attempt.plannedGates };
}
function content(attempt: Attempt): Omit<Attempt, "contentHash"> {
  const result: Omit<Attempt, "contentHash"> = {
    ...attemptCore(attempt), attemptId: attempt.attemptId, status: attempt.status, results: attempt.results
  };
  if (attempt.legacy === true) result.legacy = true;
  return result;
}
function checkedAttempt(value: unknown): Attempt {
  if (!isRecord(value) || value["format"] !== "AXGATEATT1") fail("invalid attempt");
  const attempt = value as unknown as Attempt;
  const identity = `attempt-${String(attempt.sequence).padStart(6, "0")}`
    + `-${hash(attemptCore(attempt)).slice(0, 16)}`;
  if (attempt.attemptId !== identity) fail("attempt identity is tampered");
  if (attempt.contentHash !== hash(content(attempt))) fail("attempt content is tampered");
  return attempt;
}

function createAttemptLedger(requestId: string, options: LedgerOptions = {}): Ledger {
  if (!/^AX-REQ-[0-9]{8}-[A-Z0-9]{4,32}$/u.test(requestId)) fail("invalid request ID");
  const maxAttempts = options.maxAttempts ?? 256;
  const maxGates = options.maxGates ?? 16;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 256) fail("maxAttempts must be 1..256");
  if (!Number.isInteger(maxGates) || maxGates < 1 || maxGates > 16) fail("maxGates must be 1..16");
  return freeze({ format: "AXGATELEDGER1", requestId, maxAttempts, maxGates, attempts: [] });
}

function beginAttempt(ledger: Ledger, expectedSequence: number, bindings: unknown, plannedGates: unknown): Ledger {
  if (ledger.attempts.length >= ledger.maxAttempts) fail("attempt limit reached");
  const sequence = ledger.attempts.length + 1;
  if (expectedSequence !== sequence) fail("stale attempt sequence");
  const core: AttemptCore = {
    format: "AXGATEATT1", requestId: ledger.requestId, sequence,
    bindings: bindingsOf(bindings), plannedGates: gatesOf(plannedGates, ledger.maxGates)
  };
  const attemptId = `attempt-${String(sequence).padStart(6, "0")}-${hash(core).slice(0, 16)}`;
  const draft: Omit<Attempt, "contentHash"> = { ...core, attemptId, status: "open", results: [] };
  const attempt: Attempt = freeze({ ...draft, contentHash: hash(draft) });
  return freeze({ ...ledger, attempts: [...ledger.attempts, attempt] });
}

function appendResult(ledger: Ledger, attemptId: string, value: unknown): Ledger {
  const index = ledger.attempts.findIndex((attempt) => attempt.attemptId === attemptId);
  if (index < 0) fail("unknown attempt");
  const attempt = checkedAttempt(ledger.attempts[index]);
  if (attempt.status !== "open") fail("attempt is complete");
  if (!isRecord(value) || value["attemptId"] !== attemptId) fail("mixed-attempt result");
  const result = value as unknown as GateResult;
  if (!GATE.test(result.gate) || !attempt.plannedGates.includes(result.gate)) fail("unplanned gate");
  if (!STATUSES.has(result.status) || !HASH.test(result.receiptHash)) fail("invalid gate result");
  if (attempt.results.some((entry) => entry.gate === result.gate)) fail("duplicate gate result");
  const results = [
    ...attempt.results,
    { attemptId, gate: result.gate, status: result.status, receiptHash: result.receiptHash }
  ].sort((a, b) => a.gate.localeCompare(b.gate));
  const draft = { ...content(attempt), results };
  const updated: Attempt = freeze({ ...draft, contentHash: hash(draft) });
  const attempts = [...ledger.attempts]; attempts[index] = updated;
  return freeze({ ...ledger, attempts });
}

function completeAttempt(ledger: Ledger, attemptId: string): Ledger {
  const index = ledger.attempts.findIndex((attempt) => attempt.attemptId === attemptId);
  if (index < 0) fail("unknown attempt");
  const attempt = checkedAttempt(ledger.attempts[index]);
  if (attempt.status !== "open") return ledger;
  if (attempt.results.length !== attempt.plannedGates.length) fail("attempt is incomplete");
  const status: AttemptStatus = attempt.results.every((result) => result.status === "passed") ? "complete-passed" : "complete-failed";
  const draft = { ...content(attempt), status };
  const updated: Attempt = freeze({ ...draft, contentHash: hash(draft) });
  const attempts = [...ledger.attempts]; attempts[index] = updated;
  return freeze({ ...ledger, attempts });
}

function selectAttempt(ledger: Ledger, currentBindings: unknown,
  selector: { kind: "latest-fresh" } | { kind: "reviewed"; attemptId: string } = { kind: "latest-fresh" }): Attempt {
  const bindings = bindingsOf(currentBindings);
  const candidates = selector.kind === "reviewed"
    ? ledger.attempts.filter((attempt) => attempt.attemptId === selector.attemptId)
    : selector.kind === "latest-fresh" ? [...ledger.attempts].reverse() : fail("invalid selector");
  for (const raw of candidates) {
    const attempt = checkedAttempt(raw);
    if (attempt.status === "complete-passed" && canonical(attempt.bindings) === canonical(bindings)) return clone(attempt);
  }
  fail(selector.kind === "reviewed" ? "reviewed attempt is not complete, passing, and fresh" : "no complete passing fresh attempt");
}

function recoverAttempt(ledger: Ledger, attemptId: string, currentBindings: unknown) {
  const attempt = ledger.attempts.find((item) => item.attemptId === attemptId);
  if (!attempt) fail("unknown attempt");
  checkedAttempt(attempt);
  if (canonical(attempt.bindings) !== canonical(bindingsOf(currentBindings))) {
    return freeze({ action: "reject-stale", attemptId });
  }
  return freeze({
    action: attempt.status === "open" ? "resume" : "already-complete",
    attemptId, completedGates: attempt.results.map((result) => result.gate)
  });
}

function importLegacyAttempt(requestId: string, bindings: unknown, plannedGates: unknown, receipts: unknown): Attempt {
  const core: AttemptCore = { format: "AXGATEATT1", requestId, sequence: 0, bindings: bindingsOf(bindings), plannedGates: gatesOf(plannedGates, 16) };
  if (!Array.isArray(receipts) || receipts.length !== core.plannedGates.length) fail("legacy receipts are incomplete");
  const attemptId = `attempt-${String(0).padStart(6, "0")}-${hash(core).slice(0, 16)}`;
  const results: GateResult[] = receipts.map((receipt: unknown): GateResult => {
    if (!isRecord(receipt)) fail("invalid legacy receipt");
    const gate = receipt["gate"], status = receipt["status"], receiptHash = receipt["receiptHash"];
    if (typeof gate !== "string" || (status !== "passed" && status !== "failed") || typeof receiptHash !== "string")
      fail("invalid legacy receipt");
    return { attemptId, gate, status: status as GateStatus, receiptHash };
  }).sort((a, b) => a.gate.localeCompare(b.gate));
  const invalid = results.some((entry) => !core.plannedGates.includes(entry.gate)
    || !STATUSES.has(entry.status) || !HASH.test(entry.receiptHash));
  if (invalid) fail("invalid legacy receipt");
  const status: AttemptStatus = results.every((result) => result.status === "passed") ? "complete-passed" : "complete-failed";
  const draft: Omit<Attempt, "contentHash"> = { ...core, attemptId, status, results, legacy: true };
  return freeze({ ...draft, contentHash: hash(draft) });
}

function verifyAttempt(attempt: unknown): true { checkedAttempt(attempt); return true; }

function storePath(root: string, requestId: string): string {
  const base = resolve(root);
  const target = resolve(base, requestId);
  if (!target.startsWith(`${base}${sep}`)) fail("store path escapes root");
  return target;
}

async function persistAttempt(root: string, value: unknown) {
  const attempt = checkedAttempt(value);
  const requestRoot = storePath(root, attempt.requestId);
  await mkdir(requestRoot, { recursive: true });
  const staging = resolve(requestRoot, `.${attempt.attemptId}.staging`);
  const destination = resolve(requestRoot, attempt.attemptId);
  try { await stat(destination); fail("attempt already exists"); }
  catch (error: unknown) { if (!hasCode(error, "ENOENT")) throw error; }
  await mkdir(staging);
  await writeFile(resolve(staging, "attempt.json"), `${canonical(attempt)}\n`, { encoding: "utf8", flag: "wx" });
  if (process.env["AX_GATE_ATTEMPT_INTERRUPT_AFTER_WRITE"] === "1") process.exit(73);
  await rename(staging, destination);
  return freeze({ requestId: attempt.requestId, attemptId: attempt.attemptId, path: destination, contentHash: attempt.contentHash });
}

async function readAttemptStore(root: string, requestId: string): Promise<Attempt[]> {
  const requestRoot = storePath(root, requestId);
  let entries;
  try { entries = await readdir(requestRoot, { withFileTypes: true }); }
  catch (error: unknown) { if (hasCode(error, "ENOENT")) return []; throw error; }
  const attempts: Attempt[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || !/^attempt-[0-9]{6}-[0-9a-f]{16}$/u.test(entry.name)) continue;
    const attempt = checkedAttempt(JSON.parse(await readFile(resolve(requestRoot, entry.name, "attempt.json"), "utf8")));
    if (attempt.requestId !== requestId || attempt.attemptId !== entry.name) fail("stored attempt path binding is invalid");
    attempts.push(freeze(attempt));
  }
  return attempts;
}

async function recoverAttemptStore(root: string, requestId: string): Promise<string[]> {
  const requestRoot = storePath(root, requestId);
  let entries;
  try { entries = await readdir(requestRoot, { withFileTypes: true }); }
  catch (error: unknown) { if (hasCode(error, "ENOENT")) return []; throw error; }
  const recovered: string[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const match = /^\.(attempt-[0-9]{6}-[0-9a-f]{16})\.staging$/u.exec(entry.name);
    if (!entry.isDirectory() || !match) continue;
    const attempt = checkedAttempt(JSON.parse(await readFile(resolve(requestRoot, entry.name, "attempt.json"), "utf8")));
    if (attempt.requestId !== requestId || attempt.attemptId !== match[1]) fail("staged attempt path binding is invalid");
    await rename(resolve(requestRoot, entry.name), resolve(requestRoot, match[1]));
    recovered.push(match[1]);
  }
  return freeze(recovered);
}

/** AX-TOOL-CAP-030 */
export function createCapabilityGateAttemptLedger() {
  return freeze({
    createAttemptLedger, beginAttempt, appendResult, completeAttempt, selectAttempt,
    recoverAttempt, importLegacyAttempt, verifyAttempt, persistAttempt, readAttemptStore,
    recoverAttemptStore
  });
}
