import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { projectCapabilityRequestCreatorState, type CapabilityRequestState } from "../src/app/capability-requests-ui.ts";
test("AX-APP-472 maps internal progress to honest creator language", () => {
    assert.equal(projectCapabilityRequestCreatorState("requested"), "Requested");
    assert.equal(projectCapabilityRequestCreatorState("experimental"), "Being prepared");
    assert.equal(projectCapabilityRequestCreatorState("approved"), "Engine update ready");
    assert.equal(projectCapabilityRequestCreatorState("adopted"), "Available");
    assert.equal(projectCapabilityRequestCreatorState("rejected"), "Could not be added");
    assert.throws(() => projectCapabilityRequestCreatorState("unknown" as CapabilityRequestState), /invalid/);
});
test("AX-APP-473–476 and AX-APP-510–514 mount governed Requests, session, dialogs, status, and receipts", async () => {
    const html = await readFile("index.html", "utf8");
    const main = await readFile("src/app/main.ts", "utf8");
    const source = await readFile("src/app/capability-requests-ui.ts", "utf8");
    assert.match(html, /id="capability-requests"/u);
    assert.match(html, /id="capability-requests-list" role="list" aria-live="polite"/u);
    assert.match(html, /id="capability-requests-session" role="status"/u);
    assert.match(main, /initializeCapabilityRequestsUi\(document\)/u);
    assert.match(main, /__axiom\/capabilities\/requests/u);
    assert.match(main, /replaceCapabilityRequestsUi/u);
    assert.match(main, /renderCapabilityEvidenceComparison/u);
    assert.match(main, /setCapabilityRequestsUiPublisher/u);
    assert.match(main, /destroyCapabilityRequestsUi\(capabilityRequestsUi\)/u);
    for (const phrase of ["Current fallback", "Open affected item", "Copy ID", "Compare evidence", "Approve", "Reject",
        "Adopt into this game", "Retry original action", "Technical details", "Tests:", "Benchmark:", "Risk"])
        assert.match(source, new RegExp(phrase, "u"));
    assert.match(source, /record\.permissions\.approve/u);
    assert.match(source, /record\.permissions\.adopt/u);
    assert.match(source, /Publish engine update/u);
    assert.match(source, /Recover publication/u);
    assert.match(main, /Outcome unknown — checking operation status/u);
    assert.match(source, /Evidence comparison/u);
    assert.match(source, /artifact changes/u);
    assert.match(source, /aria-disabled/u);
    assert.match(source, /Canonical receipt/u);
    assert.match(source, /local-development assurance/u);
});
