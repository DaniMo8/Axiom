import assert from "node:assert/strict";
import test from "node:test";
import { compileWorkbenchActionCatalog, invokeWorkbenchActionCatalog, queryWorkbenchActionCatalog } from "../src/app/workbench-action-catalog.ts";
const action = Object.freeze({ id: "project.save", label: "Save Project", category: "Project",
    keywords: Object.freeze(["write", "export"]), help: "Validate and save the current project.",
    shortcut: "Ctrl+S", run: () => undefined });
test("AX-APP-274 owns bounded action metadata", () => {
    const source = Object.freeze([action]);
    const catalogue = compileWorkbenchActionCatalog(source);
    assert.notEqual(catalogue, source);
    assert.notEqual(catalogue[0]!.keywords, action.keywords);
    assert.ok(Object.isFrozen(catalogue[0]!.keywords));
    assert.throws(() => compileWorkbenchActionCatalog(Object.freeze([action, action])), RangeError);
});
test("AX-APP-275 searches stable contextual metadata with every token", () => {
    const catalogue = compileWorkbenchActionCatalog(Object.freeze([action, Object.freeze({
            id: "workspace.world", label: "Open World", category: "Workspace",
            keywords: Object.freeze(["scene"]), help: "Open terrain and scene authoring.", run: () => undefined,
        })]));
    assert.deepEqual(queryWorkbenchActionCatalog(catalogue, "project ctrl+s").map(value => value.id), ["project.save"]);
    assert.deepEqual(queryWorkbenchActionCatalog(catalogue, "terrain authoring").map(value => value.id), ["workspace.world"]);
    assert.deepEqual(queryWorkbenchActionCatalog(catalogue, ""), []);
    assert.throws(() => queryWorkbenchActionCatalog(catalogue, "save", 0), RangeError);
});
test("AX-APP-391 invokes one exact command and returns a frozen receipt", async () => {
    let runs = 0;
    const catalogue = compileWorkbenchActionCatalog(Object.freeze([Object.freeze({ ...action,
            run: () => { runs += 1; } })]));
    const receipt = await invokeWorkbenchActionCatalog(catalogue, "project.save");
    assert.deepEqual(receipt, { id: "project.save", label: "Save Project", category: "Project" });
    assert.equal(Object.isFrozen(receipt), true);
    assert.equal(runs, 1);
    await assert.rejects(invokeWorkbenchActionCatalog(catalogue, "project.open"), /unavailable/u);
    assert.equal(runs, 1);
});
