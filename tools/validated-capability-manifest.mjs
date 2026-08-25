import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
const WORKFLOWS = new Set(["game", "scene", "asset", "data"]);
const BOUNDARIES = new Set(["primitive", "query", "authoring-command", "compiler", "runtime", "tooling"]);
const PERFORMANCE_CLASSES = new Set(["hot-frame", "hot-tick", "hot-entity", "editor-interactive", "cold-worker", "not-sensitive"]);
const TOP_LEVEL_KEYS = Object.freeze([
    "schema", "contractId", "exportName", "version", "status", "workflow", "capability", "boundary", "source", "facade", "signature",
    "ownership", "allocations", "complexity", "determinism", "dependencies", "compatibility", "errors", "performance", "evidence", "deprecation"
]);
function exactObject(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value))
        throw new TypeError(`${label} must be an object`);
    const own = Object.keys(value).sort(), expected = [...keys].sort();
    if (own.length !== expected.length || own.some((key, index) => key !== expected[index]))
        throw new RangeError(`${label} fields are not canonical`);
}
function boundedText(value, label, maximum = 4096) {
    if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > maximum)
        throw new TypeError(`${label} must be a bounded trimmed string`);
    return value;
}
function stringArray(value, label, pattern = null) {
    if (!Array.isArray(value) || value.length > 256)
        throw new TypeError(`${label} must be a bounded array`);
    const copy = value.map((entry, index) => boundedText(entry, `${label}[${index}]`, 512));
    if (new Set(copy).size !== copy.length || pattern !== null && copy.some(entry => !pattern.test(entry)))
        throw new RangeError(`${label} entries are invalid or duplicate`);
    return Object.freeze(copy);
}
function safeWorkspacePath(workspace, value, label) {
    const normalized = boundedText(value, label, 512).replaceAll("\\", "/");
    if (normalized.startsWith("/") || normalized.split("/").includes(".."))
        throw new RangeError(`${label} escapes the workspace`);
    const path = resolve(workspace, normalized), fromRoot = relative(workspace, path);
    if (isAbsolute(fromRoot) || fromRoot === ".." || fromRoot.startsWith(`..${sep}`))
        throw new RangeError(`${label} escapes the workspace`);
    return Object.freeze({ normalized, path });
}
async function manifestFiles(directory) {
    const output = [];
    for (const entry of await readdir(directory, { withFileTypes: true }).catch(error => error?.code === "ENOENT" ? [] : Promise.reject(error))) {
        const path = resolve(directory, entry.name);
        if (entry.isDirectory())
            output.push(...await manifestFiles(path));
        else if (entry.isFile() && entry.name === "capability.json")
            output.push(path);
    }
    return output;
}
/** AX-TOOL-CAP-003 */
export async function loadValidatedCapabilityManifests(workspace, approvedEntries) {
    if (typeof workspace !== "string" || !isAbsolute(workspace) || !(approvedEntries instanceof Map))
        throw new TypeError("validated capability manifest inputs are invalid");
    const root = resolve(workspace), output = [], ids = new Set(), names = new Set();
    for (const path of (await manifestFiles(resolve(root, "validated"))).sort()) {
        const raw = JSON.parse(await readFile(path, "utf8"));
        exactObject(raw, TOP_LEVEL_KEYS, relative(root, path));
        if (raw.schema !== "axiom.validated-capability/v1" || raw.status !== "approved")
            throw new RangeError(`${relative(root, path)} schema or status is invalid`);
        const contractId = boundedText(raw.contractId, "contractId", 64), exportName = boundedText(raw.exportName, "exportName", 128);
        if (!/^AX-(?:[A-Z]+-)+\d+$/u.test(contractId) || !/^[A-Za-z_$][\w$]*$/u.test(exportName))
            throw new RangeError(`${relative(root, path)} identity is invalid`);
        if (approvedEntries.get(contractId) !== exportName)
            throw new RangeError(`${contractId} does not match the approved registry`);
        if (ids.has(contractId) || names.has(exportName))
            throw new RangeError(`${contractId} duplicates explicit capability identity`);
        ids.add(contractId);
        names.add(exportName);
        const workflow = boundedText(raw.workflow, "workflow", 16), boundary = boundedText(raw.boundary, "boundary", 32);
        if (!WORKFLOWS.has(workflow) || !BOUNDARIES.has(boundary) || !/^\d+\.\d+\.\d+$/u.test(raw.version))
            throw new RangeError(`${contractId} classification or version is invalid`);
        const capability = boundedText(raw.capability, "capability", 96);
        if (!/^[a-z][a-z0-9-]*$/u.test(capability))
            throw new RangeError(`${contractId} capability name is invalid`);
        const source = safeWorkspacePath(root, raw.source, "source"), facade = safeWorkspacePath(root, raw.facade, "facade");
        const sourceText = await readFile(source.path, "utf8"), facadeText = await readFile(facade.path, "utf8");
        if (!sourceText.includes(`/** ${contractId} */`) || !sourceText.includes(`function ${exportName}`))
            throw new RangeError(`${contractId} source contract is stale`);
        if (!facadeText.includes(exportName) || !facadeText.includes(raw.source.replace(/^src\//u, "../../src/")))
            throw new RangeError(`${contractId} facade export is stale`);
        const dependencies = stringArray(raw.dependencies, "dependencies", /^AX-(?:[A-Z]+-)+\d+$/u);
        for (const dependency of dependencies)
            if (dependency === contractId || !approvedEntries.has(dependency))
                throw new RangeError(`${contractId} has an unapproved or self dependency ${dependency}`);
        const compatibility = stringArray(raw.compatibility, "compatibility"), errors = stringArray(raw.errors, "errors");
        exactObject(raw.performance, ["class", "budget"], "performance");
        if (!PERFORMANCE_CLASSES.has(raw.performance.class))
            throw new RangeError(`${contractId} performance class is invalid`);
        const evidence = [];
        if (!Array.isArray(raw.evidence) || raw.evidence.length < 1 || raw.evidence.length > 256)
            throw new RangeError(`${contractId} requires bounded evidence`);
        for (const [index, item] of raw.evidence.entries()) {
            exactObject(item, ["path", "sha256"], `evidence[${index}]`);
            const evidencePath = safeWorkspacePath(root, item.path, `evidence[${index}].path`);
            if (!/^[a-f0-9]{64}$/u.test(item.sha256))
                throw new RangeError(`${contractId} evidence digest is invalid`);
            const digest = createHash("sha256").update(await readFile(evidencePath.path)).digest("hex");
            if (digest !== item.sha256)
                throw new RangeError(`${contractId} evidence is stale: ${evidencePath.normalized}`);
            evidence.push(Object.freeze({ path: evidencePath.normalized, sha256: digest }));
        }
        output.push(Object.freeze({
            contractId, exportName, version: raw.version, status: "approved", workflow, capability, boundary,
            manifestPath: relative(root, path).replaceAll("\\", "/"),
            source: source.normalized, facade: facade.normalized, signature: boundedText(raw.signature, "signature"),
            ownership: boundedText(raw.ownership, "ownership"), allocations: boundedText(raw.allocations, "allocations"),
            complexity: boundedText(raw.complexity, "complexity"), determinism: boundedText(raw.determinism, "determinism"),
            dependencies, compatibility, errors,
            performance: Object.freeze({ class: raw.performance.class, budget: boundedText(raw.performance.budget, "performance.budget") }),
            evidence: Object.freeze(evidence), deprecation: raw.deprecation
        }));
    }
    const explicit = new Map(output.map(record => [record.contractId, record]));
    const visiting = new Set(), visited = new Set();
    function visit(id) {
        if (visiting.has(id))
            throw new RangeError(`explicit capability dependency cycle includes ${id}`);
        if (visited.has(id))
            return;
        visiting.add(id);
        for (const dependency of explicit.get(id)?.dependencies ?? [])
            if (explicit.has(dependency))
                visit(dependency);
        visiting.delete(id);
        visited.add(id);
    }
    for (const id of explicit.keys())
        visit(id);
    return Object.freeze(output);
}
