import { access, readFile, readdir } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { inspectSourceStyle } from "./source-style.mjs";
import ts from "typescript";
/** AX-TOOL-GOV-001 */
export async function verifyGovernance(workspace) {
    if (typeof workspace !== "string" || workspace.length < 1 || !isAbsolute(workspace))
        throw new TypeError("governance workspace is invalid");
    const root = resolve(workspace);
    const registry = await readFile(join(root, "Documentation", "APPROVED_FUNCTIONS.md"), "utf8");
    const internalContracts = await readFile(join(root, "Documentation", "INTERNAL_FUNCTION_CONTRACTS.md"), "utf8");
    const failures = [];
    const styleExemptions = JSON.parse(await readFile(join(root, "source-style-exemptions.json"), "utf8"));
    const style = await inspectSourceStyle(root, styleExemptions);
    for (const violation of style.violations)
        failures.push(`${violation.path}:${violation.line}: source style ${violation.rule} (${violation.value})`);
    const evidencePaths = new Set();
    async function collectMarkdown(directory) {
        const output = [];
        for (const entry of await readdir(directory, { withFileTypes: true })) {
            if (entry.name === "archive")
                continue;
            const path = join(directory, entry.name);
            if (entry.isDirectory())
                output.push(...await collectMarkdown(path));
            else if (entry.isFile() && entry.name.endsWith(".md"))
                output.push(path);
        }
        return output;
    }
    const markdown = [...await collectMarkdown(join(root, "Documentation")), ...await collectMarkdown(join(root, "Research"))];
    for (const optional of [join(root, "README.md"), join(root, "TODO.md")])
        try {
            await access(optional);
            markdown.push(optional);
        }
        catch { }
    for (const document of markdown) {
        const text = await readFile(document, "utf8");
        for (const match of text.matchAll(/`((?:src|tests|tools|assets|Research|Documentation)\/[^`\r\n*?]+)`/gu)) {
            const candidate = match[1].replace(/[.,;:]$/u, ""), target = resolve(root, candidate), fromRoot = relative(root, target);
            if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`)) {
                failures.push(`${relative(root, document)}: evidence path escapes workspace: ${candidate}`);
                continue;
            }
            try {
                await access(target);
                evidencePaths.add(candidate);
            }
            catch {
                failures.push(`${relative(root, document)}: unresolved evidence path ${candidate}`);
            }
        }
    }
    const approved = new Map();
    const governed = new Map();
    const approvedIds = new Map();
    const registerApproved = (name, id) => {
        const existing = approved.get(name);
        if (existing !== undefined && existing !== id)
            failures.push(`approved registry duplicates ${name} with ${existing} and ${id}`);
        const existingName = approvedIds.get(id);
        if (existingName !== undefined && existingName !== name)
            failures.push(`approved registry reuses ${id} for ${existingName} and ${name}`);
        approved.set(name, id);
        approvedIds.set(id, name);
    };
    for (const match of registry.matchAll(/\|\s*(AX-(?:[A-Z]+-)+\d+)\s*\|\s*`(\w+)`\s*\|\s*APPROVED\s*\|/g))
        registerApproved(match[2], match[1]);
    for (const match of registry.matchAll(/\|\s*(AX-(?:[A-Z]+-)+\d+)\s*\|\s*`(\w+)`\s*\|\s*(APPROVED|VERIFIED|IMPLEMENTED)\s*\|/g))
        governed.set(match[2], { id: match[1], status: match[3] });
    for (const match of registry.matchAll(/##\s+(AX-(?:[A-Z]+-)+\d+)\s+—\s+`(\w+)`[\s\S]*?\n- Status:\s+APPROVED(?:\s|$)/g))
        registerApproved(match[2], match[1]);
    for (const [name, id] of approved)
        if (!governed.has(name))
            governed.set(name, { id, status: "APPROVED" });
    const internalIds = new Map();
    for (const match of internalContracts.matchAll(/\|\s*(AX-INT-(?:[A-Z]+-)+\d+)\s*\|\s*`(\w+)`\s*\|/g)) {
        const existing = internalIds.get(match[1]);
        if (existing !== undefined && existing !== match[2])
            failures.push(`internal registry reuses ${match[1]} for ${existing} and ${match[2]}`);
        internalIds.set(match[1], match[2]);
    }
    async function sourceFiles(directory) {
        const entries = await readdir(directory, { withFileTypes: true });
        const output = [];
        for (const entry of entries) {
            const path = join(directory, entry.name);
            if (entry.isDirectory())
                output.push(...await sourceFiles(path));
            else if (entry.name.endsWith(".ts") || entry.name.endsWith(".mjs"))
                output.push(path);
        }
        return output;
    }
    const sourceModuleFiles = await sourceFiles(join(root, "src"));
    const files = [...sourceModuleFiles, ...await sourceFiles(join(root, "tools"))];
    const exported = new Map();
    const exportedIds = new Map();
    const parsedFiles = new Map();
    for (const file of files) {
        const text = await readFile(file, "utf8");
        const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".mjs") ? ts.ScriptKind.JS : ts.ScriptKind.TS);
        if (tree.parseDiagnostics.length > 0)
            failures.push(`${file}: source has syntax diagnostics`);
        parsedFiles.set(file, tree);
        for (const statement of tree.statements) {
            if (!ts.isFunctionDeclaration(statement)
                || statement.name === undefined || !statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword))
                continue;
            const name = statement.name.text, leading = text.slice(statement.getFullStart(), statement.getStart(tree));
            const id = /\/\*\*\s+(AX-(?:[A-Z]+-)+\d+)\s+\*\//u.exec(leading)?.[1];
            if (id === undefined) {
                failures.push(`${file}: exported function ${name} has no AX contract annotation`);
                continue;
            }
            const prior = exported.get(name);
            if (prior !== undefined)
                failures.push(`${file}: exported function ${name} duplicates ${prior.file}`);
            const priorId = exportedIds.get(id);
            if (priorId !== undefined && priorId.name !== name)
                failures.push(`${file}: ${id} is reused by ${priorId.name} and ${name}`);
            exported.set(name, { id, file });
            exportedIds.set(id, { name, file });
        }
        if (file.includes(`${sep}src${sep}`)) {
            for (const statement of tree.statements) {
                if (ts.isFunctionDeclaration(statement) && statement.name !== undefined && !statement
                    .modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword) && !internalContracts.includes(`\`${statement.name.text}\``))
                    failures.push(`${file}: private helper ${statement.name.text} is absent from internal contracts`);
                if (ts.isVariableStatement(statement))
                    for (const declaration of statement.declarationList.declarations)
                        if (ts
                            .isIdentifier(declaration.name) && declaration.initializer !== undefined && (ts.isArrowFunction(declaration
                            .initializer) || ts.isFunctionExpression(declaration.initializer)) && !internalContracts.includes(`\`${declaration.name.text}\``))
                            failures.push(`${file}: named private callback ${declaration.name.text} is absent from internal contracts`);
            }
        }
    }
    const manifest = JSON.parse(await readFile(join(root, "production-modules.json"), "utf8"));
    const registryVersion = registry.match(/Registry version:\s*([0-9]+\.[0-9]+\.[0-9]+)/)?.[1];
    if (registryVersion !== manifest.registry_version)
        failures.push(`production-modules.json: registry version ${manifest.registry_version} does not match ${registryVersion ?? "missing"}`);
    const foundations = new Set(manifest.tested_foundations_not_in_production);
    for (const module of manifest.modules)
        if (foundations.has(module))
            failures.push(`production-modules.json: module is both production and foundation: ${module}`);
    const normalized = (path) => relative(root, path).split(sep).join("/");
    const production = new Set();
    const pending = [resolve(root, manifest.entry)];
    while (pending.length > 0) {
        const file = pending.pop();
        const name = normalized(file);
        if (production.has(name))
            continue;
        production.add(name);
        const source = await readFile(file, "utf8"), tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
        for (const statement of tree.statements) {
            if ((!ts.isImportDeclaration(statement)
                && !ts.isExportDeclaration(statement)) || statement.moduleSpecifier === undefined || !ts.isStringLiteral(statement.moduleSpecifier))
                continue;
            const specifier = statement.moduleSpecifier.text;
            if (specifier.startsWith("."))
                pending.push(resolve(dirname(file), specifier));
        }
    }
    const declared = new Set(manifest.modules);
    for (const module of production)
        if (!declared.has(module))
            failures.push(`production-modules.json: missing reachable module ${module}`);
    for (const module of declared)
        if (!production.has(module))
            failures.push(`production-modules.json: declares unreachable module ${module}`);
    const classified = new Set([...manifest.modules, ...foundations]);
    for (const file of sourceModuleFiles) {
        const name = normalized(file);
        if (!classified.has(name))
            failures.push(`production-modules.json: unclassified source module ${name}`);
    }
    const tooling = new Set(manifest.tooling_modules);
    for (const entry of exported.values())
        if (normalized(entry.file).startsWith("tools/") && !tooling.has(normalized(entry.file)))
            failures.push(`production-modules.json: unclassified tooling export module ${normalized(entry.file)}`);
    for (const module of tooling)
        if (![...exported.values()].some((entry) => normalized(entry.file) === module))
            failures.push(`production-modules.json: tooling module has no governed export ${module}`);
    for (const [name, entry] of exported) {
        const record = governed.get(name);
        if (record?.id !== entry.id)
            failures.push(`${entry.file}: ${entry.id} ${name} is absent from the governed registry`);
        if (record?.status !== "APPROVED" && !foundations.has(normalized(entry.file)))
            failures.push(`${entry.file}: non-approved export ${name} is not isolated as a tested foundation`);
    }
    for (const file of files.filter((path) => path.includes(`${join("src", "app")}`))) {
        const tree = parsedFiles.get(file);
        for (const statement of tree.statements) {
            if (!ts.isImportDeclaration(statement)
                || statement.importClause?.namedBindings === undefined || !ts.isNamedImports(statement.importClause.namedBindings))
                continue;
            for (const element of statement.importClause.namedBindings.elements) {
                const name = (element.propertyName ?? element.name).text;
                if (name && exported.has(name)) {
                    const entry = exported.get(name);
                    if (approved.get(name) !== entry.id)
                        failures.push(`${file}: production import ${name} is not approved`);
                }
            }
        }
    }
    const report = Object.freeze({
        governedExportCount: exported.size,
        productionModuleCount: production.size,
        foundationModuleCount: foundations.size,
        toolingModuleCount: tooling.size,
        sourceFileCount: files.length,
        resolvedEvidencePathCount: evidencePaths.size,
        styleViolationCount: style.violationCount,
        diagnostics: Object.freeze(failures)
    });
    if (failures.length)
        throw new Error(failures.join("\n"));
    return report;
}
if (import.meta.url === new URL(`file:///${process.argv[1]?.replaceAll("\\", "/")}`).href) {
    try {
        const report = await verifyGovernance(process.cwd());
        console.log(`Governance verified: ${report.governedExportCount} contracted exports; production imports approved.`);
    }
    catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
    }
}
