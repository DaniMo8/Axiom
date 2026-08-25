import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inspectSourceStyle } from "../tools/source-style.mjs";
test("TOOL-STYLE-001 deterministically reports every governed style class", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-style-"));
    try {
        for (const directory of ["src", "tools", "tests", "experiments"])
            await mkdir(join(root, directory));
        await writeFile(join(root, "src", "clean.ts"), "export const clean = 1;\n");
        await writeFile(join(root, "tools", "bad.mjs"), `\tconst long = "${"x".repeat(170)}"; \nnoFinal`);
        const first = await inspectSourceStyle(root), second = await inspectSourceStyle(root);
        assert.deepEqual(first, second);
        assert.equal(first.fileCount, 2);
        assert.equal(first.violationCount, 4);
        assert.deepEqual(first.violations.map(value => value.rule), ["max-line-length", "trailing-whitespace", "tab-indentation", "final-newline"]);
        assert.ok(Object.isFrozen(first));
        assert.ok(Object.isFrozen(first.violations));
        assert.ok(first.violations.every(Object.isFrozen));
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
test("TOOL-STYLE-001 accepts only exact justified long-line exemptions", async () => {
    const root = await mkdtemp(join(tmpdir(), "axiom-style-"));
    try {
        for (const directory of ["src", "tools", "tests", "experiments"])
            await mkdir(join(root, directory));
        await writeFile(join(root, "src", "long.ts"), `${"x".repeat(161)}\n`);
        const report = await inspectSourceStyle(root, ["src/long.ts:1:embedded generated reference data"]);
        assert.equal(report.violationCount, 0);
        await assert.rejects(() => inspectSourceStyle(root, ["src/long.ts:1:short"]), /invalid/);
        await assert.rejects(() => inspectSourceStyle(root, ["src/long.ts:2:not actually a long source line"]), /does not target/);
        await assert.rejects(() => inspectSourceStyle(root, ["../escape.ts:1:outside workspace is forbidden"]), /outside/);
    }
    finally {
        await rm(root, { recursive: true, force: true });
    }
});
