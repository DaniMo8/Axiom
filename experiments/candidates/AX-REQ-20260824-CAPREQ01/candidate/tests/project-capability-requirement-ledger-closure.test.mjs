import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("candidate runtime has no production, editor, candidate, dynamic import, eval, or replay closure", async () => {
    const source = await readFile(new URL("../src/project/project-capability-requirement-ledger.ts", import.meta.url), "utf8");
    assert.doesNotMatch(source, /from\s+["'](?:\.\.\/)*src\//u);
    assert.doesNotMatch(source, /import\s*\(|\beval\s*\(|new\s+Function|\.execute\s*\(/u);
    assert.doesNotMatch(source, /document\.|window\.|FileSystem|experiments\/candidates/u);
});
