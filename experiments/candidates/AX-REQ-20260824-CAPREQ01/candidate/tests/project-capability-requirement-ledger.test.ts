import assert from "node:assert/strict";
import test from "node:test";
import { abortRequirementMutation, commitRequirementMutation, createRequirementLedger, decodeRequirementLedger,
encodeRequirementLedger, prepareRequirementUpsert, projectRequirementGates, assessRequirementCompatibility,
assertRequirementLaunchable, createRequirementProjectExtension, prepareRequirementStatus, restoreRequirementProjectExtension,
type CapabilityRequirement }
from "../src/project/project-capability-requirement-ledger.ts";

const record = (overrides: Partial<CapabilityRequirement> = {}): CapabilityRequirement => Object.freeze({
    requirementId: "requirement:media-place", originatingCommandId: "AX-WLD-068",
    targets: Object.freeze([Object.freeze({ kind: "entity" as const, id: "entity:hero" })]),
    constraints: Object.freeze(["contract:AX-MEDIA-001", "deterministic"]), requestId: "AX-REQ-20260824-MEDPROJ01",
    required: true, fallback: Object.freeze({ approved: false, behavior: "Keep authored entity disabled.",
        limitations: Object.freeze(["No audio or VFX in Play or Build."]) }), status: "unresolved" as const,
    retry: Object.freeze({ mode: "manual-review" as const, consequential: true, reviewedBy: null, reviewedRevision: null }), ...overrides
});

test("candidate revision-fences prepare/commit and preserves prior authority", () => {
    const original = createRequirementLedger(), prepared = prepareRequirementUpsert(original, 0, record());
    assert.equal(original.records.length, 0);
    assert.throws(() => prepareRequirementUpsert(original, 1, record()), /stale/u);
    const receipt = commitRequirementMutation(prepared);
    assert.deepEqual([receipt.baseRevision, receipt.revision, receipt.ledger.records.length], [0, 1, 1]);
    assert.throws(() => commitRequirementMutation(prepared), /closed/u);
});

test("candidate round-trips canonical unresolved requirements and deterministic blockers", () => {
    const ledger = commitRequirementMutation(prepareRequirementUpsert(createRequirementLedger(), 0, record())).ledger;
    const reopened = decodeRequirementLedger(encodeRequirementLedger(ledger));
    assert.deepEqual(reopened, ledger);
    const gates = projectRequirementGates(reopened);
    assert.deepEqual([gates.ready, gates.playBlocked, gates.buildBlocked], [false, true, true]);
    assert.deepEqual(gates.problems.map(problem => problem.code), ["capability-requirement-unresolved"]);
});

test("candidate supports honest fallback without hiding its warning", () => {
    const fallback = record({ status: "fallback-active", fallback: Object.freeze({ approved: true,
        behavior: "Use a static marker.", limitations: Object.freeze(["No animated media output."]) }) });
    const gates = projectRequirementGates(createRequirementLedger(2, Object.freeze([fallback])));
    assert.deepEqual([gates.ready, gates.playBlocked, gates.buildBlocked], [true, false, false]);
    assert.equal(gates.problems[0]?.severity, "warning");
});

test("candidate rejects candidate paths and cannot execute consequential retry", () => {
    assert.throws(() => createRequirementLedger(0, Object.freeze([record({
        fallback: Object.freeze({ approved: false, behavior: "Import experiments/candidate/runtime.ts",
            limitations: Object.freeze(["Unsafe."]) }) })])), /invalid/u);
    const ledger = createRequirementLedger(0, Object.freeze([record({ status: "retry-ready", retry: Object.freeze({
        mode: "manual-review", consequential: true, reviewedBy: "reviewer:one", reviewedRevision: 8 }) })]));
    assert.equal("execute" in ledger.records[0]!.retry, false);
});

test("candidate abort is idempotent and leaves ledger unchanged", () => {
    const ledger = createRequirementLedger(), prepared = prepareRequirementUpsert(ledger, 0, record());
    abortRequirementMutation(prepared); abortRequirementMutation(prepared);
    assert.throws(() => commitRequirementMutation(prepared), /closed/u);
    assert.deepEqual(ledger, createRequirementLedger());
});

test("candidate Project-v2 extension owns bytes and round-trips unresolved records", () => {
    const ledger = createRequirementLedger(7, Object.freeze([record()])), extension = createRequirementProjectExtension(ledger);
    const reopened = restoreRequirementProjectExtension(extension); extension.bytes[0] = 0;
    assert.deepEqual(reopened, ledger);
    assert.equal(projectRequirementGates(reopened).buildBlocked, true);
});

test("candidate transition matrix requires review and never auto-replays", () => {
    const base = createRequirementLedger(3, Object.freeze([record()]));
    assert.throws(() => prepareRequirementStatus(base, 3, "requirement:media-place", "resolved", null), /transition/u);
    assert.throws(() => prepareRequirementStatus(base, 3, "requirement:media-place", "retry-ready", null), /transition/u);
    const ready = commitRequirementMutation(prepareRequirementStatus(base, 3, "requirement:media-place", "retry-ready",
        Object.freeze({ reviewer: "reviewer:one", projectRevision: 12 }))).ledger;
    assert.equal(ready.records[0]?.retry.reviewedRevision, 12);
    assert.equal(Object.keys(ready.records[0]!.retry).includes("execute"), false);
    assert.throws(() => prepareRequirementStatus(createRequirementLedger(9, Object.freeze([record({ status: "resolved" })])),
        9, "requirement:media-place", "unresolved", null), /transition/u);
});

test("candidate reports stale stable targets and missing exact capability locks", () => {
    const ready = record({ status: "retry-ready", retry: Object.freeze({ mode: "manual-review", consequential: true,
        reviewedBy: "reviewer:one", reviewedRevision: 4 }) }), ledger = createRequirementLedger(4, Object.freeze([ready]));
    assert.deepEqual(assessRequirementCompatibility(ledger, new Set(), new Map()).map(item => item.code),
        ["capability-requirement-lock-missing", "capability-requirement-target-stale"]);
    assert.deepEqual(assessRequirementCompatibility(ledger, new Set(["entity:entity:hero"]),
        new Map([["AX-MEDIA-001", "1.0.0"]])), []);
});

test("candidate projects exact Problems/readiness/Play/Build and standalone closure excludes candidate state", () => {
    const fallback = createRequirementLedger(5, Object.freeze([record({ status: "fallback-active", fallback: Object.freeze({ approved: true,
        behavior: "Use marker.", limitations: Object.freeze(["No media."]) }) })]));
    const targets = new Set(["entity:entity:hero"]), closure = assertRequirementLaunchable(fallback, targets, new Map());
    assert.deepEqual(closure, { requirementRevision: 5, requirementIds: ["requirement:media-place"] });
    assert.equal(JSON.stringify(closure).includes("experiments"), false);
    assert.throws(() => assertRequirementLaunchable(createRequirementLedger(1, Object.freeze([record()])), targets, new Map()), /block/u);
});

test("candidate enforces hostile collection limits", () => {
    const manyTargets = Object.freeze(Array.from({ length: 65 }, (_, index) => Object.freeze({ kind: "entity" as const,
        id: `entity:item-${index}` })));
    assert.throws(() => createRequirementLedger(0, Object.freeze([record({ targets: manyTargets })])), /identity/u);
    const repeated = Object.freeze([Object.freeze({ kind: "entity" as const, id: "entity:hero" }),
        Object.freeze({ kind: "entity" as const, id: "entity:hero" })]);
    assert.throws(() => createRequirementLedger(0, Object.freeze([record({ targets: repeated })])), /duplicated/u);
});
