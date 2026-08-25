import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { verifyGovernance } from "../tools/verify-governance.mjs";
async function fixture() {
    const root = await mkdtemp(join(tmpdir(), "axiom-governance-"));
    for (const directory of ["Documentation", "Research", "src/app", "tools", "tests", "experiments"])
        await mkdir(join(root, directory), { recursive: true });
    await writeFile(join(root, "Documentation", "APPROVED_FUNCTIONS.md"), "# Registry\nRegistry version: 1.0.0\n| AX-TST-001 | `foo` | APPROVED | fixture |\n");
    await writeFile(join(root, "Documentation", "INTERNAL_FUNCTION_CONTRACTS.md"), "# Internal contracts\n");
    await writeFile(join(root, "source-style-exemptions.json"), "[]\n");
    await writeFile(join(root, "production-modules.json"), JSON.stringify({ registry_version:
    "1.0.0", entry: "src/app/main.ts", modules: ["src/app/main.ts", "src/foo.ts"], tested_foundations_not_in_production: [], tooling_modules: [] }));
    await writeFile(join(root, "src", "foo.ts"), "/** AX-TST-001 */\nexport function foo(){return 1;}\n");
    await writeFile(join(root, "src", "app", "main.ts"), "import {foo} from '../foo.ts';\nvoid foo();\n");
    return root;
}
test("TOOL-GOV-001 accepts a complete syntax-aware fixture and freezes its report", async () => {
    const root = await fixture();
    try {
        const report = await verifyGovernance(root);
        assert.equal(report.governedExportCount, 1);
        assert.equal(report.productionModuleCount, 2);
        assert.ok(Object.isFrozen(report));
        assert.ok(Object.isFrozen(report.diagnostics));
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-GOV-001 rejects manifest overlap and an unannotated export", async () => {
    const root = await fixture();
    try {
        const manifest = { registry_version: "1.0.0", entry:
        "src/app/main.ts", modules: ["src/app/main.ts", "src/foo.ts"], tested_foundations_not_in_production: ["src/foo.ts"], tooling_modules: [] };
        await writeFile(join(root, "production-modules.json"), JSON.stringify(manifest));
        await writeFile(join(root, "src", "foo.ts"), "export function foo(){return 1;}\n");
        await assert.rejects(() => verifyGovernance(root), /no AX contract annotation|both production and foundation/u);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
