import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
async function files(directory, extensions) {
    const output = [];
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory())
            output.push(...await files(path, extensions));
        else if (entry.isFile() && extensions.has(extname(entry.name)))
            output.push(path);
    }
    return output;
}
const catalog
= JSON.parse(await readFile(join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), "utf8")), tests = await files(join(root, "tests"),
new Set([".ts", ".mjs"])), docs = await files(join(root, "Documentation"), new Set([".md"])), testText = await Promise.all(tests.map(async (path) =>
[path, await readFile(path, "utf8")])), docText = await Promise.all(docs.map(async (path) => [path, await readFile(path, "utf8")])), records = [];
function mentionsContract(text, id, name) {
    if (text.includes(id) || text.includes(name))
        return true;
    const match = /^(AX-(?:[A-Z]+-)+)(\d+)$/u.exec(id);
    if (match === null)
        return false;
    const value = Number(match[2]), ranges = text.matchAll(new RegExp(`${match[1]}(\\d+)[–-](\\d+)`, "gu"));
    for (const range of ranges)
        if (value >= Number(range[1]) && value <= Number(range[2]))
            return true;
    return false;
}
for (const [workflow, values] of Object.entries(catalog.workflows))
    for (const value of values) {
        const sourcePath = join(root, value.source), sourceBytes
        = await readFile(sourcePath), token = value.id, evidenceTests = testText.filter(([, text]) => mentionsContract(text, token, value.name))
            .map(([path]) => relative(root, path).replaceAll("\\",
            "/")), specifications = docText.filter(([, text]) => text.includes(token)).map(([path]) => relative(root, path).replaceAll("\\", "/"));
        const discoveryCandidate = evidenceTests.length > 0 && specifications.length > 0;
        records.push({ id: value.id, name: value.name, workflow, capability: value.capability, classification: value.classification,
            source: value.source, sourceSha256: createHash("sha256").update(sourceBytes).digest("hex"), tests: evidenceTests,
            specifications, migration: value.classification === "explicit"
                ? { stage: value.evidenceSchema === "axiom.validated-capability-evidence/v2"
                        ? "published" : "published-v1-grandfathered", discoveryCandidate: true }
                : { stage: discoveryCandidate ? "discovered" : "needs-test-or-specification", discoveryCandidate } });
    }
records.sort((left, right) => left.id.localeCompare(right.id));
const report = { format: "AXCAPMIGAUDIT2", catalogHash: createHash("sha256").update(JSON.stringify(catalog)).digest("hex"),
    capabilityCount: records.length, explicitCount: records.filter(value => value.classification === "explicit").length,
    discoveryCandidateCount: records.filter(value => value.migration.discoveryCandidate).length,
    contractReviewedCount: records.filter(value => ["contract-reviewed", "gate-verified", "independently-approved", "published",
        "published-v1-grandfathered"]
        .includes(value.migration.stage)).length,
    gateVerifiedCount: records.filter(value => ["gate-verified", "independently-approved", "published"]
        .includes(value.migration.stage)).length,
    independentlyApprovedCount: records.filter(value => ["independently-approved", "published"]
        .includes(value.migration.stage)).length,
    publishedCount: records.filter(value => ["published", "published-v1-grandfathered"].includes(value.migration.stage)).length,
    publishedV2Count: records.filter(value => value.migration.stage === "published").length,
    grandfatheredV1Count: records.filter(value => value.migration.stage === "published-v1-grandfathered").length,
    missingTestCount: records.filter(value => value.tests.length === 0).length,
    missingSpecificationCount: records.filter(value => value.specifications.length === 0).length, records };
await writeFile(join(root, "Documentation", "VALIDATED_CAPABILITY_MIGRATION_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(`Capability migration audit: ${report.discoveryCandidateCount}/${report.capabilityCount} discovery candidates; `
    + `${report.missingTestCount} missing test IDs; ${report.missingSpecificationCount} missing specification IDs.`);
