import assert from "node:assert/strict";
import test from "node:test";
import { compileNarrativeDetails, evaluateNarrativeChoice, projectNarrativeTechTree } from "../src/gameplay/narrative-detail-authority.ts";
test("AX-NAR-004/005 compile localized choices and project a stable technology layout", () => {
    const first = "1".repeat(32), second = "2".repeat(32), records = compileNarrativeDetails(Object.freeze([
        Object.freeze({ nodeId: first, localizationKey: "dialogue.intro", choiceConditions: Object.freeze([Object.freeze({
                    kind: "data" as const, key: "quest.started", operator: "eq" as const, value: true
                })]), techX: 0, techY: 0,
            prerequisiteIds: Object.freeze([]) }), Object.freeze({ nodeId: second, localizationKey: null, choiceConditions: Object.freeze([]),
            techX: 120, techY: 40, prerequisiteIds: Object.freeze([first]) })
    ]), Object.freeze([first, second]));
    assert.equal(records[0]!.localizationKey, "dialogue.intro");
    const layout = projectNarrativeTechTree(records);
    assert.equal(layout[0]!.x, 120);
    assert.deepEqual(layout[0]!.prerequisiteIds, [first]);
    assert.equal(evaluateNarrativeChoice(records[0]!, Object.freeze({ "quest.started": true }), new Set(), new Set()).available, true);
});
test("AX-NAR-004 rejects dangling or forward technology prerequisites", () => {
    const first = "1".repeat(32), second = "2".repeat(32);
    assert.throws(() => compileNarrativeDetails(Object.freeze([Object.freeze({ nodeId: first, localizationKey: null,
            choiceConditions: Object.freeze([]), techX: 0, techY: 0, prerequisiteIds: Object.freeze([second]) }), Object.freeze({ nodeId: second,
            localizationKey: null, choiceConditions:
            Object.freeze([]), techX: 0, techY: 0, prerequisiteIds: Object.freeze([]) })]), Object.freeze([first, second])), /prerequisites/u);
});
