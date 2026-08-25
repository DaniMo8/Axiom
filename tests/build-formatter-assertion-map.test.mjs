import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const templatePath = "Documentation/CapabilityEvidenceRecovery/2026-08-24-formatter-assertion-template.json";
const mapPath = "Documentation/CapabilityEvidenceRecovery/2026-08-24-formatter-assertions.json";

test("formatter assertion template and generated map preserve bounded gate authority", async () => {
    const templateBytes = await readFile(templatePath);
    const template = JSON.parse(templateBytes);
    assert.deepEqual(templateBytes, Buffer.from(`${JSON.stringify(template, null, 2)}\n`));

    const map = JSON.parse(await readFile(mapPath, "utf8"));
    assert.equal(map.status, "review-pending");
    assert.equal(map.review, null);
    assert.deepEqual(map.globalAssertions, []);
    assert.deepEqual(map.gateDimensions.securityLicense.license.applicableContractIds,
        ["AX-AST-135", "AX-AST-136"]);
    for (const capability of map.capabilities) {
        for (const assertion of capability.assertions) {
            assert.equal(new Set(assertion.gates).size, assertion.gates.length);
            assert.equal(assertion.gates.includes("compatibility"), false);
        }
    }
    for (const assertion of map.moduleAssertions)
        assert.deepEqual([...assertion.gates].sort(), ["compatibility", "playIsolation"]);
    const world = map.capabilities.find(capability => capability.contractId === "AX-WLD-068");
    const undo = world.assertions.find(assertion => assertion.testName === "fake atomic undo and redo preserve durable intent shape");
    assert.deepEqual(undo.gates, ["contract", "determinism", "failureRollback"]);
});
