import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("programmer review covers all demos, World and Asset edits, and honest evidence limits", async () => {
    const report = JSON.parse(await readFile("Documentation/archive/historical/DEMO_PROGRAMMER_USABILITY_REVIEW_2026-08-14.json", "utf8")) as {
        complete: boolean;
        sequence: readonly string[];
        results: readonly Readonly<Record<string, string>>[];
        actionableFeedback: readonly {
            priority: string;
            affectedTemplates: readonly string[];
        }[];
        hardwareEvidence: string;
        interactiveBrowserEvidence: string;
    };
    assert.equal(report.complete, true);
    assert.deepEqual(report.sequence, ["template.acceptance-fps", "template.acceptance-rts",
        "template.acceptance-rpg", "template.acceptance-bowling", "template.acceptance-fps"]);
    assert.equal(report.results.length, 5);
    assert.ok(report.results.every(result => result["worldAssetAuthoring"] === "pass-public-surface"));
    assert.ok(report.actionableFeedback.every(issue => issue.priority === "P2"
        && issue.affectedTemplates.length === 4));
    assert.match(report.hardwareEvidence, /no new physical hardware claim/u);
    assert.match(report.interactiveBrowserEvidence, /not-rerun/u);
});
