import { createHash } from "node:crypto";
import { lstat, readFile, readdir, rename } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
const EMPTY = createHash("sha256").update("").digest("hex");
function safePath(root, value) {
    if (typeof value !== "string" || value.includes("\\") || value.startsWith("/") || /^[A-Za-z]:/u.test(value)
        || value.split("/").some(part => !part || part === "." || part === ".."))
        throw new Error("unsafe manifest path");
    const absolute = resolve(root, ...value.split("/")), fromRoot = relative(root, absolute);
    if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`))
        throw new Error("manifest path escapes workspace");
    return absolute;
}
async function observe(root, value) {
    const absolute = safePath(root, value);
    try {
        await lstat(absolute);
    }
    catch (error) {
        if (error?.code === "ENOENT")
            return { path: value, exists: false, fileCount: 0, byteLength: 0, aggregateSha256: null };
        throw error;
    }
    const rootStat = await lstat(absolute);
    if (rootStat.isSymbolicLink())
        throw new Error(`symbolic link is forbidden: ${value}`);
    if (rootStat.isFile()) {
        const bytes = await readFile(absolute);
        return { path: value, exists: true, fileCount: 1,
            byteLength: bytes.length, aggregateSha256: createHash("sha256").update(bytes).digest("hex") };
    }
    const records = [];
    async function walk(current) {
        const stat = await lstat(current);
        if (stat.isSymbolicLink())
            throw new Error(`symbolic link is forbidden: ${relative(root, current)}`);
        if (stat.isFile()) {
            const bytes = await readFile(current), itemPath = relative(absolute, current).replaceAll("/", "\\") || current.split(/[\\/]/u).at(-1);
            records.push({ path: itemPath, byteLength: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") });
            return;
        }
        if (!stat.isDirectory())
            throw new Error(`unsupported archive entry: ${relative(root, current)}`);
        for (const child of await readdir(current, { withFileTypes: true }))
            await walk(join(current, child.name));
    }
    await walk(absolute);
    records.sort((a, b) => a.path.localeCompare(b.path));
    const canonical = records.map(item => `${item.path}\t${item.byteLength}\t${item.sha256}`).join("\n");
    return { path: value, exists: true, fileCount: records.length,
        byteLength: records.reduce((sum, item) => sum + item.byteLength, 0),
        aggregateSha256: records.length ? createHash("sha256").update(canonical).digest("hex") : EMPTY };
}
function exact(entry, value) {
    return value.exists && value.fileCount === entry.fileCount
        && value.byteLength === entry.byteLength && value.aggregateSha256 === entry.aggregateSha256;
}
async function main() {
    const [command = "verify", entryId, applyFlag] = process.argv.slice(2), root = resolve(process.cwd());
    if (!["verify", "archive", "restore"].includes(command) || (command !== "verify" && !entryId)
        || (applyFlag !== undefined && applyFlag !== "--apply"))
        throw new Error("usage: workspace-archive.mjs verify | archive|restore <entry-id> [--apply]");
    const manifestPath = join(root, "Archive", "2026-08-23", "archive.manifest.json"), bytes = await readFile(manifestPath);
    const manifest = JSON.parse(bytes.toString("utf8"));
    if (`${JSON.stringify(manifest)}\n` !== bytes.toString("utf8") || manifest.format !== "AXWORKSPACEARCHIVE1" || !Array.isArray(manifest.entries))
        throw new Error("archive manifest is not canonical");
    const reports = [];
    for (const entry of manifest.entries) {
        const archived = await observe(root, entry.archivedPath), original = entry.originalPath === null ? null : await observe(root, entry.originalPath);
        let state = entry.kind === "evidence-only" ? exact(entry, archived) ? "evidence-only" : archived.exists ? "corrupt" : "missing"
            : original.exists && archived.exists ? "conflict" : !original.exists && !archived.exists ? "missing"
                : original.exists ? exact(entry, original) ? "original" : "corrupt" : exact(entry, archived) ? "archived" : "corrupt";
        reports.push({ id: entry.id, state, observed: archived.exists
                ? { fileCount: archived.fileCount, byteLength: archived.byteLength,
                    aggregateSha256: archived.aggregateSha256 }
                : null });
    }
    if (command === "verify") {
        console.log(JSON.stringify({ format: manifest.format, reports }, null, 2));
        if (reports.some(value => value.state === "corrupt" || value.state === "missing" || value.state === "conflict"))
            process.exitCode = 1;
        return;
    }
    const index = manifest.entries.findIndex(value => value.id === entryId), entry = manifest.entries[index];
    if (!entry || entry.kind !== "recoverable")
        throw new Error("entry is unknown or not recoverable");
    const report = reports[index], required = command === "restore" ? "archived" : "original";
    if (report.state !== required)
        throw new Error(`transfer requires exact ${required} state; found ${report.state}`);
    const source = safePath(root, command === "restore" ? entry.archivedPath : entry.originalPath);
    const destination = safePath(root, command === "restore" ? entry.originalPath : entry.archivedPath);
    if (dirname(source) === destination || dirname(destination) === source)
        throw new Error("nested transfer is forbidden");
    console.log(JSON.stringify({ direction: command, entryId, source: relative(root, source),
        destination: relative(root, destination), apply: applyFlag === "--apply" }, null, 2));
    if (applyFlag !== "--apply")
        return;
    await rename(source, destination);
    const after = await observe(root, command === "restore" ? entry.originalPath : entry.archivedPath);
    if (!exact(entry, after))
        throw new Error("post-transfer verification failed");
}
await main();
