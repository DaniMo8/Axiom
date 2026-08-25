import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const experimentRoot = join(root, "experiments");
const manifestPath = join(experimentRoot, "classification.json");
function invariant(condition, message) {
    if (!condition)
        throw new Error(message);
}
function posix(path) {
    return path.split(sep).join("/");
}
async function filesBelow(directory) {
    const result = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory())
            result.push(...await filesBelow(path));
        else if (entry.isFile())
            result.push(path);
    }
    return result;
}
function experimentReferences(text) {
    const found = new Set();
    const expression = /(?:\.\.\/|\.\/)?experiments\/([A-Za-z0-9_./-]+\.(?:ts|mjs|js|json|html))(?=$|[^A-Za-z0-9])/g;
    for (const match of text.matchAll(expression))
        found.add(match[1]);
    return found;
}
async function main() {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    invariant(manifest.schemaVersion === 1, "Unsupported experiment classification schema.");
    const requiredCategories = ["active-benchmark", "test-oracle", "browser-fixture", "rejected-candidate", "retired-evidence"];
    invariant(Array.isArray(manifest.precedence)
        && manifest.precedence.length === requiredCategories.length
        && requiredCategories
            .every(category => manifest.precedence.includes(category)), "Classification precedence must name the five governed classes exactly once.");
    for (const category of requiredCategories)
        invariant(manifest.categories?.[category], `Missing category ${category}.`);
    const packageDocument = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
    const packageText = Object.entries(packageDocument.scripts ?? {})
        .filter(([name]) => name.startsWith("experiment:"))
        .map(([, command]) => command)
        .join("\n");
    const benchmarkRefs = experimentReferences(packageText);
    const testFiles = (await filesBelow(join(root, "tests"))).filter(path => /\.test\.(?:ts|mjs)$/.test(path));
    const oracleRefs = new Set();
    for (const path of testFiles) {
        for (const ref of experimentReferences(await readFile(path, "utf8")))
            oracleRefs.add(ref);
    }
    const allFiles = await filesBelow(experimentRoot);
    const controls = new Set(manifest.controlFiles);
    const explicit = manifest.explicitClassifications ?? {};
    const classified = new Map(requiredCategories.map(category => [category, []]));
    const present = new Set(allFiles.map(path => posix(relative(experimentRoot, path))));
    const unclassified = [];
    for (const path of allFiles) {
        const rel = posix(relative(experimentRoot, path));
        if (controls.has(rel))
            continue;
        if (rel.startsWith(manifest.candidatePolicy.workingPrefix)) {
            const requestId = rel.slice(manifest.candidatePolicy.workingPrefix.length).split("/")[0];
            invariant(/^(?:cap-[a-z0-9][a-z0-9-]*|AX-REQ-\d{8}-[A-Z0-9]{4,16})$/.test(requestId), `Working candidate lacks a request-ID directory: ${rel}`);
            continue;
        }
        let category = explicit[rel]?.category;
        if (category) {
            invariant(requiredCategories.includes(category), `Explicit classification for ${rel} has unknown category ${category}.`);
            invariant(typeof explicit[rel]
                .reason === "string" && explicit[rel].reason.trim().length >= 20, `Explicit classification for ${rel} needs a durable reason.`);
        }
        else if (rel.startsWith("rejected/"))
            category = "rejected-candidate";
        else if ([".html", ".js"].includes(extname(rel)))
            category = "browser-fixture";
        else if (benchmarkRefs.has(rel))
            category = "active-benchmark";
        else if (oracleRefs.has(rel))
            category = "test-oracle";
        else if (rel.startsWith("frozen/"))
            category = "retired-evidence";
        if (!category)
            unclassified.push(rel);
        else
            classified.get(category).push(rel);
    }
    for (const rel of Object.keys(explicit))
        invariant(present.has(rel), `Explicit classification points to a missing file: ${rel}`);
    for (const ref of [...benchmarkRefs, ...oracleRefs]) {
        invariant(present.has(ref), `Experiment reference does not exist: ${ref}`);
    }
    for (const ref of benchmarkRefs)
        invariant(extname(ref) === ".ts", `Active benchmark must be TypeScript: ${ref}`);
    invariant(unclassified.length === 0, `Unclassified experiment evidence:\n${unclassified.map(value => `- ${value}`).join("\n")}`);
    const retired = classified.get("retired-evidence");
    for (const rel of retired) {
        invariant(!benchmarkRefs.has(rel) && !oracleRefs.has(rel), `Retired evidence is still live: ${rel}`);
    }
    const productionFiles = (await filesBelow(join(root, "src"))).filter(path => /\.(?:ts|js)$/.test(path));
    for (const path of productionFiles) {
        invariant(experimentReferences(await readFile(path,
        "utf8")).size === 0, `Production source imports experiment evidence: ${posix(relative(root, path))}`);
    }
    const summary = Object.fromEntries(requiredCategories.map(category => [category, classified.get(category).length]));
    console.log(`Experiment evidence verified: ${JSON.stringify(summary)}`);
}
main().catch(error => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
