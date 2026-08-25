import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { loadValidatedCapabilityManifests } from "./validated-capability-manifest.mjs";
import { loadValidatedCapabilityEvidence } from "./validated-capability-evidence.mjs";
const root = process.cwd();
const registryPath = join(root, "Documentation", "APPROVED_FUNCTIONS.md");
const outputPath = join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json");
const importMapPath = join(root, "validated", "import-map.json");
async function sourceFiles(directory) {
    const output = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory())
            output.push(...await sourceFiles(path));
        else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".mjs")))
            output.push(path);
    }
    return output;
}
function workflowFor(path, name) {
    const value = `${path}/${name}`.toLowerCase();
    if (/game-data|localization|project|save|schema|catalog|table|persistence|canonical|digest|bundle/.test(value))
        return "data";
    if (/asset|gltf|glb|rig|material|texture|mesh|skin|animation-asset|probe/.test(value))
        return "asset";
    if (/scene|world|entity|terrain|environment|render|gpu|geometry|spatial|camera|light|particle|viewport|picking/.test(value))
        return "scene";
    return "game";
}
function capabilityFor(path) {
    const normalized = path.replaceAll("\\", "/");
    const parts = normalized.split("/");
    return parts[0] === "src" ? (parts[1] ?? "foundation") : "tooling";
}
const registry = await readFile(registryPath, "utf8");
const locations = new Map();
for (const path of [...await sourceFiles(join(root, "src")), ...await sourceFiles(join(root, "tools"))]) {
    const source = await readFile(path, "utf8");
    for (const match of source.matchAll(/\/\*\*\s+(AX-(?:[A-Z]+-)+\d+)\s+\*\/[\s\S]{0,240}?export\s+(?:async\s+)?function\s+(\w+)/gu)) {
        locations.set(match[1], relative(root, path).split(sep).join("/"));
    }
}
const records = new Map();
for (const match of registry.matchAll(/##\s+(AX-(?:[A-Z]+-)+\d+)\s+—\s+`(\w+)`[\s\S]*?\n- Status:\s+APPROVED(?:\s|$)/gu)) {
    records.set(match[1], { id: match[1], name: match[2] });
}
for (const match of registry.matchAll(/\|\s*(AX-(?:[A-Z]+-)+\d+)\s*\|\s*`(\w+)`\s*\|\s*APPROVED\s*\|/gu)) {
    records.set(match[1], { id: match[1], name: match[2] });
}
const workflows = { game: [], scene: [], asset: [], data: [] };
const approvedEntries = new Map([...records.values()].map(record => [record.id, record.name]));
const explicitRecords = await loadValidatedCapabilityManifests(root, approvedEntries);
const explicitEvidence = new Map((await loadValidatedCapabilityEvidence(root, explicitRecords))
    .map(record => [record.contractId, record]));
const explicit = new Map(explicitRecords.map(record => [record.contractId, record]));
for (const record of records.values()) {
    const source = locations.get(record.id) ?? "registry-only";
    const manifest = explicit.get(record.id), workflow = manifest?.workflow ?? workflowFor(source, record.name);
    workflows[workflow].push(manifest === undefined
        ? { ...record, capability: capabilityFor(source), source, classification: "legacy-inferred" }
        : {
            ...record, capability: manifest.capability, source: manifest.source, classification: "explicit", version: manifest.version,
            boundary: manifest.boundary, facade: manifest.facade, dependencies: manifest.dependencies,
            evidenceSchema: explicitEvidence.get(record.id)?.schema
        });
}
for (const values of Object.values(workflows)) {
    values.sort((left, right) => left.capability.localeCompare(right.capability)
        || left.name.localeCompare(right.name));
}
const catalog = JSON.stringify({
    schema: "axiom.validated-functions/v1",
    generatedFrom: ["Documentation/APPROVED_FUNCTIONS.md", "validated/**/capability.json"],
    explicitManifestCount: explicit.size,
    workflowOrder: ["game", "scene", "asset", "data"],
    counts: Object.fromEntries(Object.entries(workflows).map(([key, values]) => [key, values.length])),
    workflows
}, null, 2) + "\n";
const imports = {};
for (const record of [...explicit.values()].sort((left, right) => left.contractId.localeCompare(right.contractId)))
    imports[record.contractId] = { exportName: record.exportName, version: record.version, facade: record.facade };
const importMap = JSON.stringify({ format: "AXCAPIMPORT1", imports }, null, 2) + "\n";
if (process.argv.includes("--verify")) {
    const current = await readFile(outputPath, "utf8").catch(() => "");
    if (current !== catalog)
        throw new Error("Validated-function catalog is stale. Run npm run catalog:validated.");
    const currentImportMap = await readFile(importMapPath, "utf8").catch(() => "");
    if (currentImportMap !== importMap)
        throw new Error("Validated import map is stale. Run npm run catalog:validated.");
    console.log(`Validated-function catalog verified (${records.size} functions).`);
}
else {
    await writeFile(outputPath, catalog, "utf8");
    await writeFile(importMapPath, importMap, "utf8");
    console.log(`Validated-function catalog built (${records.size} functions).`);
}
