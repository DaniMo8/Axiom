import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
test("all experiment evidence has a governed machine-readable classification", () => {
    const output = execFileSync(process.execPath, ["tools/verify-experiments.mjs"], {
        cwd: root,
        encoding: "utf8"
    });
    assert.match(output, /Experiment evidence verified:/);
    for (const category of ["active-benchmark", "test-oracle", "browser-fixture", "rejected-candidate", "retired-evidence"]) {
        assert.match(output, new RegExp(`"${category}":\\d+`));
    }
});
