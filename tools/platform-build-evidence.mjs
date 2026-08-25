import { createHash } from "node:crypto";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HASH = /^[a-f0-9]{64}$/u;
const PLATFORMS = Object.freeze(["linux", "macos", "windows"]);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const canonical = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
function safe(root, value) {
    const path = resolve(root, value), relation = relative(root, path);
    if (typeof value !== "string" || value.length < 1 || isAbsolute(value) || relation === ".."
        || relation.startsWith(`..${sep}`) || isAbsolute(relation)) throw new RangeError("build evidence path escapes workspace");
    return path;
}
async function rows(root, directory, prefix = "") {
    const output = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const name = prefix === "" ? entry.name : `${prefix}/${entry.name}`, path = resolve(directory, entry.name);
        if (entry.isDirectory()) output.push(...await rows(root, path, name));
        else if (entry.isFile()) { const bytes = await readFile(path); output.push({ path: name, bytes: bytes.length, sha256: hash(bytes) }); }
    }
    return output;
}

/** AX-TOOL-CAP-037 */
export async function hashBuildTree(workspace, directory) {
    const root = resolve(workspace), path = safe(root, directory), files = (await rows(root, path)).sort((a, b) => a.path.localeCompare(b.path));
    return Object.freeze({ files: Object.freeze(files.map(Object.freeze)), treeSha256: hash(canonical(files)) });
}

/** AX-TOOL-CAP-038 */
export function mergePlatformBuildEvidence(evidenceRows) {
    if (!Array.isArray(evidenceRows) || !Object.isFrozen(evidenceRows) || evidenceRows.length !== 3)
        throw new TypeError("platform evidence rows are invalid");
    const platforms = [...evidenceRows].sort((a, b) => a.platform.localeCompare(b.platform));
    if (platforms.map(value => value.platform).join("|") !== PLATFORMS.join("|") || platforms.some(value => !Object.isFrozen(value)
        || value.format !== "AXPLATFORMBUILDEVIDENCE1" || !HASH.test(value.firstBuildSha256)
        || value.firstBuildSha256 !== value.repeatBuildSha256 || !HASH.test(value.lockSha256)))
        throw new RangeError("platform build evidence is incomplete or nondeterministic");
    const body = { format: "AXPLATFORMBUILDMERGE1", platforms };
    return Object.freeze({ ...body, evidenceSha256: hash(canonical(body)) });
}

/** AX-TOOL-CAP-039 */
export async function runRepeatBuildEvidence(workspace, platform, outputPath) {
    if (!PLATFORMS.includes(platform)) throw new RangeError("platform is invalid");
    const root = resolve(workspace), dist = safe(root, "dist"), output = safe(root, outputPath);
    const build = () => {
        const command = process.platform === "win32" ? process.env.ComSpec || "cmd.exe" : "npm";
        const arguments_ = process.platform === "win32" ? ["/d", "/s", "/c", "npm run build"] : ["run", "build"];
        const result = spawnSync(command, arguments_, { cwd: root, encoding: "utf8" });
        if (result.error || result.status !== 0)
            throw new Error(`build failed: ${result.error?.message || result.stderr || result.stdout || `exit ${result.status}`}`);
    };
    await rm(dist, { recursive: true, force: true }); build(); const first = await hashBuildTree(root, "dist");
    await rm(dist, { recursive: true, force: true }); build(); const repeat = await hashBuildTree(root, "dist");
    const lockSha256 = hash(await readFile(resolve(root, "package-lock.json")));
    const body = { format: "AXPLATFORMBUILDEVIDENCE1", platform, nodeVersion: process.version,
        firstBuildSha256: first.treeSha256, repeatBuildSha256: repeat.treeSha256, lockSha256 };
    await writeFile(output, canonical(body), { flag: "wx" }); return Object.freeze(body);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const [operation, ...arguments_] = process.argv.slice(2), root = process.cwd();
    if (operation === "repeat") await runRepeatBuildEvidence(root, arguments_[0], arguments_[1]);
    else if (operation === "merge") {
        const output = safe(root, arguments_.at(-1)), inputs = arguments_.slice(0, -1), values = [];
        for (const input of inputs) values.push(Object.freeze(JSON.parse(await readFile(safe(root, input), "utf8"))));
        await writeFile(output, canonical(mergePlatformBuildEvidence(Object.freeze(values))), { flag: "wx" });
    }
    else throw new RangeError("usage: repeat <platform> <output> | merge <three inputs> <output>");
}
