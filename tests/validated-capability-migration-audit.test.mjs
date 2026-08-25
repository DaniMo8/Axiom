import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
const execute = promisify(execFile), root = resolve(import.meta.dirname, "..");
test("capability migration audit distinguishes discovery from independent approval", async () => {
    await execute(process.execPath, ["tools/audit-validated-capability-migration.mjs"], { cwd: root });
    const audit = JSON.parse(await readFile(resolve(root, "Documentation", "VALIDATED_CAPABILITY_MIGRATION_AUDIT.json"), "utf8"));
    assert.equal(audit.format, "AXCAPMIGAUDIT2");
    assert.equal(audit.capabilityCount, audit.records.length);
    assert.equal(audit.explicitCount, audit.publishedCount);
    assert.equal(audit.publishedCount, audit.publishedV2Count + audit.grandfatheredV1Count);
    assert.ok(audit.discoveryCandidateCount >= audit.publishedCount);
    assert.equal("readyCount" in audit, false);
    for (const record of audit.records) {
        assert.equal("readyForExplicitMigration" in record, false);
        assert.ok(["needs-test-or-specification", "discovered", "contract-reviewed", "gate-verified",
            "independently-approved", "published", "published-v1-grandfathered"].includes(record.migration.stage));
        if (record.migration.stage === "discovered")
            assert.equal(record.classification, "legacy-inferred");
        if (record.migration.stage.startsWith("published"))
            assert.equal(record.classification, "explicit");
    }
});
