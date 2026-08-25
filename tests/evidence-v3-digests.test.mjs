import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
    createFormatterEquivalenceReceipt,
    createOwnerSemanticRecoveryAssertion,
    createSourceEvidenceV3
} from "../tools/evidence-v3-digests.mjs";

const sha = value => createHash("sha256").update(value).digest("hex");
const options = Object.freeze({ compilerConfigSha256: sha("config"), typescriptPackageSha256: sha("typescript"),
    typescriptVersion: "5.9.2", focusedTests: Object.freeze([Object.freeze({ path: "tests/a.test.ts", sha256: sha("test"),
        assertions: Object.freeze(["AX-TEST-1"]) })]), git: null });

test("AX-TOOL-CAP-033 ignores formatting but binds behavior, directives, API, dependencies and tests", () => {
    const a = createSourceEvidenceV3("a.ts", Buffer.from("// @ts-check\nexport const value=1;\n"), options);
    const b = createSourceEvidenceV3("a.ts", Buffer.from("// @ts-check\r\nexport const value = 1;\r\n"), options);
    assert.equal(a.structuralSha256, b.structuralSha256);
    assert.equal(a.directiveSha256, b.directiveSha256);
    assert.notEqual(a.rawSha256, b.rawSha256);
    const changed = createSourceEvidenceV3("a.ts", Buffer.from("// @ts-check\nexport const value=2;\n"), options);
    assert.notEqual(a.structuralSha256, changed.structuralSha256);
    assert.throws(() => createSourceEvidenceV3("a.ts", Buffer.from("// @unknown-tool\nexport const value=1;"), options), /unknown/u);
});

test("AX-TOOL-CAP-034 records owner recovery without claiming history or independent review", () => {
    const receipt = createOwnerSemanticRecoveryAssertion("project-owner", "Revalidate current working semantics after lost formatter bytes.",
        Object.freeze(["AX-AST-135", "AX-AST-136"]), sha("evidence"));
    assert.equal(receipt.historicalSemanticEquality, "not-established");
    assert.equal(receipt.independentReview, false);
});

test("AX-TOOL-CAP-035 appends formatter receipts only for complete semantic equality", () => {
    const a = createSourceEvidenceV3("a.ts", Buffer.from("export const value=1;\n"), options);
    const b = createSourceEvidenceV3("a.ts", Buffer.from("export const value = 1;\r\n"), options);
    const receipt = createFormatterEquivalenceReceipt(a, b);
    assert.equal(receipt.format, "AXCAPFORMATREFRESH1");
    assert.throws(() => createFormatterEquivalenceReceipt(a,
        createSourceEvidenceV3("a.ts", Buffer.from("export const value=2;\n"), options)), /not formatter-equivalent/u);
});
