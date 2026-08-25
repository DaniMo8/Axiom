import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import ts from "typescript";

const target = "Documentation/CapabilityEvidenceRecovery/2026-08-24-formatter-assertions.json";
const templatePath = "Documentation/CapabilityEvidenceRecovery/2026-08-24-formatter-assertion-template.json";
const generatorPath = "tools/build-formatter-assertion-map.mjs";
const subjects = [
    ["AX-ADB-068", "validated/asset/rig-validation/AX-ADB-068/capability.json", "tests/rig-validation.test.ts"],
    ["AX-ADB-069", "validated/asset/rig-validation/AX-ADB-069/capability.json", "tests/rig-validation.test.ts"],
    ...Array.from({ length: 8 }, (_, index) => { const id = `AX-AST-${119 + index}`;
        return [id, `validated/asset/validation-evidence/${id}/capability.json`, "tests/asset-validation-evidence.test.ts"]; }),
    ["AX-AST-135", "validated/asset/package-rights/AX-AST-135/capability.json", "tests/asset-package-rights-evidence.test.ts"],
    ["AX-AST-136", "validated/asset/package-rights/AX-AST-136/capability.json", "tests/asset-package-rights-evidence.test.ts"],
    ["AX-AST-143", "validated/asset/typed-scene-placement/AX-AST-143/capability.json", "tests/typed-asset-placement.test.mjs"],
    ["AX-SEL-001", "validated/scene/selection/AX-SEL-001/capability.json", "tests/stable-scene-selection.test.ts"],
    ["AX-WLD-068", "validated/scene/media-emitter-placement/AX-WLD-068/capability.json", "tests/world-media-emitter-placement.test.mjs"]
];
const isolation = new Map([
    ["src/assets/rig-validation.ts", "tests/rig-validation-isolation.test.mjs"],
    ["src/assets/asset-validation-evidence.ts", "tests/asset-validation-evidence-isolation.test.mjs"],
    ["src/assets/asset-package-rights-evidence.ts", "tests/asset-package-rights-isolation.test.mjs"],
    ["src/assets/typed-asset-placement.ts", "tests/typed-asset-placement-isolation.test.mjs"],
    ["src/interaction/stable-scene-selection.ts", "tests/stable-scene-selection-isolation.test.mjs"],
    ["src/world/world-media-emitter-placement.ts", "tests/world-media-emitter-placement-isolation.test.mjs"]
]);
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const allowedGates = new Set(["contract", "performance", "determinism", "failureRollback", "governance",
    "playIsolation", "standalone", "compatibility", "accessibility", "securityLicense"]);
const exactKeys = (value, keys, label) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new TypeError(`${label} has an invalid structure`);
};
const validateGates = (gates, label, scope) => {
    if (!Array.isArray(gates) || gates.length === 0 || gates.some(gate => !allowedGates.has(gate)))
        throw new TypeError(`${label} has an invalid gate`);
    if (new Set(gates).size !== gates.length) throw new Error(`${label} has duplicate gates`);
    if (scope === "function" && gates.includes("compatibility"))
        throw new Error(`${label} cannot claim function-level compatibility`);
    if (scope === "module" && (gates.length !== 2 || !gates.includes("compatibility") || !gates.includes("playIsolation")))
        throw new Error(`${label} module gates must be exactly compatibility and playIsolation`);
};
const testRows = async path => {
    const text = await readFile(path, "utf8"), rows = [];
    for (const match of text.matchAll(/^test\("([^"]+)"/gmu))
        rows.push({ name: match[1], line: text.slice(0, match.index).split("\n").length });
    const names = rows.map(row => row.name);
    if (new Set(names).size !== names.length) throw new Error(`${path} has duplicate test names`);
    return { hash: sha(text), rows };
};
const declarationHash = async (sourcePath, exportName) => {
    const text = await readFile(sourcePath, "utf8");
    const source = ts.createSourceFile(sourcePath, text, ts.ScriptTarget.ESNext, true, ts.ScriptKind.TS);
    const statement = source.statements.find(value => value.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)
        && value.name?.getText(source) === exportName);
    if (statement === undefined) throw new Error(`Missing export ${exportName}`);
    return sha(ts.createPrinter({ removeComments: false }).printNode(ts.EmitHint.Unspecified, statement, source));
};
const templateBytes = await readFile(templatePath), generatorBytes = await readFile(generatorPath);
const template = JSON.parse(templateBytes);
if (!templateBytes.equals(Buffer.from(`${JSON.stringify(template, null, 2)}\n`)))
    throw new TypeError("formatter assertion template bytes are not canonical JSON");
if (template.format !== "AXCAPASSERTTEMPLATE1" || !Array.isArray(template.capabilities)
    || !Array.isArray(template.moduleAssertions)) throw new TypeError("formatter assertion template is invalid");
exactKeys(template, ["format", "gateDimensions", "capabilities", "moduleAssertions"], "formatter assertion template");
exactKeys(template.gateDimensions, ["securityLicense", "compatibility", "accessibility"], "gateDimensions");
exactKeys(template.gateDimensions.securityLicense, ["security", "license"], "securityLicense gate dimension");
exactKeys(template.gateDimensions.securityLicense.security, ["applicability"], "security gate applicability");
exactKeys(template.gateDimensions.securityLicense.license, ["applicableContractIds", "applicability"], "license gate applicability");
exactKeys(template.gateDimensions.compatibility, ["applicability"], "compatibility gate dimension");
exactKeys(template.gateDimensions.accessibility, ["applicability"], "accessibility gate dimension");
for (const [label, dimension] of [["security", template.gateDimensions.securityLicense.security],
    ["license", template.gateDimensions.securityLicense.license],
    ["compatibility", template.gateDimensions.compatibility], ["accessibility", template.gateDimensions.accessibility]])
    if (typeof dimension.applicability !== "string" || dimension.applicability.length === 0)
        throw new TypeError(`gateDimensions.${label}.applicability must be a non-empty string`);
const licenseContracts = template.gateDimensions.securityLicense.license.applicableContractIds;
if (!Array.isArray(licenseContracts) || new Set(licenseContracts).size !== licenseContracts.length
    || [...licenseContracts].sort().join("|") !== "AX-AST-135|AX-AST-136")
    throw new Error("securityLicense license applicability must be exactly AX-AST-135 and AX-AST-136");
const descriptors = new Map();
for (const capability of template.capabilities) {
    if (descriptors.has(capability.contractId)) throw new Error(`duplicate template contract: ${capability.contractId}`);
    if (!Array.isArray(capability.assertions) || capability.assertions.length === 0)
        throw new Error(`${capability.contractId} lacks curated assertions`);
    const names = capability.assertions.map(assertion => assertion.testName);
    if (names.some(name => typeof name !== "string" || name.length === 0))
        throw new Error(`${capability.contractId} has an assertion missing a test name`);
    if (new Set(names).size !== names.length) throw new Error(`${capability.contractId} has duplicate assertion test names`);
    for (const assertion of capability.assertions)
        validateGates(assertion.gates, `${capability.contractId} ${assertion.testName}`, "function");
    descriptors.set(capability.contractId, capability.assertions);
}
const subjectIds = subjects.map(([contractId]) => contractId);
if (template.capabilities.some(row => !subjectIds.includes(row.contractId))
    || subjectIds.some(contractId => !descriptors.has(contractId)))
    throw new Error("formatter assertion template and subject contracts differ");
const capabilities = [], bySource = new Map();
for (const [contractId, manifestPath, testPath] of subjects) {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")), test = await testRows(testPath);
    const declarationSha256 = await declarationHash(manifest.source, manifest.exportName);
    const selected = descriptors.get(contractId).map(descriptor => {
        const row = test.rows.find(candidate => candidate.name === descriptor.testName);
        if (row === undefined) throw new Error(`${contractId} curated test is missing: ${descriptor.testName}`);
        return { ...row, gates: descriptor.gates };
    });
    capabilities.push({ contractId, assertions: selected.map((row, index) => ({ scope: "function",
        assertionId: `${contractId}-FUNCTION-${String(index + 1).padStart(3, "0")}`, declarationSha256, testPath,
        testSha256: test.hash, testName: row.name, locator: `line:${row.line}`, gates: row.gates })) });
    const consumers = bySource.get(manifest.source) ?? [];
    consumers.push(contractId); bySource.set(manifest.source, consumers);
}
const moduleDescriptors = new Map();
for (const descriptor of template.moduleAssertions) {
    if (moduleDescriptors.has(descriptor.modulePath)) throw new Error(`duplicate module descriptor: ${descriptor.modulePath}`);
    if (typeof descriptor.testName !== "string" || descriptor.testName.length === 0)
        throw new Error(`${descriptor.modulePath} has a module assertion missing a test name`);
    validateGates(descriptor.gates, descriptor.modulePath, "module");
    moduleDescriptors.set(descriptor.modulePath, descriptor);
}
const moduleAssertions = [];
for (const [modulePath, contractIds] of [...bySource].sort(([left], [right]) => left.localeCompare(right))) {
    const descriptor = moduleDescriptors.get(modulePath);
    if (descriptor === undefined) throw new Error(`${modulePath} lacks a module assertion descriptor`);
    const testPath = isolation.get(modulePath), test = await testRows(testPath);
    const row = test.rows.find(candidate => candidate.name === descriptor.testName);
    if (row === undefined) throw new Error(`${modulePath} curated module test is missing: ${descriptor.testName}`);
    moduleAssertions.push({ scope: "module", assertionId: `${contractIds.join("_")}-MODULE-ISOLATION`, modulePath,
        declarationSha256: sha(await readFile(modulePath)), testPath, testSha256: test.hash, testName: row.name,
        locator: `line:${row.line}`, gates: descriptor.gates, contractIds: [...contractIds].sort() });
}
if (moduleDescriptors.size !== moduleAssertions.length) throw new Error("formatter assertion template has an unknown module descriptor");
const body = { format: "AXCAPASSERTMAP1", status: "review-pending", authority: {
    template: { path: templatePath, sha256: sha(templateBytes) }, generator: { path: generatorPath, sha256: sha(generatorBytes) }
}, gateDimensions: template.gateDimensions, capabilities, moduleAssertions, globalAssertions: [],
waivers: [{ scope: "waiver", gate: "accessibility", status: "waiver-required",
    subject: "all-headless-affected-capabilities", receipt: null }], review: null };
await writeFile(target, `${JSON.stringify(body, null, 2)}\n`);
