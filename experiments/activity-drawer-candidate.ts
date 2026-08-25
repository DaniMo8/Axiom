import { projectStableIdKey, validateProjectStableId, type ProjectStableId } from "../src/project/project-domain-identity.ts";

export type CandidateActivityTab = "problems" | "console" | "runtime-watch" | "imports" | "tasks" | "performance" | "history";
export type CandidateActivityDomain = "project" | "game" | "scene" | "asset" | "data" | "runtime";
export type CandidateActivitySeverity = "error" | "warning" | "info";
export type CandidateActivityState = "open" | "queued" | "running" | "cancel-requested" | "committing" | "succeeded"
    | "failed" | "cancelled" | "unknown" | "stale";
export type CandidateActivityActionKind = "locate" | "fix" | "cancel" | "open-receipt" | "copy-diagnostic"
    | "retry" | "review-retry" | "refresh" | "undo" | "reconcile";
export interface CandidateActivityAction {
    readonly kind: CandidateActivityActionKind;
    readonly commandId: string;
    readonly enabled: boolean;
    readonly disabledReason: string | null;
}
export interface CandidateActivityRecord {
    readonly recordId: string;
    readonly sequence: number;
    readonly domain: CandidateActivityDomain;
    readonly severity: CandidateActivitySeverity;
    readonly state: CandidateActivityState;
    readonly title: string;
    readonly message: string;
    readonly targetId: ProjectStableId | null;
    readonly receiptId: ProjectStableId | null;
    readonly playSessionId: ProjectStableId | null;
    readonly progressBasisPoints: number | null;
    readonly calibration: "calibrated" | "uncalibrated" | null;
    readonly performanceOutcome: "not-evaluated" | "pass" | "fail" | null;
    readonly redaction: "shown" | "redacted" | "omitted";
    readonly redactionReasonCode: string | null;
    readonly actions: readonly CandidateActivityAction[];
}
export interface CandidateActivityProducerSnapshot {
    readonly projectId: ProjectStableId;
    readonly producerId: string;
    readonly producerEpoch: number;
    readonly producerGeneration: number;
    readonly tab: CandidateActivityTab;
    readonly authorityRevision: number;
    readonly redactionPolicyId: string;
    readonly redactionPolicyRevision: number;
    readonly redactionPolicyDigest: string;
    readonly droppedCount: number;
    readonly records: readonly CandidateActivityRecord[];
}
export interface CandidateActivityDrawer {
    readonly projectId: ProjectStableId;
    readonly generation: number;
    readonly producerCount: number;
    readonly closed: boolean;
}
export interface CandidateActivityQuery {
    readonly tab: CandidateActivityTab;
    readonly domain: CandidateActivityDomain | "all";
    readonly severity: CandidateActivitySeverity | "all";
    readonly text: string | null;
    readonly cursor: CandidateActivityCursor | null;
    readonly limit: number;
}
export interface CandidateActivityCursor {
    readonly format: "AXDRAWERCURSOR1";
    readonly generation: number;
    readonly tab: CandidateActivityTab;
    readonly filterKey: string;
    readonly offset: number;
}
export interface CandidateActivityRow extends CandidateActivityRecord {
    readonly stableKey: string;
    readonly producerId: string;
    readonly producerEpoch: number;
    readonly producerGeneration: number;
    readonly tab: CandidateActivityTab;
}
export interface CandidateActivityWindow {
    readonly format: "AXDRAWERWINDOW1";
    readonly generation: number;
    readonly tab: CandidateActivityTab;
    readonly total: number;
    readonly matched: number;
    readonly dropped: number;
    readonly rows: readonly CandidateActivityRow[];
    readonly nextCursor: CandidateActivityCursor | null;
}
interface DrawerState {
    projectId: ProjectStableId;
    generation: number;
    activePlaySessionId: ProjectStableId | null;
    producers: Map<string, CandidateActivityProducerSnapshot>;
    producerFences: Map<string, CandidateActivityProducerSnapshot>;
    closed: boolean;
}
const drawers = new WeakMap<CandidateActivityDrawer, DrawerState>();
const cursors = new WeakSet<CandidateActivityCursor>();
const windows = new WeakSet<CandidateActivityWindow>();
const tabs = new Set<CandidateActivityTab>(["problems", "console", "runtime-watch", "imports", "tasks", "performance", "history"]);
const domains = new Set<CandidateActivityDomain>(["project", "game", "scene", "asset", "data", "runtime"]);
const severities = new Set<CandidateActivitySeverity>(["error", "warning", "info"]);
const states = new Set<CandidateActivityState>(["open", "queued", "running", "cancel-requested", "committing", "succeeded",
    "failed", "cancelled", "unknown", "stale"]);
const actions = new Set<CandidateActivityActionKind>(["locate", "fix", "cancel", "open-receipt", "copy-diagnostic",
    "retry", "review-retry", "refresh", "undo", "reconcile"]);
const TOKEN = /^[a-z][a-z0-9]*(?:[.:-][a-z0-9]+){0,15}$/u, CODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){0,7}$/u,
    HASH = /^[0-9a-f]{64}$/u;
const tabCaps: Readonly<Record<CandidateActivityTab, number>> = Object.freeze({
    problems: 8192, console: 65536, "runtime-watch": 65536, imports: 8192, tasks: 4096, performance: 4096, history: 16384
});
const MAX_PRODUCERS = 256, REDACTION_POLICY_ID = "axiom.redaction", REDACTION_POLICY_REVISION = 1,
    REDACTION_POLICY_DIGEST = "a".repeat(64), OMITTED_TITLE = "Diagnostic omitted",
    OMITTED_MESSAGE = "Content was omitted by the active redaction policy.";

function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value)
        || Object.getPrototypeOf(value) !== Object.prototype
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(label + " is invalid");
    const descriptors = Object.getOwnPropertyDescriptors(value), output: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
        const descriptor = descriptors[key];
        if (descriptor === undefined || !("value" in descriptor) || descriptor.get !== undefined || descriptor.set !== undefined
            || descriptor.writable || descriptor.configurable || !descriptor.enumerable) throw new TypeError(label + " is invalid");
        output[key] = descriptor.value;
    }
    return output;
}
function integer(value: unknown, maximum: number, label: string): number {
    if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > maximum)
        throw new RangeError(label + " is invalid");
    return value as number;
}
function id(value: unknown, label: string, kind?: string): ProjectStableId {
    const row = exact(value, ["kind", "value"], label),
        owned = validateProjectStableId(Object.freeze({ kind: row["kind"], value: row["value"] }));
    if (kind !== undefined && owned.kind !== kind) throw new TypeError(label + " has the wrong kind");
    return owned;
}
function hasUnpairedSurrogate(value: string): boolean {
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            if (index + 1 >= value.length) return true;
            const next = value.charCodeAt(index + 1);
            if (next < 0xdc00 || next > 0xdfff) return true;
            index += 1;
        } else if (unit >= 0xdc00 && unit <= 0xdfff) return true;
    }
    return false;
}
function visible(value: unknown, maximum: number, label: string): string {
    if (typeof value !== "string" || value.length < 1 || value.length > maximum || value.trim() !== value
        || value !== value.normalize("NFC") || /[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(value)
        || hasUnpairedSurrogate(value)
        || /(?:bearer\s+[a-z0-9._-]+|password\s*=|api[_-]?key\s*=|[a-z]:\\|\/users\/|\/home\/)/iu.test(value))
        throw new TypeError(label + " is unsafe");
    return value;
}
function ownAction(value: unknown): CandidateActivityAction {
    const row = exact(value, ["kind", "commandId", "enabled", "disabledReason"], "activity action"),
        kind = row["kind"], commandId = row["commandId"], enabled = row["enabled"], reason = row["disabledReason"];
    if (typeof kind !== "string" || !actions.has(kind as CandidateActivityActionKind)
        || typeof commandId !== "string" || !TOKEN.test(commandId) || typeof enabled !== "boolean"
        || (enabled as boolean) !== (reason === null)
        || reason !== null && visible(reason, 240, "disabled reason") !== reason) throw new TypeError("activity action is invalid");
    return Object.freeze({ kind: kind as CandidateActivityActionKind, commandId, enabled, disabledReason: reason as string | null });
}
function ownRecord(value: unknown, tab: CandidateActivityTab, activePlaySessionId: ProjectStableId | null): CandidateActivityRecord {
    const keys = ["recordId", "sequence", "domain", "severity", "state", "title", "message", "targetId", "receiptId",
        "playSessionId", "progressBasisPoints", "calibration", "performanceOutcome", "redaction", "redactionReasonCode", "actions"],
        row = exact(value, keys, "activity record"), recordId = row["recordId"], domain = row["domain"],
        severity = row["severity"], recordState = row["state"], rawActions = row["actions"], redaction = row["redaction"],
        redactionReasonCode = row["redactionReasonCode"];
    if (typeof recordId !== "string" || !TOKEN.test(recordId) || typeof domain !== "string"
        || !domains.has(domain as CandidateActivityDomain) || typeof severity !== "string"
        || !severities.has(severity as CandidateActivitySeverity) || typeof recordState !== "string"
        || !states.has(recordState as CandidateActivityState) || !Array.isArray(rawActions) || !Object.isFrozen(rawActions)
        || rawActions.length > 8 || redaction !== "shown" && redaction !== "redacted" && redaction !== "omitted"
        || (redaction === "shown") !== (redactionReasonCode === null)
        || redactionReasonCode !== null && (typeof redactionReasonCode !== "string" || !CODE.test(redactionReasonCode)))
        throw new TypeError("activity record vocabulary is invalid");
    const targetId = row["targetId"] === null ? null : id(row["targetId"], "activity target ID"),
        receiptId = row["receiptId"] === null ? null : id(row["receiptId"], "activity receipt ID", "receipt"),
        playSessionId = row["playSessionId"] === null ? null : id(row["playSessionId"], "Play session ID", "receipt"),
        progress = row["progressBasisPoints"], calibration = row["calibration"], performanceOutcome = row["performanceOutcome"],
        ownedActions = Object.freeze(rawActions.map(ownAction));
    if (progress !== null && (!Number.isInteger(progress) || (progress as number) < 0 || (progress as number) > 10_000)
        || tab === "runtime-watch" && (activePlaySessionId === null || playSessionId === null
            || projectStableIdKey(playSessionId) !== projectStableIdKey(activePlaySessionId))
        || tab !== "runtime-watch" && playSessionId !== null
        || tab === "runtime-watch" && ownedActions.some(action => action.kind === "fix" || action.kind === "cancel"
            || action.kind === "retry" || action.kind === "undo")
        || tab === "performance" && (calibration !== "calibrated" && calibration !== "uncalibrated"
            || performanceOutcome !== "not-evaluated" && performanceOutcome !== "pass" && performanceOutcome !== "fail"
            || calibration === "uncalibrated" && performanceOutcome === "pass")
        || tab !== "performance" && (calibration !== null || performanceOutcome !== null)
        || tab === "history" && receiptId === null
        || tab === "console" && ownedActions.some(action => action.kind === "fix" || action.kind === "cancel"
            || action.kind === "retry" || action.kind === "undo")
        || tab === "performance" && ownedActions.some(action => action.kind === "fix" || action.kind === "cancel"
            || action.kind === "retry" || action.kind === "undo")
        || ownedActions.some(action => action.kind === "open-receipt" && receiptId === null
            || action.kind === "reconcile" && recordState !== "unknown"
            || action.kind === "retry" && recordState !== "failed" && recordState !== "stale"
            || action.kind === "review-retry" && recordState !== "failed" && recordState !== "cancelled"
            || action.kind === "refresh" && recordState !== "stale"
            || action.kind === "cancel" && recordState !== "queued" && recordState !== "running"
                && recordState !== "cancel-requested"))
        throw new TypeError("activity record does not satisfy tab authority");
    const title = visible(row["title"], 240, "activity title"), message = visible(row["message"], 1024, "activity message");
    if (redaction === "omitted" && (title !== OMITTED_TITLE || message !== OMITTED_MESSAGE || targetId !== null
        || receiptId !== null || playSessionId !== null || progress !== null || ownedActions.length !== 0))
        throw new TypeError("omitted activity record contains actionable payload");
    return Object.freeze({ recordId, sequence: integer(row["sequence"], Number.MAX_SAFE_INTEGER, "activity sequence"),
        domain: domain as CandidateActivityDomain, severity: severity as CandidateActivitySeverity,
        state: recordState as CandidateActivityState, title, message, targetId, receiptId, playSessionId,
        progressBasisPoints: progress as number | null, calibration: calibration as CandidateActivityRecord["calibration"],
        performanceOutcome: performanceOutcome as CandidateActivityRecord["performanceOutcome"],
        redaction, redactionReasonCode: redactionReasonCode as string | null, actions: ownedActions });
}
function ownSnapshot(value: unknown, activePlaySessionId: ProjectStableId | null): CandidateActivityProducerSnapshot {
    const keys = ["projectId", "producerId", "producerEpoch", "producerGeneration", "tab", "authorityRevision",
        "redactionPolicyId", "redactionPolicyRevision", "redactionPolicyDigest", "droppedCount", "records"],
        row = exact(value, keys, "activity producer snapshot"), tab = row["tab"], producerId = row["producerId"],
        policyId = row["redactionPolicyId"], digest = row["redactionPolicyDigest"], rawRecords = row["records"];
    if (typeof tab !== "string" || !tabs.has(tab as CandidateActivityTab) || typeof producerId !== "string"
        || !TOKEN.test(producerId) || typeof policyId !== "string" || !TOKEN.test(policyId)
        || typeof digest !== "string" || !HASH.test(digest) || !Array.isArray(rawRecords) || !Object.isFrozen(rawRecords)
        || rawRecords.length > 4096) throw new TypeError("activity producer snapshot is invalid");
    if (policyId !== REDACTION_POLICY_ID || row["redactionPolicyRevision"] !== REDACTION_POLICY_REVISION
        || digest !== REDACTION_POLICY_DIGEST) throw new TypeError("activity redaction policy is not trusted");
    const ownedRecords = Object.freeze(rawRecords.map(record => ownRecord(record, tab as CandidateActivityTab, activePlaySessionId))),
        ids = new Set(ownedRecords.map(record => record.recordId));
    if (ids.size !== ownedRecords.length) throw new TypeError("activity producer contains duplicate record IDs");
    return Object.freeze({ projectId: id(row["projectId"], "activity Project ID", "project"), producerId,
        producerEpoch: integer(row["producerEpoch"], 0xffff_ffff, "producer epoch"),
        producerGeneration: integer(row["producerGeneration"], 0xffff_ffff, "producer generation"),
        tab: tab as CandidateActivityTab, authorityRevision: integer(row["authorityRevision"], 0xffff_ffff, "authority revision"),
        redactionPolicyId: policyId, redactionPolicyRevision: integer(row["redactionPolicyRevision"], 0xffff_ffff,
            "redaction policy revision"), redactionPolicyDigest: digest,
        droppedCount: integer(row["droppedCount"], 0xffff_ffff, "dropped record count"), records: ownedRecords });
}
function requireDrawer(owner: CandidateActivityDrawer): DrawerState {
    const state = drawers.get(owner);
    if (state === undefined || state.closed || !Object.isFrozen(owner)) throw new TypeError("activity drawer is closed or foreign");
    return state;
}

/** Isolated R3 aggregate candidate. It is not production-importable or approved. */
export function candidateCreateActivityDrawer(projectIdInput: ProjectStableId,
activePlaySessionIdInput: ProjectStableId | null): CandidateActivityDrawer {
    const projectId = id(projectIdInput, "drawer Project ID", "project"),
        activePlaySessionId = activePlaySessionIdInput === null ? null : id(activePlaySessionIdInput, "active Play session ID", "receipt"),
        state: DrawerState = { projectId, generation: 0, activePlaySessionId, producers: new Map(),
            producerFences: new Map(), closed: false },
        owner = Object.freeze(Object.defineProperties({}, {
            projectId: { enumerable: true, get: () => state.projectId },
            generation: { enumerable: true, get: () => state.generation },
            producerCount: { enumerable: true, get: () => state.producers.size },
            closed: { enumerable: true, get: () => state.closed }
        })) as CandidateActivityDrawer;
    drawers.set(owner, state);
    return owner;
}

/** Atomically replaces exactly one producer segment. */
export function candidateReplaceActivityProducer(owner: CandidateActivityDrawer, expectedAggregateGeneration: number,
snapshotInput: CandidateActivityProducerSnapshot): number {
    const state = requireDrawer(owner), expected = integer(expectedAggregateGeneration, 0xffff_ffff, "aggregate generation"),
        snapshot = ownSnapshot(snapshotInput, state.activePlaySessionId);
    if (expected !== state.generation) throw new Error("activity aggregate generation is stale");
    if (projectStableIdKey(snapshot.projectId) !== projectStableIdKey(state.projectId))
        throw new Error("activity producer belongs to another Project");
    const key = snapshot.tab + ":" + snapshot.producerId, prior = state.producerFences.get(key);
    if (prior === undefined ? snapshot.producerGeneration !== 0
        : snapshot.producerEpoch === prior.producerEpoch
            ? snapshot.producerGeneration !== prior.producerGeneration + 1
            : snapshot.producerEpoch <= prior.producerEpoch || snapshot.producerGeneration !== 0)
        throw new Error("activity producer generation is not contiguous");
    if (prior !== undefined && snapshot.authorityRevision < prior.authorityRevision)
        throw new Error("activity producer authority revision rolled back");
    if (!state.producers.has(key) && state.producers.size >= MAX_PRODUCERS)
        throw new RangeError("activity producer capacity exceeded");
    let retained = snapshot.records.length;
    for (const producer of state.producers.values()) if (producer.tab === snapshot.tab && producer !== prior)
        retained += producer.records.length;
    if (retained > tabCaps[snapshot.tab]) throw new RangeError("activity tab retained capacity exceeded");
    state.producers.set(key, snapshot);
    state.producerFences.set(key, snapshot);
    state.generation += 1;
    return state.generation;
}
/** Removes a producer without allowing one authority to clear the other tab segments. */
export function candidateRemoveActivityProducer(owner: CandidateActivityDrawer, expectedAggregateGeneration: number,
tabInput: CandidateActivityTab, producerIdInput: string): number {
    const state = requireDrawer(owner), expected = integer(expectedAggregateGeneration, 0xffff_ffff, "aggregate generation");
    if (expected !== state.generation) throw new Error("activity aggregate generation is stale");
    if (!tabs.has(tabInput) || !TOKEN.test(producerIdInput)) throw new TypeError("activity producer identity is invalid");
    if (!state.producers.delete(tabInput + ":" + producerIdInput)) throw new Error("activity producer does not exist");
    state.generation += 1;
    return state.generation;
}

/** Changes the observed Play receipt only when Runtime Watch has no retained producer state. */
export function candidateSetActivityPlaySession(owner: CandidateActivityDrawer, expectedAggregateGeneration: number,
playSessionIdInput: ProjectStableId | null): number {
    const state = requireDrawer(owner), expected = integer(expectedAggregateGeneration, 0xffff_ffff, "aggregate generation");
    if (expected !== state.generation) throw new Error("activity aggregate generation is stale");
    for (const producer of state.producers.values()) if (producer.tab === "runtime-watch")
        throw new Error("Runtime Watch producers must be released before changing Play session");
    state.activePlaySessionId = playSessionIdInput === null ? null : id(playSessionIdInput, "active Play session ID", "receipt");
    state.generation += 1;
    return state.generation;
}
function filterKey(tab: CandidateActivityTab, domain: CandidateActivityDomain | "all",
severity: CandidateActivitySeverity | "all", text: string | null): string {
    return [tab, domain, severity, text ?? ""].join("|");
}
interface ActivityRecordReference {
    readonly producer: CandidateActivityProducerSnapshot;
    readonly record: CandidateActivityRecord;
}
function orderReference(tab: CandidateActivityTab, left: ActivityRecordReference, right: ActivityRecordReference): number {
    if (tab === "problems") {
        const rank = { error: 0, warning: 1, info: 2 }, difference = rank[left.record.severity] - rank[right.record.severity];
        if (difference !== 0) return difference;
    }
    if (tab === "imports" || tab === "tasks") {
        const terminal = (value: CandidateActivityState) => value === "succeeded" || value === "failed" || value === "cancelled";
        if (terminal(left.record.state) !== terminal(right.record.state)) return terminal(left.record.state) ? 1 : -1;
    }
    if (left.record.sequence !== right.record.sequence) return right.record.sequence - left.record.sequence;
    if (left.producer.producerId !== right.producer.producerId)
        return left.producer.producerId < right.producer.producerId ? -1 : 1;
    if (left.producer.producerEpoch !== right.producer.producerEpoch)
        return left.producer.producerEpoch - right.producer.producerEpoch;
    return left.record.recordId < right.record.recordId ? -1 : left.record.recordId > right.record.recordId ? 1 : 0;
}
function retainBest(heap: ActivityRecordReference[], value: ActivityRecordReference, capacity: number,
compare: (left: ActivityRecordReference, right: ActivityRecordReference) => number): void {
    const siftUp = (start: number): void => {
        let index = start;
        while (index > 0) {
            const parent = (index - 1) >>> 1;
            if (compare(heap[parent]!, heap[index]!) >= 0) break;
            [heap[parent], heap[index]] = [heap[index]!, heap[parent]!]; index = parent;
        }
    }, siftDown = (): void => {
        let index = 0;
        while (true) {
            const left = index * 2 + 1, right = left + 1;
            if (left >= heap.length) return;
            const worse = right < heap.length && compare(heap[right]!, heap[left]!) > 0 ? right : left;
            if (compare(heap[index]!, heap[worse]!) >= 0) return;
            [heap[index], heap[worse]] = [heap[worse]!, heap[index]!]; index = worse;
        }
    };
    if (heap.length < capacity) { heap.push(value); siftUp(heap.length - 1); }
    else if (compare(value, heap[0]!) < 0) { heap[0] = value; siftDown(); }
}

/** Bounded UI/agent-identical query with nominal generation-bound cursor. */
export function candidateReadActivityDrawer(owner: CandidateActivityDrawer,
queryInput: CandidateActivityQuery): CandidateActivityWindow {
    const state = requireDrawer(owner), row = exact(queryInput, ["tab", "domain", "severity", "text", "cursor", "limit"],
        "activity query"), tab = row["tab"], domain = row["domain"], severity = row["severity"], text = row["text"],
        limit = integer(row["limit"], 200, "activity query limit"), cursor = row["cursor"];
    if (limit < 1 || typeof tab !== "string" || !tabs.has(tab as CandidateActivityTab)
        || domain !== "all" && (typeof domain !== "string" || !domains.has(domain as CandidateActivityDomain))
        || severity !== "all" && (typeof severity !== "string" || !severities.has(severity as CandidateActivitySeverity))
        || text !== null && (typeof text !== "string" || text.length > 128 || text !== text.normalize("NFC")))
        throw new TypeError("activity query is invalid");
    const normalizedText = text === null ? null : text.toLocaleLowerCase("en-US"),
        key = filterKey(tab as CandidateActivityTab, domain as CandidateActivityDomain | "all",
            severity as CandidateActivitySeverity | "all", text as string | null);
    let offset = 0;
    if (cursor !== null) {
        if (typeof cursor !== "object" || !cursors.has(cursor as CandidateActivityCursor)
            || (cursor as CandidateActivityCursor).generation !== state.generation
            || (cursor as CandidateActivityCursor).tab !== tab || (cursor as CandidateActivityCursor).filterKey !== key)
            throw new Error("activity cursor is stale or foreign");
        offset = (cursor as CandidateActivityCursor).offset;
    }
    const retained: ActivityRecordReference[] = [], retainedCapacity = offset + limit,
        compare = (left: ActivityRecordReference, right: ActivityRecordReference) =>
            orderReference(tab as CandidateActivityTab, left, right);
    let total = 0, dropped = 0, matched = 0;
    for (const producer of state.producers.values()) {
        if (producer.tab !== tab) continue;
        total += producer.records.length;
        dropped += producer.droppedCount;
        for (const record of producer.records) {
            if ((domain === "all" || record.domain === domain) && (severity === "all" || record.severity === severity)
                && (normalizedText === null || (record.title + "\n" + record.message + "\n" + record.recordId)
                    .toLocaleLowerCase("en-US").includes(normalizedText))) {
                matched += 1;
                retainBest(retained, { producer, record }, retainedCapacity, compare);
            }
        }
    }
    retained.sort(compare);
    const windowRows = Object.freeze(retained.slice(offset).map(({ producer, record }) => {
        const stableKey = [projectStableIdKey(state.projectId), tab, producer.producerId,
            producer.producerEpoch, record.recordId].join("/");
        return Object.freeze({ ...record, stableKey, producerId: producer.producerId,
            producerEpoch: producer.producerEpoch, producerGeneration: producer.producerGeneration,
            tab: tab as CandidateActivityTab });
    })), nextOffset = offset + windowRows.length;
    let nextCursor: CandidateActivityCursor | null = null;
    if (nextOffset < matched) {
        nextCursor = Object.freeze({ format: "AXDRAWERCURSOR1", generation: state.generation,
            tab: tab as CandidateActivityTab, filterKey: key, offset: nextOffset });
        cursors.add(nextCursor);
    }
    const result = Object.freeze({ format: "AXDRAWERWINDOW1" as const, generation: state.generation,
        tab: tab as CandidateActivityTab, total, matched, dropped, rows: windowRows, nextCursor });
    windows.add(result);
    return result;
}

export function candidateValidateActivityWindow(value: CandidateActivityWindow): CandidateActivityWindow {
    if (typeof value !== "object" || value === null || !Object.isFrozen(value) || !windows.has(value))
        throw new TypeError("activity window is foreign");
    return value;
}

export function candidateDestroyActivityDrawer(owner: CandidateActivityDrawer): void {
    const state = drawers.get(owner);
    if (state === undefined || !Object.isFrozen(owner)) throw new TypeError("activity drawer is foreign");
    if (state.closed) return;
    state.producers.clear();
    state.producerFences.clear();
    state.closed = true;
}
