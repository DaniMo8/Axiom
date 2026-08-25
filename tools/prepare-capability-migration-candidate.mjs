import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ids = [...new Set(process.argv.slice(2))].sort();
if (ids.length < 1 || ids.length > 12 || ids.some(id => !/^AX-(?:[A-Z]+-)+\d+$/u.test(id)))
    throw new RangeError("Provide one to twelve unique capability contract IDs");
const auditPath = join(root, "Documentation", "VALIDATED_CAPABILITY_MIGRATION_AUDIT.json");
const auditBytes = await readFile(auditPath), audit = JSON.parse(auditBytes.toString("utf8"));
if (audit.format !== "AXCAPMIGAUDIT2")
    throw new RangeError("Capability migration audit is stale");
const indexed = new Map(audit.records.map(record => [record.id, record]));
const selected = ids.map(id => indexed.get(id));
const slug = ids.join("_"), output = join(root, "Documentation", "CapabilityMigrationCandidates", `${slug}.json`);
if (selected.every(record => record?.classification === "explicit")) {
    const bytes = await readFile(output), packet = JSON.parse(bytes.toString("utf8"));
    const publication = JSON.parse(await readFile(join(root, "capability-migrations", slug, "publication.json"), "utf8"));
    if (packet.format !== "AXCAPMIGCAND1" || JSON.stringify(packet.batch.contractIds) !== JSON.stringify(ids)
        || publication.format !== "AXCAPMIGPUBLISH1" || JSON.stringify(publication.contractIds) !== JSON.stringify(ids))
        throw new RangeError("Published migration candidate replay authority is invalid");
    console.log(`${relative(root, output).replaceAll("\\", "/")} ${createHash("sha256").update(bytes).digest("hex")} published-replay`);
    process.exit(0);
}
if (selected.some(record => record === undefined || record.classification !== "legacy-inferred"
    || record.migration?.stage !== "discovered"))
    throw new RangeError("Every migration candidate must be a discovered legacy capability");
if (new Set(selected.map(record => record.source)).size !== 1)
    throw new RangeError("A migration review batch must contain one source module");
async function artifact(path, kind) {
    const bytes = await readFile(join(root, path));
    return { kind, path, sha256: createHash("sha256").update(bytes).digest("hex") };
}
const source = selected[0].source;
const packet = {
    format: "AXCAPMIGCAND1",
    catalogHash: audit.catalogHash,
    audit: { path: relative(root, auditPath).replaceAll("\\", "/"),
        sha256: createHash("sha256").update(auditBytes).digest("hex") },
    batch: { contractIds: ids, source },
    artifacts: [await artifact(source, "implementation"),
        ...await Promise.all([...new Set(selected.flatMap(record => record.tests))].sort().map(path => artifact(path, "candidate-test"))),
        ...await Promise.all([...new Set(selected.flatMap(record => record.specifications))].sort().map(path => artifact(path, "candidate-specification")))],
    capabilities: selected.map(record => ({
        contractId: record.id, exportName: record.name,
        provisional: { workflow: record.workflow, capability: record.capability },
        review: { version: null, workflow: null, capability: null, boundary: null, signature: null,
            ownership: null, allocations: null, complexity: null, determinism: null, dependencies: null,
            compatibility: null, errors: null, performance: null, deprecation: null,
            functionSpecificTests: null, applicableGates: null }
    }))
};
const bytes = Buffer.from(`${JSON.stringify(packet, null, 2)}\n`);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, bytes);
console.log(`${relative(root, output).replaceAll("\\", "/")} ${createHash("sha256").update(bytes).digest("hex")}`);
