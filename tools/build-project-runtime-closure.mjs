import { readFile } from "node:fs/promises";
import { isAbsolute, posix, relative, resolve, sep } from "node:path";
const IMPORT = /((?:from\s*|import\s*\()(["']))(\.\.?\/[^"']+\.js)(\2)/gu;
const ID = path => `axiom/${path.replaceAll("\\", "/")}`;
const inside = (root, path) => { const value = relative(root, path); return value === "" || value !== ".."
    && !value.startsWith(`..${sep}`) && !isAbsolute(value); };

/** AX-TOOL-BLD-004 */
export async function buildProjectRuntimeClosure(workspace, projectId, entryPath, blobs) {
    if (typeof workspace !== "string" || typeof projectId !== "string" || projectId.length < 1
        || typeof entryPath !== "string" || !entryPath.startsWith("dist/src/") || !entryPath.endsWith(".js")
        || !Array.isArray(blobs) || !Object.isFrozen(blobs))
        throw new TypeError("project runtime closure inputs are invalid");
    const root = resolve(workspace), sourceRoot = resolve(root, "dist/src"), queue = [entryPath.replaceAll("\\", "/")], sources = new Map();
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const path = queue[cursor], absolute = resolve(root, path);
        if (!inside(sourceRoot, absolute)) throw new RangeError("project runtime module escapes compiled production root");
        let source;
        try { source = await readFile(absolute, "utf8"); }
        catch { throw new Error(`project runtime dependency is missing: ${path}`); }
        const rewritten = source.replace(IMPORT, (_match, prefix, quote, specifier) => {
            const target = posix.normalize(posix.join(posix.dirname(path), specifier));
            if (!target.startsWith("dist/src/")) throw new RangeError(`project runtime import escapes production closure: ${path}`);
            if (!queue.includes(target)) queue.push(target);
            return `${prefix}${ID(target)}${quote}`;
        });
        if (/src\/app\/main|indexeddb-project-store/u.test(rewritten)) throw new Error("project runtime closure includes editor-only authority");
        sources.set(path, rewritten);
    }
    const modules = Object.freeze([...sources].sort(([left], [right]) => left.localeCompare(right, "en"))
        .map(([path, source]) => Object.freeze({ id: ID(path), source })));
    const ownedBlobs = Object.freeze([...blobs].sort((left, right) => left.id.localeCompare(right.id, "en")).map(blob => Object.freeze({
        id: blob.id, mime: blob.mime, bytes: blob.bytes.slice() })));
    return Object.freeze({ format: "AXRUNTIMEBUNDLE1", projectId, entryModuleId: ID(entryPath), modules, blobs: ownedBlobs });
}
