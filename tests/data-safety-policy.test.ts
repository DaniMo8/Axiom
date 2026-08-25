import assert from "node:assert/strict";
import test from "node:test";
import { auditDataSafetyValue, compileDataSafetyPolicy, destroyDataSafetyPolicy, projectDataSafetyExport } from "../src/game-data/data-safety-policy.ts";
const definition = (privacy: "public" | "secret", mode: "include" | "redact") => Object.freeze({ id: "profile.name", schemaId: "profile.schema",
    privacy, export: mode, maximumSerializedBytes: 1024, maximumNodes: 32, maximumStringCodeUnits: 128,
    maximumArrayLength: 8, maximumRecordKeys: 8, maximumResidentBytes: 4096 });
test("AX-DSF-001–005 audit budgets and enforce export privacy", () => {
    const publicPolicy = compileDataSafetyPolicy(Object.freeze([definition("public", "include")]));
    const value = Object.freeze({ name: "Axiom" });
    assert.equal(auditDataSafetyValue(publicPolicy, "profile.name", value).valid, true);
    assert.deepEqual(projectDataSafetyExport(publicPolicy, "profile.name", value).value, value);
    destroyDataSafetyPolicy(publicPolicy);
    const secret = compileDataSafetyPolicy(Object.freeze([definition("secret", "redact")]));
    assert.equal(projectDataSafetyExport(secret, "profile.name", value).value, "[REDACTED]");
    destroyDataSafetyPolicy(secret);
});
test("data safety audits reject hostile and over-budget graphs", () => {
    const policy = compileDataSafetyPolicy(Object.freeze([definition("public", "include")]));
    const cyclic: {
        self?: unknown;
    } = {};
    cyclic.self = cyclic;
    const audit = auditDataSafetyValue(policy, "profile.name", cyclic);
    assert.equal(audit.valid, false);
    assert.ok(audit.diagnostics.includes("cycle detected"));
    assert.throws(() => compileDataSafetyPolicy(Object.freeze([definition("secret", "include")])));
});
