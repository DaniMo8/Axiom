import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile), runner = fileURLToPath(new URL("../tools/run-capability-candidate-gates.mjs",
import.meta.url)), verifier = fileURLToPath(new URL("../tools/verify-capability-candidate-gates.mjs", import.meta.url));
async function fixture() {
    const root = await mkdtemp(join(tmpdir(),
    "axiom-candidate-gates-")), requestId = "AX-REQ-20260824-GATES", candidate = join(root, "experiments", "candidates", requestId);
    await mkdir(join(candidate, "candidate", "src", "assets"), { recursive: true });
    await mkdir(join(candidate, "candidate", "tests"), { recursive: true });
    await mkdir(join(candidate, "evidence"), { recursive: true });
    await mkdir(join(root, "Documentation"), { recursive: true });
    await writeFile(join(root, "package-lock.json"), "{}\n");
    await writeFile(join(root, "Documentation", "INTERNAL_FUNCTION_CONTRACTS.md"), "# Internal contracts\n");
    await writeFile(join(candidate, "candidate.json"), `${JSON.stringify({ format: "AXCAPCAND1", requestId }, null, 2)}\n`);
    await writeFile(join(candidate, "candidate", "src", "assets", "runtime.ts"), "/** AX-TST-003 */\nexport function candidateValue() { return 7; }\n");
    const isolatedTest = ["import test from 'node:test';", "import assert from 'node:assert/strict';",
        "import { candidateValue } from '../src/assets/runtime.ts';", "test('isolated candidate bytes', () => {",
        "  assert.equal(candidateValue(), 7);", "});", ""].join("\n");
    await writeFile(join(candidate, "candidate", "tests", "isolated.test.mjs"), isolatedTest);
    await writeFile(join(candidate, "candidate", "manifest.json"), "{}\n");
    await writeFile(join(candidate, "publication-input.json"), `${JSON.stringify({ format: "AXCAPPUBINPUT1",
        runtime: { source: "candidate/src/assets/runtime.ts", target: "src/assets/runtime.ts" },
        test: { source: "candidate/tests/isolated.test.mjs", target: "tests/isolated.test.mjs" },
        manifest: { source: "candidate/manifest.json", target: "validated/test/capability.json" } }, null, 2)}\n`);
    await writeFile(join(candidate, "publication.json"), `${JSON.stringify({ format: "AXCAPPUB1", requestId,
        contractId: "AX-TST-003", exportName: "candidateValue", files: [{ kind: "runtime", source: "candidate/src/assets/runtime.ts" },
            { kind: "test", source: "candidate/tests/isolated.test.mjs" }, { kind: "manifest", source: "candidate/manifest.json" }] }, null, 2)}\n`);
    const gates = ["governance", "contract", "failureRollback", "determinism", "playIsolation", "standalone", "compatibility",
        "securityLicense"].map(gate => ({ gate, runner: "candidate-test", args: ["candidate/tests/isolated.test.mjs"],
        rationale: `${gate} is exercised against the isolated candidate bytes in this governed test.` }));
    gates.push({ gate: "productionLayout", runner: "production-layout", args: [],
        rationale: "Candidate runtime and tests execute after relocation to their declared production targets." });
    await writeFile(join(candidate, "evidence", "gate-plan.json"), `${JSON.stringify({ format: "AXCAPCANDGATEPLAN1", requestId,
        contractId: "AX-TST-003", gates }, null, 2)}\n`);
    return { root, requestId, candidate };
}
test("candidate gate runner executes isolated candidate tests and verifier detects stale output", async () => {
    const value = await fixture();
    try {
        await execute(process.execPath, [runner, value.requestId, value.root], { timeout: 120000 });
        const verified = JSON.parse((await execute(process.execPath, [verifier, value.requestId, value.root])).stdout);
        assert.equal(verified.gateCount, 9);
        assert.equal(verified.contractId, "AX-TST-003");
        await writeFile(join(value.candidate, "evidence", "gates", "contract.stdout.txt"), "tampered\n");
        await assert.rejects(execute(process.execPath, [verifier, value.requestId, value.root]), /output is stale/u);
    }
    finally {
        await rm(value.root, { recursive: true, force: true });
    }
});
test("production-layout gate rejects experiment-relative publication targets", async () => {
    const value = await fixture();
    try {
        const inputPath = join(value.candidate, "publication-input.json"), input = JSON.parse(await readFile(inputPath, "utf8"));
        input.test.target = "candidate/isolated.test.mjs";
        await writeFile(inputPath, `${JSON.stringify(input, null, 2)}\n`);
        await assert.rejects(execute(process
            .execPath, [runner, value.requestId, value.root], { timeout: 120000 }), /production-layout targets are not allowlisted/u);
    }
    finally {
        await rm(value.root, { recursive: true, force: true });
    }
});
test("production-layout gate rejects deep exports and undocumented private helpers", async () => {
    for (const [source, message] of [["/** AX-TST-003 */\nexport function candidateValue() { return 7; }\n"
                + "export function deepTestHelper() {}\n", /exported function surface is invalid/u],
        ["/** AX-TST-003 */\nexport function candidateValue() { return helper(); }\nfunction helper() { return 7; }\n",
            /private helper helper is undocumented/u]]) {
        const value = await fixture();
        try {
            await writeFile(join(value.candidate, "candidate", "src", "assets", "runtime.ts"), source);
            await assert.rejects(execute(process.execPath, [runner, value.requestId, value.root], { timeout: 120000 }), message);
        }
        finally {
            await rm(value.root, { recursive: true, force: true });
        }
    }
});
