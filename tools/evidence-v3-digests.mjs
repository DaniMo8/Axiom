import { createHash } from "node:crypto";
import ts from "typescript";

const HASH = /^[a-f0-9]{64}$/u;
const ID = /^AX-(?:[A-Z]+-)+\d+$/u;
const hash = value => createHash("sha256").update(value).digest("hex");
const canonical = value => Buffer.from(`${JSON.stringify(value)}\n`);
const digest = (format, value) => hash(canonical({ format, value }));
const supportedDirective = new RegExp([
    "^\\/\\/(?:\\/(?:\\s*<reference\\b.*\\/>|\\s*<amd-(?:module|dependency)\\b.*\\/>)",
    "|[#@]\\s*source(?:Mapping)?URL=|[#@]\\s*sourceURL=",
    "|\\s*@(?:ts-check|ts-nocheck|jsx\\b.*|jsxFrag\\b.*|jsxImportSource\\b.*|jsxRuntime\\b.*))$",
    "|^\\/\\*\\s*[#@]__(?:PURE|NO_SIDE_EFFECTS)__\\s*\\*\\/$"
].join(""), "u");

function source(path, bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 1) throw new TypeError("source bytes are invalid");
    const text = Buffer.from(bytes).toString("utf8");
    if (text.includes("\uFFFD")) throw new RangeError("source is not valid UTF-8");
    const kind = /\.[cm]?tsx$/u.test(path) ? ts.ScriptKind.TSX
        : /\.[cm]?ts$/u.test(path) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    const value = ts.createSourceFile(path, text, ts.ScriptTarget.ES2022, true, kind);
    if (value.parseDiagnostics.length > 0) throw new RangeError(`source does not parse: ${path}`);
    return { text, value, kind };
}

function structuralNode(node, file) {
    const children = [];
    node.forEachChild(child => { children.push(structuralNode(child, file)); });
    const leaf = children.length === 0 ? node.getText(file) : null;
    return [node.kind, leaf, children];
}

function directives(text) {
    const matches = text.match(/\/\/\/[^\r\n]*|\/\/[#@][^\r\n]*|\/\/\s*@[a-zA-Z][^\r\n]*|\/\*\s*[#@]__[^*]*\*\//gu) ?? [];
    for (const value of matches) if (!supportedDirective.test(value.trim()))
        throw new RangeError(`unknown directive-like comment: ${value.trim()}`);
    return matches.map(value => value.trim());
}

/** AX-TOOL-CAP-033 */
export function createSourceEvidenceV3(path, bytes, options) {
    const parsed = source(path, bytes);
    if (options === null || typeof options !== "object" || !Object.isFrozen(options)
        || !HASH.test(options.compilerConfigSha256) || !HASH.test(options.typescriptPackageSha256)
        || typeof options.typescriptVersion !== "string" || !Array.isArray(options.focusedTests)
        || !Object.isFrozen(options.focusedTests)) throw new TypeError("evidence options are invalid");
    const exports = parsed.value.statements.filter(statement => statement.modifiers?.some(
        modifier => modifier.kind === ts.SyntaxKind.ExportKeyword
    )).map(statement => ts.createPrinter({ removeComments: true }).printNode(ts.EmitHint.Unspecified, statement, parsed.value));
    const dependencies = parsed.value.statements.filter(ts.isImportDeclaration).map(statement => ({
        path: statement.moduleSpecifier.text,
        typeOnly: statement.importClause?.isTypeOnly === true
    })).sort((a, b) => a.path.localeCompare(b.path) || Number(a.typeOnly) - Number(b.typeOnly));
    const testSet = [...options.focusedTests].map(test => Object.freeze({ path: test.path, sha256: test.sha256,
        assertions: Object.freeze([...test.assertions].sort()) })).sort((a, b) => a.path.localeCompare(b.path));
    if (testSet.some(test => typeof test.path !== "string" || !HASH.test(test.sha256)
        || test.assertions.some(assertion => typeof assertion !== "string" || assertion.length < 1)))
        throw new TypeError("focused test set is invalid");
    const result = {
        format: "AXCAPEVID3", rawSha256: hash(bytes), structuralSha256: digest("AXTSSEM1", structuralNode(parsed.value, parsed.value)),
        directiveSha256: digest("AXTSDIR1", directives(parsed.text)), publicApiSha256: digest("AXTSAPI1", exports),
        dependencySha256: digest("AXTSDEP1", dependencies), testSetSha256: digest("AXTSTEST1", testSet),
        compiler: Object.freeze({ version: options.typescriptVersion, configSha256: options.compilerConfigSha256,
            packageSha256: options.typescriptPackageSha256, target: "ES2022", scriptKind: ts.ScriptKind[parsed.kind] }),
        git: options.git === null ? null : Object.freeze({ commit: options.git.commit, tree: options.git.tree, blob: options.git.blob })
    };
    return Object.freeze(result);
}

/** AX-TOOL-CAP-034 */
export function createOwnerSemanticRecoveryAssertion(ownerId, reason, capabilityIds, currentEvidenceSha256) {
    if (typeof ownerId !== "string" || ownerId.length < 3 || ownerId.length > 128 || typeof reason !== "string"
        || reason.length < 20 || reason.length > 2048 || !Array.isArray(capabilityIds) || !Object.isFrozen(capabilityIds)
        || capabilityIds.length < 1 || capabilityIds.some(id => !ID.test(id)) || new Set(capabilityIds).size !== capabilityIds.length
        || [...capabilityIds].sort().join("|") !== capabilityIds.join("|") || !HASH.test(currentEvidenceSha256))
        throw new TypeError("owner recovery assertion is invalid");
    const subject = { format: "AXCAPOWNERRECOVERY1", ownerId, reason, capabilityIds: [...capabilityIds], currentEvidenceSha256,
        historicalByteEquality: "not-established", historicalSemanticEquality: "not-established",
        authority: "owner-authorized-current-semantic-rebaseline", independentReview: false };
    return Object.freeze({ ...subject, assertionSha256: hash(canonical(subject)) });
}

/** AX-TOOL-CAP-035 */
export function createFormatterEquivalenceReceipt(prior, next, priorReceiptSha256 = null) {
    if (![prior, next].every(value => value?.format === "AXCAPEVID3")
        || (priorReceiptSha256 !== null && !HASH.test(priorReceiptSha256))) throw new TypeError("formatter receipt input is invalid");
    const fields = ["structuralSha256", "directiveSha256", "publicApiSha256", "dependencySha256", "testSetSha256"];
    if (fields.some(field => prior[field] !== next[field]) || JSON.stringify(prior.compiler) !== JSON.stringify(next.compiler))
        throw new RangeError("source change is not formatter-equivalent");
    const body = { format: "AXCAPFORMATREFRESH1", priorRawSha256: prior.rawSha256, nextRawSha256: next.rawSha256,
        semanticSha256: prior.structuralSha256, priorReceiptSha256 };
    return Object.freeze({ ...body, receiptSha256: hash(canonical(body)) });
}
