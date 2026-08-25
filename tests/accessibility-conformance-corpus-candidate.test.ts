import assert from "node:assert/strict";
import test from "node:test";
import { ACCESSIBILITY_DIMENSIONS, compileAccessibilityConformanceCorpus, type AccessibilityCaseStatus,
    type AccessibilityWorkflowEvidence } from "../experiments/accessibility-conformance-corpus-candidate.ts";

const freeze = <T>(value: T): Readonly<T> => Object.freeze(value);
function workflow(id: string,
overrides: Readonly<Partial<Record<(typeof ACCESSIBILITY_DIMENSIONS)[number], AccessibilityCaseStatus>>> = {}): AccessibilityWorkflowEvidence {
    return freeze({ workflowId: id, name: `Workflow ${id}`, cases: freeze(ACCESSIBILITY_DIMENSIONS.map(dimension => {
        const status = overrides[dimension] ?? "pass";
        return freeze({ dimension, status, evidenceIds: freeze(status === "not-run" || status === "not-applicable" || status === "blocked"
            ? [] : [`tests/${id}/${dimension}.json`]), explanation: status === "not-applicable" ? "This workflow has no authored audio."
                : status === "blocked" ? "Physical device laboratory is unavailable." : null });
    })) });
}

test("candidate compiles deterministic cross-workflow gaps without upgrading evidence", () => {
    const input = freeze([workflow("scene-place", { "captions-audio": "not-applicable", "touch-pointer": "blocked" }),
        workflow("audio-preview", { "screen-reader": "fail", "input-remapping": "not-run" })]);
    const result = compileAccessibilityConformanceCorpus(input);
    assert.equal(result.complete, false);
    assert.equal(result.workflowCount, 2);
    assert.equal(result.applicableCaseCount, 19);
    assert.deepEqual(result.gaps.map(gap => [gap.gapId, gap.status]), [
        ["a11y-audio-preview-screen-reader", "fail"], ["a11y-audio-preview-input-remapping", "not-run"],
        ["a11y-scene-place-touch-pointer", "blocked"]]);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.workflows) && Object.isFrozen(result.gaps));
});

test("candidate accepts complete coverage and sorts workflow identity", () => {
    const result = compileAccessibilityConformanceCorpus(freeze([workflow("scene-place"), workflow("asset-import")]));
    assert.equal(result.complete, true);
    assert.equal(result.gapCount, 0);
    assert.deepEqual(result.workflows.map(item => item.workflowId), ["asset-import", "scene-place"]);
});

test("candidate rejects omitted, duplicated, or unsupported dimensions", () => {
    const good = workflow("asset-import");
    assert.throws(() => compileAccessibilityConformanceCorpus(freeze([freeze({ ...good, cases: freeze(good.cases.slice(1)) })])),
        /frozen dense array|every dimension/u);
    const duplicated = freeze(good.cases.map((item, rank) => rank === 1 ? freeze({ ...item, dimension: "keyboard-focus" as const }) : item));
    assert.throws(() => compileAccessibilityConformanceCorpus(freeze([freeze({ ...good, cases: duplicated })])), /duplicated/u);
});

test("candidate requires evidence and honest non-applicability or blocker explanations", () => {
    const good = workflow("asset-import"), noEvidence = freeze(good.cases.map((item, rank) => rank === 0
        ? freeze({ ...item, evidenceIds: freeze([]) }) : item));
    assert.throws(() => compileAccessibilityConformanceCorpus(freeze([freeze({ ...good, cases: noEvidence })])), /require exact evidence/u);
    const unjustified = freeze(good.cases.map((item, rank) => rank === 0
        ? freeze({ ...item, status: "not-applicable" as const, evidenceIds: freeze([]), explanation: null }) : item));
    assert.throws(() => compileAccessibilityConformanceCorpus(freeze([freeze({ ...good, cases: unjustified })])), /require an explanation/u);
});

test("candidate rejects accessors without invoking them and retains no mutable input", () => {
    let invoked = false;
    const hostile = Object.freeze(Object.defineProperty({ workflowId: "asset-import", name: "Asset import" }, "cases",
        { enumerable: true, get: () => { invoked = true; return []; } })) as unknown as AccessibilityWorkflowEvidence;
    assert.throws(() => compileAccessibilityConformanceCorpus(freeze([hostile])), /accessors/u);
    assert.equal(invoked, false);
    const source = workflow("asset-import"), result = compileAccessibilityConformanceCorpus(freeze([source]));
    assert.notEqual(result.workflows, source.cases);
});

test("candidate rejects shape smuggling and non-canonical evidence references", () => {
    const good = workflow("asset-import");
    assert.throws(() => compileAccessibilityConformanceCorpus(freeze([freeze({ ...good, hiddenAuthority: true })])), /shape/u);
    const traversing = freeze(good.cases.map((item, rank) => rank === 0
        ? freeze({ ...item, evidenceIds: freeze(["tests/../invented-pass.json"]) }) : item));
    assert.throws(() => compileAccessibilityConformanceCorpus(freeze([freeze({ ...good, cases: traversing })])), /evidence ID/u);
});
