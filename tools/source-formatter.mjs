import ts from "typescript";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
const roots = ["src", "tools", "tests", "experiments"];
function scriptKind(path) { return path.endsWith(".mjs") ? ts.ScriptKind.JS : ts.ScriptKind.TS; }
async function collectSourceFiles(root) {
    const pending = roots.map(path => resolve(root, path)), files = [];
    while (pending.length > 0) {
        const directory = pending.pop(), fromRoot = relative(root, directory);
        if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`))
            throw new RangeError("formatter scan escapes workspace");
        for (const entry of await readdir(directory, { withFileTypes: true })) {
            const path = resolve(directory, entry.name);
            if (entry.isDirectory())
                pending.push(path);
            else if (entry.isFile() && /\.(?:ts|mts|mjs)$/u.test(entry.name))
                files.push(path);
        }
    }
    return files.sort((a, b) => a.localeCompare(b, "en"));
}
function formatSourceTextOnce(source, path) {
    const parsed = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, scriptKind(path));
    if (parsed.parseDiagnostics.length > 0)
        throw new SyntaxError(`cannot format invalid source: ${path}`);
    const printed = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed }).printFile(parsed).trimEnd() + "\n";
    const printedTree = ts.createSourceFile(path, printed, ts.ScriptTarget.Latest, true, scriptKind(path)), protectedRanges = [];
    const protect = (node) => {
        if (node.kind === ts.SyntaxKind.StringLiteral || node.kind === ts.SyntaxKind
            .NoSubstitutionTemplateLiteral || node.kind === ts.SyntaxKind.TemplateExpression || node.kind === ts.SyntaxKind.RegularExpressionLiteral)
            protectedRanges.push([node.getStart(printedTree), node.end]);
        ts.forEachChild(node, protect);
    };
    protect(printedTree);
    const allowed = (position) => !protectedRanges.some((range) => position > range[0] && position < range[1]);
    const after = new Set([ts.SyntaxKind
            .CommaToken, ts.SyntaxKind.SemicolonToken, ts.SyntaxKind.OpenBraceToken, ts.SyntaxKind.EqualsGreaterThanToken, ts.SyntaxKind.QuestionToken, ts
            .SyntaxKind.ColonToken]), before = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken,
        ts.SyntaxKind.DotToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken,
        ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanEqualsToken, ts.SyntaxKind.PercentToken,
        ts.SyntaxKind.AmpersandToken, ts.SyntaxKind.BarToken, ts.SyntaxKind.CaretToken]);
    const lines = printed.split("\n"), output = [];
    let absolute = 0;
    for (const line of lines) {
        if (line.length <= 160) {
            output.push(line);
            absolute += line.length + 1;
            continue;
        }
        const indent = /^\s*/u.exec(line)?.[0] ?? "", limit = Math
            .max(80, 152 - indent.length), scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, line), candidates = [];
        let previousToken = ts.SyntaxKind.Unknown;
        for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
            const position = scanner.getTokenPos(), binarySign = (token === ts.SyntaxKind.PlusToken || token === ts.SyntaxKind.MinusToken)
                && [ts.SyntaxKind.Identifier, ts.SyntaxKind.NumericLiteral, ts.SyntaxKind.StringLiteral, ts.SyntaxKind.CloseParenToken, ts.SyntaxKind
                        .CloseBracketToken].includes(previousToken) && line[position + 1] !== line[position] && line[position + 1] !== "=", assignment = token
                === ts.SyntaxKind.EqualsToken && line[position + 1] !== ">" && line[position + 1] !== "=" && !"<>!=".includes(line[position - 1] ?? "");
            if (after.has(token))
                candidates.push(scanner.getTextPos());
            if (before.has(token) || binarySign || assignment)
                candidates.push(position);
            if (token !== ts.SyntaxKind.WhitespaceTrivia && token
                !== ts.SyntaxKind.NewLineTrivia && token !== ts.SyntaxKind.SingleLineCommentTrivia && token !== ts.SyntaxKind.MultiLineCommentTrivia)
                previousToken = token;
        }
        const positions = [0, ...new Set(candidates
                .filter(value => value > 0 && value
                < line.length && allowed(absolute + value))), line.length].sort((a, b) => a - b), previous = new Int32Array(positions.length).fill(-1);
        previous[0] = 0;
        for (let end = 1; end < positions.length; end += 1)
            for (let start = 0; start < end; start += 1)
                if (previous[start] >= 0 && positions[end] - positions[start] <= limit) {
                    previous[end] = start;
                    break;
                }
        if (previous[positions.length - 1] < 0)
            output.push(line);
        else {
            const cuts = [];
            for (let index = positions.length - 1; index > 0; index = previous[index])
                cuts.push(positions[index]);
            cuts.reverse();
            let cursor = 0;
            for (const cut of cuts) {
                const segment = line.slice(cursor, cut).trim();
                if (segment.length > 0)
                    output.push(`${indent}${segment}`);
                cursor = cut;
            }
        }
        absolute += line.length + 1;
    }
    const result = output.join("\n"), verified = ts.createSourceFile(path, result, ts.ScriptTarget.Latest, true, scriptKind(path));
    if (verified.parseDiagnostics.length > 0) {
        const diagnostic = verified.parseDiagnostics[0], start = diagnostic.start ?? 0;
        throw new SyntaxError(`formatter produced invalid source: ${path}:
        ${start}:${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}:${JSON.stringify(result.slice(Math.max(0, start - 80), start + 80))}`);
    }
    return result;
}
function formatSourceText(source, path) {
    let current = source;
    for (let pass = 0; pass < 4; pass += 1) {
        const next = formatSourceTextOnce(current, path);
        if (next === current)
            return next;
        current = next;
    }
    const verified = formatSourceTextOnce(current, path);
    if (verified !== current)
        throw new Error(`formatter did not converge: ${path}`);
    return current;
}
/** AX-TOOL-FMT-001 */
export async function formatAxiomSources(workspace, write = false) {
    if (typeof workspace !== "string" || workspace.length < 1 || typeof write !== "boolean")
        throw new TypeError("formatter inputs are invalid");
    const root = resolve(workspace), files = await collectSourceFiles(root), remaining = [];
    let changedFileCount = 0, beforeLongLineCount = 0, afterLongLineCount = 0, maximumRemainingLineLength = 0;
    for (const file of files) {
        const source = await readFile(file, "utf8"), formatted = formatSourceText(source, file), before = source.split(/\r?\n/u), after = formatted.split("\n");
        beforeLongLineCount += before.filter(line => line.length > 160).length;
        for (let index = 0; index < after.length; index += 1) {
            const length = after[index].length;
            maximumRemainingLineLength = Math.max(maximumRemainingLineLength, length);
            if (length > 160) {
                afterLongLineCount += 1;
                remaining.push(Object.freeze({ path: relative(root, file).split(sep).join("/"), line: index + 1, length }));
            }
        }
        if (formatted !== source) {
            changedFileCount += 1;
            if (write) {
                const temporary = `${file}.axiom-format-tmp`;
                await writeFile(temporary, formatted, "utf8");
                try {
                    await rename(temporary, file);
                }
                catch (error) {
                    await rm(temporary, { force: true });
                    throw error;
                }
            }
        }
    }
    return Object.freeze({ fileCount:
    files.length, changedFileCount, beforeLongLineCount, afterLongLineCount, maximumRemainingLineLength, remaining: Object.freeze(remaining) });
}
