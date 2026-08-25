import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
test("demo rebuild execution plan is bounded, strict and stale-owner sensitive", async () => {
    const plan = JSON.parse(await readFile("Documentation/DEMO_REBUILD_EXECUTION_PLAN.json", "utf8")) as {
        sequence: readonly string[];
        steps: readonly {
            id: string;
            requiresReceipt: boolean;
            publicApi: readonly string[];
        }[];
        prohibitedEvidence: readonly string[];
        completeWhen: string;
    };
    assert.deepEqual(plan.sequence, ["template.acceptance-fps", "template.acceptance-rts",
        "template.acceptance-rpg", "template.acceptance-bowling", "template.acceptance-fps"]);
    assert.deepEqual(plan.steps.map(step => step.id), ["discover", "create", "edit", "save-open", "play", "debug-stop", "diagnose", "safe-profile"]);
    assert.ok(plan.steps.every(step => step.requiresReceipt));
    assert.ok(plan.steps.every(step => step.publicApi.length > 0));
    const edit = plan.steps.find(step => step.id === "edit")!;
    assert.ok(edit.publicApi.includes("requestViewportTransformCommit"));
    assert.ok(edit.publicApi.includes("copyAssetLibrarySelectionDetails"));
    assert.ok(edit.publicApi.includes("applyAssetLibraryBulkOperation"));
    assert.ok(edit.publicApi.includes("copyAssetLibrarySourceControl"));
    assert.ok(plan.prohibitedEvidence.includes("DOM scraping"));
    assert.match(plan.completeWhen, /no stale capability/u);
});
