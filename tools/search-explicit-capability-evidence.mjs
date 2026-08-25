import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, open, readdir, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const VERSION = "2.0.0",
        HASH = /^[a-f0-9]{64}$/u,
        canonical = v => Buffer.from(`${JSON.stringify(v,
        null,
        2)}\n`),
        digest = v => createHash("sha256").update(v).digest("hex"),
        slash = v => v.split(sep).join("/");
function inside(root, value, label) { if (typeof value !== "string" || !value || isAbsolute(value) || value.includes("\\") || value.split("/").includes(".."))
    throw new RangeError(`${label} is invalid`); const path = resolve(root,
        value),
        rel = relative(root,
        path); if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel))
    throw new RangeError(`${label} escapes workspace`); return path; }
async function stableRead(path) { const handle = await open(path, "r"); try {
    const before = await handle.stat({ bigint: true }), bytes = await handle.readFile(), after = await handle.stat({ bigint: true });
    if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ctimeNs !== after.ctimeNs || BigInt(bytes.length) !== before.size)
        throw new Error(`source mutated during single-read: ${path}`);
    return { bytes, size: bytes.length };
}
finally {
    await handle.close();
} }
async function inventory(root,
        roots,
        skipped = []) { const found = new Map(),
        excluded = p => skipped.some(x => p === x || p.startsWith(`${x}/`)); async function visit(abs) { const rel = slash(relative(root,
        abs)); if (rel && excluded(rel))
    return; let entries; try {
    entries = await readdir(abs, { withFileTypes: true });
}
catch (e) {
    if (e.code === "ENOENT")
        return;
    throw e;
} entries.sort((a, b) => a.name.localeCompare(b.name, "en")); for (const e of entries) {
    const path = resolve(abs, e.name), item = slash(relative(root, path));
    if (excluded(item))
        continue;
    if (e.isDirectory())
        await visit(path);
    else if (e.isFile()) {
        const r = await stableRead(path);
        found.set(item, { path: item, bytes: r.size, sha256: digest(r.bytes) });
    }
} } for (const item of roots)
    await visit(item === "." ? root : inside(root, item, "inventory root")); return [...found.values()].sort((a, b) => a.path.localeCompare(b.path, "en")); }
function gitAuthority(root) { const attempts = []; for (const args of [["rev-parse", "--show-toplevel"], ["rev-parse", "--verify", "HEAD"]])
    try {
        attempts.push({ command: ["git", ...args], exitCode: 0, stdout: execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim(), stderr: "" });
    }
    catch (e) {
        attempts.push({ command: ["git",
        ...args],
        exitCode: Number.isInteger(e.status) ? e.status : -1,
        stdout: String(e.stdout ?? "").trim(),
        stderr: String(e.stderr ?? e.message).trim() });
    } return { available: attempts.every(x => x.exitCode === 0), attempts }; }
async function main() {
    const argv = process.argv.slice(2), at = n => argv.indexOf(n), workspaceArg = argv[at("--workspace") + 1], inputArg = argv[at("--input") + 1];
    if (at("--workspace") < 0 || at("--input") < 0)
        throw new RangeError("Usage: --workspace <path> --input <json>");
    const startedAt = new Date().toISOString(),
        root = resolve(workspaceArg),
        inputPath = inside(root,
        inputArg,
        "search input"),
        inputRead = await stableRead(inputPath),
        options = JSON.parse(inputRead.bytes.toString("utf8"));
    if (!canonical(options).equals(inputRead.bytes))
        throw new Error("search input must be canonical JSON with a trailing newline");
    const output = inside(root,
        options.output,
        "evidence output"),
        toolPath = fileURLToPath(import.meta.url),
        toolRead = await stableRead(toolPath),
        tool = { name: "search-explicit-capability-evidence",
        version: VERSION,
        path: slash(relative(root,
        toolPath)),
        bytes: toolRead.size,
        sha256: digest(toolRead.bytes) },
        exclusions = [...options.exclusions,
        { path: options.output,
        reason: "Self-generated evidence is excluded from its own candidate search." }].sort((a,
        b) => a.path.localeCompare(b.path,
        "en"));
    if (new Set(exclusions.map(x => x.path)).size !== exclusions.length || exclusions.some(x => typeof x.reason !== "string" || !x.reason))
        throw new RangeError("structured exclusions are invalid");
    const queries = [...options.queries].sort((a, b) => a.path.localeCompare(b.path, "en"));
    if (!queries.length || queries.some(q => ![q.hashes.prior,
        q.hashes.incidentFormatted,
        q.hashes.finalCurrent,
        q.hashes.recovered].filter(Boolean).every(h => HASH.test(h))))
        throw new RangeError("queries are invalid");
    await mkdir(output, { recursive: true });
    const excludedEvidence = [];
    for (const [i, x] of exclusions.entries()) {
        const files = x.path === options.output ? [] : await inventory(root,
        [x.path]),
        value = { format: "AXCAPEVIDSEARCHEXCLUDED1",
        operationId: options.operationId,
        exclusion: x,
        files },
        bytes = canonical(value),
        path = `${options.output}/excluded-${String(i).padStart(3,
        "0")}.json`;
        excludedEvidence.push({ path: x.path,
        reason: x.reason,
        inventory: { path,
        sha256: digest(bytes),
        fileCount: files.length,
        totalBytes: files.reduce((n,
        f) => n + f.bytes,
        0) },
        bytes });
    }
    const sortedRoots = [...options.roots].sort();
    const entries = await inventory(root, sortedRoots, exclusions.map(x => x.path));
    const inventoryValue = {
        format: "AXCAPEVIDSEARCHINVENTORY2", operationId: options.operationId, roots: sortedRoots, files: entries
    };
    const inventoryBytes = canonical(inventoryValue), byHash = new Map();
    for (const e of entries) {
        const paths = byHash.get(e.sha256) ?? [];
        paths.push(e.path);
        byHash.set(e.sha256, paths);
    }
    const matches = [];
    for (const q of queries) {
        const current = await stableRead(inside(root,
        q.path,
        "query path")),
        recoveredPathVerified = q.recoveredPath == null ? null : digest((await stableRead(inside(root,
        q.recoveredPath,
        "recovered path"))).bytes) === q.hashes.recovered;
        matches.push({ path: q.path,
        availability: q.availability,
        hashes: q.hashes,
        recoveredPath: q.recoveredPath ?? null,
        priorHashPaths: [...(byHash.get(q.hashes.prior) ?? [])].sort(),
        finalCurrentPathVerified: digest(current.bytes) === q.hashes.finalCurrent,
        recoveredPathVerified });
    }
    const matchCount = matches.reduce((n, m) => n + m.priorHashPaths.length, 0);
    const recoveredCount = matches.filter(m => m.availability === "known-recovered" && m.recoveredPathVerified).length;
    const input = { path: slash(relative(root, inputPath)), bytes: inputRead.size, sha256: digest(inputRead.bytes) };
    const actor = { actorId: "local-development:recovery-auditor", role: "recovery-auditor",
        assurance: "unauthenticated", session: "local-development", authentication: "none" };
    const execution = { operationId: options.operationId, argv, cwd: process.cwd(),
        environment: { nodeVersion: process.version, platform: process.platform, arch: process.arch }, actor };
    const inventoryPath = `${options.output}/inventory.json`, bindings = {
        inventorySha256: digest(inventoryBytes), queriesSha256: digest(canonical(queries)), rootsSha256: digest(canonical(sortedRoots))
    };
    const manifest = { format: "AXCAPEVIDSEARCH2", incidentId: options.incidentId, input, roots: sortedRoots,
        exclusions: excludedEvidence.map(({ bytes, ...x }) => x), inventory: { path: inventoryPath,
            sha256: bindings.inventorySha256, fileCount: entries.length, totalBytes: entries.reduce((n, f) => n + f.bytes, 0) },
        queries, tool, git: gitAuthority(root), execution };
    const manifestBytes = canonical(manifest), result = { format: "AXCAPEVIDSEARCHRESULT2", operationId: options.operationId,
        searchedFileCount: entries.length, queryCount: queries.length, matchCount, recoveredCount, matches };
    const stdoutBytes = canonical(result), stderrBytes = Buffer.alloc(0), finishedAt = new Date().toISOString();
    const receipt = { format: "AXCAPEVIDSEARCHRUN2", operationId: options.operationId, incidentId: options.incidentId, input,
        searchManifestSha256: digest(manifestBytes), execution, startedAt, finishedAt, tool, mutationDetection: {
            method: "single-open-handle-read-v1", checkedSearchFileCount: entries.length, inReadMutationCount: 0
        }, exitCode: 0, stdout: { path: `${options.output}/stdout.json`, sha256: digest(stdoutBytes) },
        stderr: { path: `${options.output}/stderr.txt`, sha256: digest(stderrBytes) },
        result: { searchedFileCount: entries.length, matchCount, recoveredCount, ...bindings } };
    for (const x of excludedEvidence)
        await writeFile(resolve(root, x.inventory.path), x.bytes, { flag: "wx" });
    for (const [name,
        bytes] of [["inventory.json",
        inventoryBytes],
        ["search-manifest.json",
        manifestBytes],
        ["stdout.json",
        stdoutBytes],
        ["stderr.txt",
        stderrBytes],
        ["search-run-receipt.json",
        canonical(receipt)]])
        await writeFile(resolve(output, name), bytes, { flag: "wx" });
    console.log(JSON.stringify({ operationId: options.operationId,
        manifestSha256: digest(manifestBytes),
        inventorySha256: digest(inventoryBytes),
        searchedFileCount: entries.length,
        matchCount,
        recoveredCount },
        null,
        2));
}
if (process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url)))
    await main();
