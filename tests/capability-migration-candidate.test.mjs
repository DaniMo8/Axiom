import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
const execute = promisify(execFile), root = resolve(import.meta.dirname, "..");
test("migration candidate freezes facts and leaves reviewer judgments undecided", async () => {
    await execute(process.execPath, ["tools/audit-validated-capability-migration.mjs"], { cwd: root });
    await execute(process.execPath, ["tools/prepare-capability-migration-candidate.mjs", "AX-AST-136", "AX-AST-135"], { cwd: root });
    const packet = JSON.parse(await readFile(resolve(root, "Documentation", "CapabilityMigrationCandidates", "AX-AST-135_AX-AST-136.json"), "utf8"));
    assert.equal(packet.format, "AXCAPMIGCAND1");
    assert.deepEqual(packet.batch.contractIds, ["AX-AST-135", "AX-AST-136"]);
    assert.equal(packet.batch.source, "src/assets/asset-package-rights-evidence.ts");
    assert.ok(packet.artifacts.some(value => value.kind === "implementation"));
    assert.ok(packet.artifacts.some(value => value.path === "tests/asset-package-rights-evidence.test.ts"));
    for (const capability of packet.capabilities) {
        assert.equal(capability.review.workflow, null);
        assert.equal(capability.review.signature, null);
        assert.equal(capability.review.applicableGates, null);
    }
});
test("migration candidate rejects cross-module and already-published batches", async () => {
    await assert.rejects(execute(process.execPath, ["tools/prepare-capability-migration-candidate.mjs", "AX-AST-135", "AX-AST-134"], { cwd: root }));
    await assert.rejects(execute(process.execPath, ["tools/prepare-capability-migration-candidate.mjs", "AX-SEL-001"], { cwd: root }));
});
