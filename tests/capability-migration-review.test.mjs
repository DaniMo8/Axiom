import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
const execute = promisify(execFile), root = resolve(import.meta.dirname, "..");
test("AX-AST-135/136 migration review binds independent authorization and nine gates", async () => {
    const result = await execute(process.execPath, ["tools/verify-capability-migration-review.mjs",
        "Documentation/CapabilityMigrationReviews/AX-AST-135_AX-AST-136/review.json"], { cwd: root });
    const receipt = JSON.parse(result.stdout);
    assert.equal(receipt.format, "AXCAPMIGREVIEWVERIFY1");
    assert.equal(receipt.decision, "approved");
    assert.equal(receipt.manifestCount, 2);
    assert.equal(receipt.gateCount, 9);
});
test("AX-AST-119–126 published migration retains eight immutable manifests and current shared routes", async () => {
    const result = await execute(process.execPath, ["tools/verify-capability-migration-review.mjs",
        "Documentation/CapabilityMigrationReviews/AX-AST-119_AX-AST-120_AX-AST-121_AX-AST-122_AX-AST-123_AX-AST-124_AX-AST-125_AX-AST-126/review.json"], { cwd: root });
    const receipt = JSON.parse(result.stdout);
    assert.equal(receipt.format, "AXCAPMIGREVIEWVERIFY1");
    assert.equal(receipt.decision, "approved");
    assert.equal(receipt.manifestCount, 8);
    assert.equal(receipt.gateCount, 9);
});
test("AX-ADB-068/069 Rig Validation migration retains reviewed linear and standalone evidence", async () => {
    const result = await execute(process.execPath, ["tools/verify-capability-migration-review.mjs",
        "Documentation/CapabilityMigrationReviews/AX-ADB-068_AX-ADB-069/review.json"], { cwd: root });
    const receipt = JSON.parse(result.stdout);
    assert.equal(receipt.format, "AXCAPMIGREVIEWVERIFY1");
    assert.equal(receipt.decision, "approved");
    assert.equal(receipt.manifestCount, 2);
    assert.equal(receipt.gateCount, 9);
});
