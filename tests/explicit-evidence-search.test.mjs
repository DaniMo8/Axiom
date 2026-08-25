import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
const execute = promisify(execFile),
        tool = join(import.meta.dirname,
        "..",
        "tools",
        "search-explicit-capability-evidence.mjs"),
        sha = b => createHash("sha256").update(b).digest("hex");
async function fixture(prefix) { const root = await mkdtemp(join(tmpdir(),
        prefix)); await mkdir(join(root,
        "workspace",
        "node_modules"),
        { recursive: true }); await mkdir(join(root,
        "workspace",
        "failed"),
        { recursive: true }); await writeFile(join(root,
        "workspace",
        "keep.txt"),
        "keep"); await writeFile(join(root,
        "workspace",
        "node_modules",
        "hidden.txt"),
        "hidden"); await writeFile(join(root,
        "workspace",
        "failed",
        "hidden.txt"),
        "hidden"); const keep = sha(Buffer.from("keep")),
        hidden = sha(Buffer.from("hidden")),
        input = { incidentId: "INC-1",
        operationId: "OP-1",
        output: "evidence",
        roots: ["workspace"],
        exclusions: [{ path: "workspace/node_modules",
        reason: "third party" },
        { path: "workspace/failed",
        reason: "superseded" }],
        queries: [{ path: "workspace/keep.txt",
        availability: "unavailable-prior",
        hashes: { prior: hidden,
        incidentFormatted: keep,
        finalCurrent: keep,
        recovered: null } }] }; await writeFile(join(root,
        "input.json"),
        `${JSON.stringify(input,
        null,
        2)}\n`); await execute(process.execPath,
        [tool,
        "--workspace",
        root,
        "--input",
        "input.json"],
        { cwd: root }); return { root,
        inventory: JSON.parse(await readFile(join(root,
        "evidence",
        "inventory.json"))),
        result: JSON.parse(await readFile(join(root,
        "evidence",
        "stdout.json"))),
        manifest: JSON.parse(await readFile(join(root,
        "evidence",
        "search-manifest.json"))) }; }
test("v2 inventory and exact-hash search are deterministic",
        async () => { const a = await fixture("axiom-search-a-"),
        b = await fixture("axiom-search-b-"); assert.deepEqual(a.inventory.files,
        b.inventory.files); assert.deepEqual(a.result,
        b.result); assert.deepEqual(a.inventory.files.map(x => x.path),
        ["workspace/keep.txt"]); assert.equal(a.result.matches[0].priorHashPaths.length,
        0); assert.equal(a.result.matches[0].finalCurrentPathVerified,
        true); });
test("structured exclusions are separately bound and writes stay confined",
        async () => { const x = await fixture("axiom-search-scope-"); assert.equal(x.manifest.exclusions.length,
        3); for (const exclusion of x.manifest.exclusions) {
    const bytes = await readFile(join(x.root, exclusion.inventory.path));
    assert.equal(sha(bytes), exclusion.inventory.sha256);
} assert.deepEqual((await readdir(join(x.root,
        "evidence"))).sort(),
        ["excluded-000.json",
        "excluded-001.json",
        "excluded-002.json",
        "inventory.json",
        "search-manifest.json",
        "search-run-receipt.json",
        "stderr.txt",
        "stdout.json"]); assert.equal(await readFile(join(x.root,
        "workspace",
        "keep.txt"),
        "utf8"),
        "keep"); });
test("noncanonical input is rejected",
        async () => { const root = await mkdtemp(join(tmpdir(),
        "axiom-search-bad-")); await writeFile(join(root,
        "input.json"),
        '{}'); await assert.rejects(execute(process.execPath,
        [tool,
        "--workspace",
        root,
        "--input",
        "input.json"],
        { cwd: root }),
        /canonical JSON/); });
test("single-read mutation detection is implemented without a production export", async () => {
    const source = await readFile(tool, "utf8");
    assert.match(source, /handle\.stat\(\{\s*bigint:\s*true\s*\}\)/);
    assert.match(source, /handle\.readFile\(\)/);
    assert.match(source, /source mutated during single-read/);
    assert.doesNotMatch(source, /export\s+(async\s+)?function/);
});
