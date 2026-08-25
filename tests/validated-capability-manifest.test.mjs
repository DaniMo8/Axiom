import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadValidatedCapabilityManifests } from "../tools/validated-capability-manifest.mjs";
async function fixture() {
    const root = await mkdtemp(join(tmpdir(), "axiom-capability-"));
    await mkdir(join(root, "src"), { recursive: true });
    await mkdir(join(root, "tests"), { recursive: true });
    await mkdir(join(root, "validated", "facades"), { recursive: true });
    const source = "/** AX-TST-001 */\nexport function exampleCapability() { return 1; }\n";
    const evidence = "contract evidence\n";
    await writeFile(join(root, "src", "example.ts"), source);
    await writeFile(join(root, "tests", "example.test.ts"), evidence);
    await writeFile(join(root, "validated", "facades", "game.mjs"), "export { exampleCapability } from \"../../src/example.ts\";\n");
    return {
        root,
        sourceHash: createHash("sha256").update(source).digest("hex"),
        evidenceHash: createHash("sha256").update(evidence).digest("hex")
    };
}
function manifest(sourceHash, evidenceHash, overrides = {}) {
    return {
        schema: "axiom.validated-capability/v1", contractId: "AX-TST-001", exportName: "exampleCapability", version: "1.0.0",
        status: "approved", workflow: "game", capability: "example", boundary: "query", source: "src/example.ts",
        facade: "validated/facades/game.mjs", signature: "exampleCapability(): number", ownership: "No retained inputs.",
        allocations: "No allocation.", complexity: "O(1).", determinism: "Always returns one.", dependencies: [],
        compatibility: ["AXIOM_API_1"], errors: [], performance: { class: "not-sensitive", budget: "One bounded operation." },
        evidence: [
            { path: "src/example.ts", sha256: sourceHash },
            { path: "tests/example.test.ts", sha256: evidenceHash }
        ],
        deprecation: null,
        ...overrides
    };
}
async function publish(root, record, id = "AX-TST-001") {
    const directory = join(root, "validated", "game", "example", id);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "capability.json"), `${JSON.stringify(record, null, 2)}\n`);
}
test("TOOL-CAP-003 loads a fresh explicit manifest as immutable authority", async () => {
    const item = await fixture();
    try {
        await publish(item.root, manifest(item.sourceHash, item.evidenceHash));
        const records = await loadValidatedCapabilityManifests(item.root, new Map([["AX-TST-001", "exampleCapability"]]));
        assert.equal(records.length, 1);
        assert.equal(records[0].workflow, "game");
        assert.ok(Object.isFrozen(records));
        assert.ok(Object.isFrozen(records[0].evidence));
    }
    finally {
        await rm(item.root, { recursive: true, force: true });
    }
});
test("TOOL-CAP-003 rejects stale evidence, unapproved dependencies and schema drift", async () => {
    const item = await fixture();
    try {
        const approved = new Map([["AX-TST-001", "exampleCapability"]]);
        await publish(item.root, manifest("0".repeat(64), item.evidenceHash));
        await assert.rejects(() => loadValidatedCapabilityManifests(item.root, approved), /evidence is stale/);
        await publish(item.root, manifest(item.sourceHash, item.evidenceHash, { dependencies: ["AX-NOT-001"] }));
        await assert.rejects(() => loadValidatedCapabilityManifests(item.root, approved), /unapproved/);
        const drift = manifest(item.sourceHash, item.evidenceHash);
        drift.unknown = true;
        await publish(item.root, drift);
        await assert.rejects(() => loadValidatedCapabilityManifests(item.root, approved), /fields are not canonical/);
    }
    finally {
        await rm(item.root, { recursive: true, force: true });
    }
});
