import assert from "node:assert/strict";
import test from "node:test";
import { compileWorkbenchProblems,
copyWorkbenchProblemSummary, destroyWorkbenchProblems, readWorkbenchProblems, replaceWorkbenchProblems } from "../src/app/workbench-problems.ts";
const warning = Object.freeze({ code: "AXP-WORLD-001", severity: "warning" as const, domain: "world" as const,
    message: "Reference is unresolved", help: "Choose a replacement asset.", objectId: "entity.1", property: "prefab.asset",
    focusActionId: "workspace.world" });
const error = Object.freeze({ code: "AXP-ASSET-002", severity: "error" as const, domain: "assets" as const,
    message: "Asset is missing", help: "Import the referenced asset.", fixActionId: "workspace.assets" });
test("AX-APP-276/265/267 own, summarize and window stable Problems", () => {
    const source = Object.freeze([warning, error]), owner = compileWorkbenchProblems(source);
    assert.deepEqual(copyWorkbenchProblemSummary(owner), { total: 2, error: 1, warning: 1, info: 0 });
    assert.deepEqual(readWorkbenchProblems(owner, "world").records.map(record => record.code), ["AXP-WORLD-001"]);
    assert.notEqual(readWorkbenchProblems(owner).records, source);
});
test("AX-APP-278 replacement is candidate-first and atomic", () => {
    const owner = compileWorkbenchProblems(Object.freeze([warning]));
    assert.throws(() => replaceWorkbenchProblems(owner, Object.freeze([warning, warning])), RangeError);
    assert.equal(owner.count, 1);
    replaceWorkbenchProblems(owner, Object.freeze([error]));
    assert.equal(owner.count, 1);
    assert.equal(readWorkbenchProblems(owner).records[0]!.code, "AXP-ASSET-002");
});
test("AX-APP-280 closes idempotently", () => {
    const owner = compileWorkbenchProblems(Object.freeze([]));
    destroyWorkbenchProblems(owner);
    destroyWorkbenchProblems(owner);
    assert.equal(owner.closed, true);
    assert.throws(() => readWorkbenchProblems(owner), TypeError);
});
