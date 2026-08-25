type RequirementStatus = "unresolved" | "fallback-active" | "retry-ready" | "resolved" | "dismissed";
export interface CapabilityTarget { readonly kind: "game" | "scene" | "entity" | "asset" | "data" | "component"; readonly id: string }
export interface CapabilityRequirement {
    readonly requirementId: string; readonly originatingCommandId: string; readonly targets: readonly CapabilityTarget[];
    readonly constraints: readonly string[]; readonly requestId: string | null; readonly required: boolean;
    readonly fallback: Readonly<{ approved: boolean; behavior: string; limitations: readonly string[] }>;
    readonly status: RequirementStatus; readonly retry: Readonly<{ mode: "manual-review"; consequential: boolean;
        reviewedBy: string | null; reviewedRevision: number | null }>;
}
export interface CapabilityRequirementLedger { readonly revision: number; readonly records: readonly CapabilityRequirement[] }
export interface PreparedRequirementMutation { readonly baseRevision: number; readonly next: CapabilityRequirementLedger; readonly closed: boolean }
export interface RequirementProjectExtension { readonly format: "AXPROJECTCAPREQ1"; readonly bytes: Uint8Array }

const ID = /^[a-z][a-z0-9.-]{0,31}:[A-Za-z0-9][A-Za-z0-9._:-]{0,126}$/u;
const CONTRACT = /^AX-(?:[A-Z]+-)+\d+$/u;
const REQUEST = /^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u;
const states = new WeakMap<PreparedRequirementMutation, { ledger: CapabilityRequirementLedger; closed: boolean }>();

function string(value: unknown, label: string, maximum = 512): string {
    if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > maximum
        || value.includes("experiments/") || value.includes("experiments\\") || value.includes("candidate/"))
        throw new RangeError(`${label} is invalid`);
    return value;
}
function list(value: unknown, label: string, maximum = 64): readonly string[] {
    if (!Array.isArray(value) || value.length > maximum) throw new RangeError(`${label} is invalid`);
    const result = value.map((item, index) => string(item, `${label}[${index}]`));
    if (new Set(result).size !== result.length) throw new RangeError(`${label} is duplicated`);
    return Object.freeze(result.sort());
}
function copyRecord(value: CapabilityRequirement): CapabilityRequirement {
    if (value === null || typeof value !== "object" || !Object.isFrozen(value)) throw new TypeError("requirement must be frozen");
    const requirementId = string(value.requirementId, "requirementId", 128), command = string(value.originatingCommandId, "command", 64);
    if (!ID.test(requirementId) || !CONTRACT.test(command) || !Array.isArray(value.targets) || value.targets.length < 1
        || value.targets.length > 64 || !Object.isFrozen(value.targets)) throw new RangeError("requirement identity is invalid");
    const targets = value.targets.map((target, index) => {
        if (target === null || typeof target !== "object" || !Object.isFrozen(target)
            || !["game", "scene", "entity", "asset", "data", "component"].includes(target.kind)
            || !ID.test(string(target.id, `target[${index}].id`, 128))) throw new RangeError("requirement target is invalid");
        return Object.freeze({ kind: target.kind, id: target.id });
    }).sort((a, b) => `${a.kind}:${a.id}`.localeCompare(`${b.kind}:${b.id}`, "en"));
    if (new Set(targets.map(target => `${target.kind}:${target.id}`)).size !== targets.length) throw new RangeError("targets are duplicated");
    const constraints = list(value.constraints, "constraints"), requestId = value.requestId;
    if (requestId !== null && (typeof requestId !== "string" || !REQUEST.test(requestId))) throw new RangeError("request ID is invalid");
    if (typeof value.required !== "boolean" || value.fallback === null || typeof value.fallback !== "object"
        || typeof value.fallback.approved !== "boolean") throw new RangeError("fallback is invalid");
    const fallback = Object.freeze({ approved: value.fallback.approved, behavior: string(value.fallback.behavior, "fallback behavior", 2048),
        limitations: list(value.fallback.limitations, "fallback limitations") });
    if (fallback.approved && fallback.limitations.length < 1 || value.status === "fallback-active" && !fallback.approved)
        throw new RangeError("fallback approval and limitations are inconsistent");
    if (!["unresolved", "fallback-active", "retry-ready", "resolved", "dismissed"].includes(value.status)
        || value.retry?.mode !== "manual-review" || typeof value.retry.consequential !== "boolean"
        || value.retry.reviewedBy !== null && typeof value.retry.reviewedBy !== "string"
        || value.retry.reviewedRevision !== null && (!Number.isSafeInteger(value.retry.reviewedRevision) || value.retry.reviewedRevision < 0))
        throw new RangeError("retry policy is invalid");
    if (value.status === "retry-ready" && (value.retry.reviewedBy === null || value.retry.reviewedRevision === null))
        throw new RangeError("retry-ready requires review");
    return Object.freeze({ requirementId, originatingCommandId: command, targets: Object.freeze(targets), constraints,
        requestId, required: value.required, fallback, status: value.status, retry: Object.freeze({ ...value.retry }) });
}
/** AX-PRJ-191 */
export function createRequirementLedger(revision = 0, records: readonly CapabilityRequirement[] = Object.freeze([])): CapabilityRequirementLedger {
    if (!Number.isSafeInteger(revision) || revision < 0 || !Array.isArray(records) || !Object.isFrozen(records) || records.length > 4096)
        throw new RangeError("ledger input is invalid");
    const copied = records.map(copyRecord).sort((a, b) => a.requirementId.localeCompare(b.requirementId, "en"));
    if (new Set(copied.map(record => record.requirementId)).size !== copied.length) throw new RangeError("requirements are duplicated");
    return Object.freeze({ revision, records: Object.freeze(copied) });
}
export function prepareRequirementUpsert(ledger: CapabilityRequirementLedger, expectedRevision: number,
record: CapabilityRequirement): PreparedRequirementMutation {
    if (!Object.isFrozen(ledger) || ledger.revision !== expectedRevision) throw new RangeError("requirement revision is stale");
    const owned = copyRecord(record), nextRecords = [...ledger.records.filter(item => item.requirementId !== owned.requirementId), owned];
    const next = createRequirementLedger(expectedRevision + 1, Object.freeze(nextRecords));
    let prepared: PreparedRequirementMutation;
    const state = { ledger: next, closed: false };
    prepared = Object.freeze(Object.defineProperties({}, { baseRevision: { enumerable: true, value: expectedRevision },
        next: { enumerable: true, value: next }, closed: { enumerable: true, get: () => state.closed } })) as PreparedRequirementMutation;
    states.set(prepared, state); return prepared;
}
export function commitRequirementMutation(prepared: PreparedRequirementMutation): Readonly<{ ledger: CapabilityRequirementLedger;
baseRevision: number; revision: number }> {
    const state = states.get(prepared); if (state === undefined || state.closed) throw new TypeError("prepared mutation is closed or foreign");
    state.closed = true; return Object.freeze({ ledger: state.ledger, baseRevision: prepared.baseRevision, revision: state.ledger.revision });
}
export function abortRequirementMutation(prepared: PreparedRequirementMutation): void {
    const state = states.get(prepared); if (state === undefined) throw new TypeError("prepared mutation is foreign"); state.closed = true;
}
export function prepareRequirementStatus(ledger: CapabilityRequirementLedger, expectedRevision: number, requirementId: string,
status: RequirementStatus, review: Readonly<{ reviewer: string; projectRevision: number }> | null): PreparedRequirementMutation {
    const current = ledger.records.find(record => record.requirementId === requirementId);
    if (current === undefined) throw new RangeError("requirement is missing");
    const allowed: Readonly<Record<RequirementStatus, readonly RequirementStatus[]>> = Object.freeze({
        unresolved: Object.freeze(["fallback-active", "retry-ready", "dismissed"] as const),
        "fallback-active": Object.freeze(["unresolved", "retry-ready", "dismissed"] as const),
        "retry-ready": Object.freeze(["unresolved", "resolved", "dismissed"] as const),
        resolved: Object.freeze([] as const), dismissed: Object.freeze([] as const)
    });
    if (!allowed[current.status].includes(status) || status === "retry-ready" && (review === null
        || typeof review.reviewer !== "string" || review.reviewer.length < 1 || !Number.isSafeInteger(review.projectRevision)
        || review.projectRevision < 0)) throw new RangeError("requirement transition is invalid");
    const retry = status === "retry-ready" ? Object.freeze({ ...current.retry, reviewedBy: review!.reviewer,
        reviewedRevision: review!.projectRevision }) : current.retry;
    return prepareRequirementUpsert(ledger, expectedRevision, Object.freeze({ ...current, status, retry }));
}
export function assessRequirementCompatibility(ledger: CapabilityRequirementLedger, stableTargetKeys: ReadonlySet<string>,
capabilityLocks: ReadonlyMap<string, string>): readonly Readonly<{ requirementId: string; code: string }>[] {
    if (!(stableTargetKeys instanceof Set) || !(capabilityLocks instanceof Map)) throw new TypeError("compatibility authority is invalid");
    const findings: Readonly<{ requirementId: string; code: string }>[] = [];
    for (const record of ledger.records) {
        if (record.targets.some(target => !stableTargetKeys.has(`${target.kind}:${target.id}`)))
            findings.push(Object.freeze({ requirementId: record.requirementId, code: "capability-requirement-target-stale" }));
        const contracts = record.constraints.filter(value => value.startsWith("contract:")).map(value => value.slice(9));
        if (record.status === "retry-ready" && (contracts.length < 1 || contracts.some(id => !capabilityLocks.has(id))))
            findings.push(Object.freeze({ requirementId: record.requirementId, code: "capability-requirement-lock-missing" }));
    }
    return Object.freeze(findings.sort((a, b) => a.requirementId.localeCompare(b.requirementId, "en") || a.code.localeCompare(b.code, "en")));
}
export function projectRequirementGates(ledger: CapabilityRequirementLedger): Readonly<{ problems: readonly Readonly<{ code: string;
requirementId: string; severity: "warning" | "error"; target: CapabilityTarget }>[]; ready: boolean; playBlocked: boolean; buildBlocked: boolean }> {
    const problems = ledger.records.filter(record => record.status !== "resolved" && record.status !== "dismissed").map(record => Object.freeze({
        code: record.required && !(record.status === "fallback-active" && record.fallback.approved)
            ? "capability-requirement-unresolved" : "capability-requirement-fallback",
        requirementId: record.requirementId,
        severity: record.required && !(record.status === "fallback-active" && record.fallback.approved) ? "error" as const : "warning" as const,
        target: record.targets[0]!
    })).sort((a, b) => a.requirementId.localeCompare(b.requirementId, "en"));
    const blocked = problems.some(problem => problem.severity === "error");
    return Object.freeze({ problems: Object.freeze(problems), ready: !blocked, playBlocked: blocked, buildBlocked: blocked });
}
export function encodeRequirementLedger(ledger: CapabilityRequirementLedger): Uint8Array {
    return new TextEncoder().encode(JSON.stringify({ format: "AXCAPREQLEDGER1", revision: ledger.revision, records: ledger.records }));
}
export function decodeRequirementLedger(bytes: Uint8Array): CapabilityRequirementLedger {
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 16777216) throw new RangeError("ledger bytes are invalid");
    const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (value?.format !== "AXCAPREQLEDGER1" || !Array.isArray(value.records)) throw new RangeError("ledger format is invalid");
    const records = Object.freeze(value.records.map((record: CapabilityRequirement) => Object.freeze({ ...record,
        targets: Object.freeze(record.targets.map(target => Object.freeze({ ...target }))),
        constraints: Object.freeze([...record.constraints]), fallback: Object.freeze({ ...record.fallback,
            limitations: Object.freeze([...record.fallback.limitations]) }), retry: Object.freeze({ ...record.retry }) })));
    return createRequirementLedger(value.revision, records);
}
export function createRequirementProjectExtension(ledger: CapabilityRequirementLedger): RequirementProjectExtension {
    return Object.freeze({ format: "AXPROJECTCAPREQ1", bytes: encodeRequirementLedger(ledger) });
}
export function restoreRequirementProjectExtension(extension: RequirementProjectExtension): CapabilityRequirementLedger {
    if (!Object.isFrozen(extension) || extension.format !== "AXPROJECTCAPREQ1" || !(extension.bytes instanceof Uint8Array))
        throw new RangeError("Project-v2 requirement extension is invalid");
    return decodeRequirementLedger(extension.bytes.slice());
}
export function assertRequirementLaunchable(ledger: CapabilityRequirementLedger, stableTargets: ReadonlySet<string>,
locks: ReadonlyMap<string, string>): Readonly<{ requirementRevision: number; requirementIds: readonly string[] }> {
    const gates = projectRequirementGates(ledger), compatibility = assessRequirementCompatibility(ledger, stableTargets, locks);
    if (gates.playBlocked || gates.buildBlocked || compatibility.length > 0) throw new RangeError("capability requirements block Play and Build");
    return Object.freeze({ requirementRevision: ledger.revision, requirementIds: Object.freeze(ledger.records
        .filter(record => record.status === "resolved" || record.status === "dismissed" || record.status === "fallback-active")
        .map(record => record.requirementId).sort()) });
}
