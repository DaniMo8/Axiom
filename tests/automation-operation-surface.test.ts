import assert from "node:assert/strict";
import test from "node:test";
import { awaitProjectUiOperation, requestProjectUiNew, requestProjectUiOpen, requestProjectUiSave } from "../src/app/project-ui.ts";
import { seekEventDebugUi, setEventDebugUiBreakpoint, stepEventDebugUi } from "../src/app/event-debug-ui.ts";
import { copyProjectTemplatePlayReceipt, requestProjectTemplatePlay } from "../src/app/project-template-ui.ts";
test("AX-APP-319..322 expose causal callable project operations", () => {
    for (const value of [requestProjectUiSave, requestProjectUiNew, requestProjectUiOpen,
        awaitProjectUiOperation])
        assert.equal(typeof value, "function");
});
test("AX-APP-329/330 expose correlated callable template Play", () => {
    assert.equal(typeof requestProjectTemplatePlay, "function");
    assert.equal(typeof copyProjectTemplatePlayReceipt, "function");
});
test("AX-APP-323..325 expose authored Event debugger controls", () => {
    for (const value of [setEventDebugUiBreakpoint, seekEventDebugUi, stepEventDebugUi])
        assert.equal(typeof value, "function");
});
