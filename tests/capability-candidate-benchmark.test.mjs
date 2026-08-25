import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile), runner = fileURLToPath(new URL("../tools/run-capability-candidate-benchmark.mjs", import.meta.url));
test("candidate benchmark runner measures exact isolated baseline and result evidence", async () => {
    const root = await mkdtemp(join(tmpdir(),
    "axiom-candidate-benchmark-")), requestId = "AX-REQ-20260824-BENCH", candidate = join(root, "experiments", "candidates", requestId);
    try {
        await mkdir(join(candidate, "candidate"), { recursive: true });
        await mkdir(join(candidate, "evidence"), { recursive: true });
        await writeFile(join(candidate, "publication.json"), `${JSON.stringify({ requestId, contractId: "AX-TST-004" })}\n`);
        await writeFile(join(candidate, "candidate", "latency.benchmark.mjs"), "console.log(JSON.stringify({ baselineValue: 100, resultValue: 103 }));\n");
        await writeFile(join(candidate, "evidence", "benchmark-plan.json"), `${JSON.stringify({ format: "AXCAPBENCHPLAN1",
            requestId, contractId: "AX-TST-004", runner: "candidate-benchmark", script: "candidate/latency.benchmark.mjs",
            metric: "latency", unit: "us", direction: "lower-is-better", warmupCount: 10, sampleCount: 30,
            tolerancePercent: 5 }, null, 2)}\n`);
        const result = JSON.parse((await execute(process.execPath,
        [runner, requestId, root])).stdout), receipt = JSON.parse(await readFile(join(candidate, "evidence", "benchmark-receipt.json"), "utf8"));
        assert.equal(result.decision.status, "passed");
        assert.equal(receipt.decision.regressionPercent, 3);
        assert.equal(receipt.metric.sampleCount, 30);
        assert.equal(receipt.execution.environment.direction, "lower-is-better");
        assert.equal(JSON.parse(await readFile(join(candidate, "evidence", "benchmark-baseline.json"), "utf8")).value, 100);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
