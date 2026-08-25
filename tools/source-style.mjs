import { readdir, readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
/** AX-TOOL-STYLE-001 */
export async function inspectSourceStyle(workspace, exemptions = []) {
    if (typeof workspace !== "string" || workspace.length < 1 || !Array.isArray(exemptions))
        throw new TypeError("source-style inputs are invalid");
    const root = resolve(workspace), allowedRoots = ["src", "tools", "tests", "experiments"], exemptionMap = new Map();
    for (const entry of exemptions) {
        if (typeof entry !== "string")
            throw new TypeError("source-style exemption must be a string");
        const match = /^([^:*?]+\.(?:ts|mts|mjs)):(\d+):(.+)$/u.exec(entry.replaceAll("\\", "/"));
        if (match === null || match[3].trim().length < 8)
            throw new RangeError("source-style exemption is invalid");
        const line = Number(match[2]), path = match[1];
        if (!Number.isSafeInteger(line) || line < 1 || exemptionMap.has(`${path}:${line}`))
            throw new RangeError("source-style exemption is duplicate or invalid");
        exemptionMap.set(`${path}:${line}`, match[3].trim());
    }
    const pending = allowedRoots.map(path => resolve(root, path)), files = [];
    while (pending.length > 0) {
        const directory = pending.pop(), fromRoot = relative(root, directory);
        if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`))
            throw new RangeError("source-style scan escapes workspace");
        for (const entry of await readdir(directory, { withFileTypes: true })) {
            const path = resolve(directory, entry.name);
            if (entry.isDirectory())
                pending.push(path);
            else if (entry.isFile() && /\.(?:ts|mts|mjs)$/u.test(entry.name))
                files.push(path);
        }
    }
    files.sort((a, b) => a.localeCompare(b, "en"));
    const violations = [];
    let lineCount = 0;
    for (const file of files) {
        const path = relative(root,
        file).split(sep).join("/"), text = await readFile(file, "utf8"), hasFinalNewline = text.endsWith("\n"), lines = text.split(/\r?\n/u);
        if (hasFinalNewline)
            lines.pop();
        lineCount += lines.length;
        for (let index = 0; index < lines.length; index += 1) {
            const line = lines[index], number = index + 1, key = `${path}:${number}`, exempt = exemptionMap.has(key);
            if (line.length > 160 && !exempt)
                violations.push(Object.freeze({ path, line: number, rule: "max-line-length", value: line.length }));
            if (/[ \t]+$/u.test(line))
                violations.push(Object.freeze({ path, line: number, rule: "trailing-whitespace", value: line.length }));
            if (/^\t/u.test(line))
                violations.push(Object.freeze({ path, line: number, rule: "tab-indentation", value: 1 }));
        }
        if (!hasFinalNewline)
            violations.push(Object.freeze({ path, line: lines.length, rule: "final-newline", value: 0 }));
    }
    for (const key of exemptionMap.keys()) {
        const split = key
            .lastIndexOf(":"), path = key.slice(0, split), line = Number(key.slice(split + 1)), file = resolve(root, path), fromRoot = relative(root, file);
        if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`) || !files.includes(file))
            throw new RangeError("source-style exemption target is outside the active source set");
        const lines = (await readFile(file, "utf8")).split(/\r?\n/u);
        if (line > lines.length || lines[line - 1].length <= 160)
            throw new RangeError("source-style exemption does not target a long line");
    }
    return Object.freeze({ fileCount: files.length, lineCount, violationCount: violations.length, violations: Object.freeze(violations) });
}
