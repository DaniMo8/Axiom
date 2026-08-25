import assert from "node:assert/strict";
import test from "node:test";
import { candidateCreateActivityDrawer, candidateDestroyActivityDrawer, candidateReadActivityDrawer,
    candidateRemoveActivityProducer, candidateReplaceActivityProducer, candidateSetActivityPlaySession,
    type CandidateActivityCursor, type CandidateActivityRecord, type CandidateActivityTab }
    from "../experiments/activity-drawer-candidate.ts";

const frozen = <T extends object>(value: T): Readonly<T> => Object.freeze(value);
const projectId = frozen({ kind: "project" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f" });
const playId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c073990" });
const receiptId = frozen({ kind: "receipt" as const, value: "01890f72-7b2c-7cc8-98c4-dc0c0c073991" });
const digest = "a".repeat(64);

function record(recordId: string, sequence: number, overrides: Partial<CandidateActivityRecord> = {}) {
    return frozen({ recordId, sequence, domain: "project" as const, severity: "info" as const, state: "open" as const,
        title: "Visible title", message: "Safe diagnostic", targetId: null, receiptId: null, playSessionId: null,
        progressBasisPoints: null, calibration: null, performanceOutcome: null, redaction: "shown" as const,
        redactionReasonCode: null, actions: frozen([]), ...overrides });
}
function snapshot(tab: CandidateActivityTab, producerId: string, generation: number,
records: readonly CandidateActivityRecord[], epoch = 1) {
    return frozen({ projectId, producerId, producerEpoch: epoch, producerGeneration: generation, tab,
        authorityRevision: generation, redactionPolicyId: "axiom.redaction", redactionPolicyRevision: 1,
        redactionPolicyDigest: digest, droppedCount: 0, records: frozen([...records]) });
}
function query(tab: CandidateActivityTab, cursor: CandidateActivityCursor | null = null, limit = 200) {
    return frozen({ tab, domain: "all" as const, severity: "all" as const, text: null, cursor, limit });
}

test("independent producers replace atomically and retain deterministic identity", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    candidateReplaceActivityProducer(drawer, 0, snapshot("problems", "compiler", 0,
        [record("second", 1), record("first", 2, { severity: "error" })]));
    candidateReplaceActivityProducer(drawer, 1, snapshot("problems", "validator", 0, [record("third", 3)]));
    assert.deepEqual(candidateReadActivityDrawer(drawer, query("problems")).rows.map(row => row.recordId),
        ["first", "third", "second"]);
    assert.throws(() => candidateReplaceActivityProducer(drawer, 1,
        snapshot("problems", "compiler", 1, [record("lost", 4)])), /aggregate generation is stale/u);
    assert.equal(candidateReadActivityDrawer(drawer, query("problems")).matched, 3);
    candidateReplaceActivityProducer(drawer, 2, snapshot("problems", "compiler", 1, [record("replacement", 5)]));
    const rows = candidateReadActivityDrawer(drawer, query("problems")).rows;
    assert.deepEqual(rows.map(row => row.recordId), ["replacement", "third"]);
    assert.match(rows[0]!.stableKey, /problems\/compiler\/1\/replacement$/u);
});

test("pagination is bounded, nominal and invalidated by any aggregate change", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    candidateReplaceActivityProducer(drawer, 0, snapshot("console", "log", 0,
        [record("one", 1), record("two", 2), record("three", 3)]));
    const first = candidateReadActivityDrawer(drawer, query("console", null, 2));
    assert.deepEqual(first.rows.map(row => row.recordId), ["three", "two"]);
    assert.deepEqual(candidateReadActivityDrawer(drawer, query("console", first.nextCursor, 2)).rows
        .map(row => row.recordId), ["one"]);
    assert.throws(() => candidateReadActivityDrawer(drawer, frozen({ ...query("console"), cursor:
        frozen({ ...first.nextCursor! }) }) as never), /cursor is stale or foreign/u);
    candidateReplaceActivityProducer(drawer, 1, snapshot("console", "log", 1, [record("four", 4)]));
    assert.throws(() => candidateReadActivityDrawer(drawer, query("console", first.nextCursor, 2)), /cursor is stale/u);
});

test("Runtime Watch is Play-bound, observation-only, and releases before session transition", () => {
    const drawer = candidateCreateActivityDrawer(projectId, playId);
    const runtime = record("fps", 1, { domain: "runtime", playSessionId: playId,
        actions: frozen([frozen({ kind: "copy-diagnostic" as const, commandId: "runtime.copy", enabled: true,
            disabledReason: null })]) });
    candidateReplaceActivityProducer(drawer, 0, snapshot("runtime-watch", "runtime", 0, [runtime]));
    assert.throws(() => candidateSetActivityPlaySession(drawer, 1, null), /must be released/u);
    assert.throws(() => candidateReplaceActivityProducer(drawer, 1, snapshot("runtime-watch", "runtime", 1,
        [record("bad", 2, { domain: "runtime", playSessionId: playId, actions: frozen([frozen({ kind: "fix" as const,
            commandId: "runtime.fix", enabled: true, disabledReason: null })]) })])), /tab authority/u);
    candidateRemoveActivityProducer(drawer, 1, "runtime-watch", "runtime");
    candidateSetActivityPlaySession(drawer, 2, null);
    assert.equal(drawer.generation, 3);
});

test("Performance and History cannot fabricate authority", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    assert.throws(() => candidateReplaceActivityProducer(drawer, 0, snapshot("performance", "profiler", 0,
        [record("budget", 1, { calibration: "uncalibrated", performanceOutcome: "pass" })])), /tab authority/u);
    assert.throws(() => candidateReplaceActivityProducer(drawer, 0, snapshot("history", "receipts", 0,
        [record("commit", 1)])), /tab authority/u);
    candidateReplaceActivityProducer(drawer, 0, snapshot("history", "receipts", 0,
        [record("commit", 1, { receiptId })]));
    assert.equal(candidateReadActivityDrawer(drawer, query("history")).rows[0]!.receiptId?.kind, "receipt");
});

test("unsafe text, duplicate records and accessors fail closed without invoking getters", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    assert.throws(() => candidateReplaceActivityProducer(drawer, 0, snapshot("console", "log", 0,
        [record("secret", 1, { message: "api_key=hidden" })])), /unsafe/u);
    assert.throws(() => candidateReplaceActivityProducer(drawer, 0, snapshot("console", "log", 0,
        [record("same", 1), record("same", 2)])), /duplicate/u);
    let invoked = false;
    const hostile = Object.freeze(Object.defineProperty({}, "tab", { enumerable: true, get: () => {
        invoked = true; return "console";
    } }));
    assert.throws(() => candidateReadActivityDrawer(drawer, hostile as never), /query is invalid/u);
    assert.equal(invoked, false);
});

test("producer fences survive removal and reject epoch and authority rollback", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    candidateReplaceActivityProducer(drawer, 0, snapshot("problems", "compiler", 0, [record("one", 1)], 1));
    candidateRemoveActivityProducer(drawer, 1, "problems", "compiler");
    assert.throws(() => candidateReplaceActivityProducer(drawer, 2,
        snapshot("problems", "compiler", 0, [record("replay", 2)], 1)), /not contiguous/u);
    candidateReplaceActivityProducer(drawer, 2, frozen({
        ...snapshot("problems", "compiler", 0, [record("two", 2)], 2), authorityRevision: 5
    }));
    assert.throws(() => candidateReplaceActivityProducer(drawer, 3,
        frozen({ ...snapshot("problems", "compiler", 1, [record("rollback", 3)], 2), authorityRevision: 0 })),
    /authority revision rolled back/u);
});

test("redaction provenance is pinned and omitted records carry no actionable payload", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    assert.throws(() => candidateReplaceActivityProducer(drawer, 0,
        frozen({ ...snapshot("problems", "compiler", 0, []), redactionPolicyDigest: "b".repeat(64) })),
    /not trusted/u);
    const omitted = record("omitted", 1, { title: "Diagnostic omitted",
        message: "Content was omitted by the active redaction policy.", redaction: "omitted",
        redactionReasonCode: "SECRET_REMOVED" });
    candidateReplaceActivityProducer(drawer, 0, snapshot("problems", "compiler", 0, [omitted]));
    assert.throws(() => candidateReplaceActivityProducer(drawer, 1, snapshot("problems", "compiler", 1,
        [record("leak", 2, { redaction: "omitted", redactionReasonCode: "SECRET_REMOVED" })])),
    /actionable payload/u);
});

test("bounded top-window selection matches the exhaustive deterministic order across every page", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null), values = Array.from({ length: 1000 }, (_, index) =>
        record("item" + String(index).padStart(4, "0"), (index * 8191) % 1000));
    candidateReplaceActivityProducer(drawer, 0, snapshot("console", "log", 0, values));
    const expected = [...values].sort((left, right) => right.sequence - left.sequence
        || left.recordId.localeCompare(right.recordId, "en")).map(value => value.recordId), actual: string[] = [];
    let cursor: CandidateActivityCursor | null = null;
    do {
        const windowValue = candidateReadActivityDrawer(drawer, query("console", cursor, 37));
        actual.push(...windowValue.rows.map(value => value.recordId)); cursor = windowValue.nextCursor;
    } while (cursor !== null);
    assert.deepEqual(actual, expected);
    assert.equal(new Set(actual).size, 1000);
});

test("producer capacity and action-state relationships fail atomically", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    for (let index = 0; index < 256; index += 1)
        candidateReplaceActivityProducer(drawer, index, snapshot("tasks", "p" + index, 0, []));
    assert.throws(() => candidateReplaceActivityProducer(drawer, 256, snapshot("tasks", "overflow", 0, [])),
        /producer capacity exceeded/u);
    assert.equal(drawer.producerCount, 256);
    const another = candidateCreateActivityDrawer(projectId, null), cancel = frozen({ kind: "cancel" as const,
        commandId: "task.cancel", enabled: true, disabledReason: null }), reconcile = frozen({ kind: "reconcile" as const,
        commandId: "task.reconcile", enabled: true, disabledReason: null });
    assert.throws(() => candidateReplaceActivityProducer(another, 0, snapshot("tasks", "task", 0,
        [record("done", 1, { state: "succeeded", actions: frozen([cancel]) })])), /tab authority/u);
    assert.throws(() => candidateReplaceActivityProducer(another, 0, snapshot("tasks", "task", 0,
        [record("known", 1, { state: "running", actions: frozen([reconcile]) })])), /tab authority/u);
    assert.equal(another.generation, 0);
});

test("destroy is idempotent and makes all read/write operations fail closed", () => {
    const drawer = candidateCreateActivityDrawer(projectId, null);
    candidateDestroyActivityDrawer(drawer);
    candidateDestroyActivityDrawer(drawer);
    assert.equal(drawer.closed, true);
    assert.throws(() => candidateReadActivityDrawer(drawer, query("problems")), /closed or foreign/u);
});
