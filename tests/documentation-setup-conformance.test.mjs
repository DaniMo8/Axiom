import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const setupFiles = [
  "AGENTS.md",
  "Documentation/CREATING_A_GAME_WITH_AXIOM.md",
  "Documentation/VALIDATED_FUNCTION_WORKFLOW.md",
  "Documentation/HOW_TO_USE_AXIOM.md",
  "Documentation/ARCHITECTURE.md",
  "Documentation/PROJECT_SPECIFICATION.md",
];

const requiredLocalFiles = [
  "Documentation/VALIDATED_FUNCTION_CATALOG.json",
  "Documentation/APPROVED_FUNCTIONS.md",
  "Documentation/DOMAIN_OWNERSHIP_MATRIX.md",
  "Documentation/ASSET_WORKSPACE_SPECIFICATION.md",
  "Documentation/CAPABILITY_REQUEST_SPECIFICATION.md",
  "Documentation/AXIOM_BLENDER_BRIDGE_SPECIFICATION.md",
  "Documentation/GAMEPLAY_DATA_DOMAIN_SPECIFICATIONS.md",
  "Documentation/ACCESSIBILITY_CERTIFICATION.json",
  "Research/AGENT_CAPABILITY_CONTRIBUTION_RESEARCH_2026-08-23.md",
  "OPEN_ENGINE.cmd",
  "axiom-standalone.html",
];

async function readSetup() {
  return new Map(await Promise.all(setupFiles.map(async path => [path, await readFile(path, "utf8")])));
}

test("agent setup references existing files and npm commands", async () => {
  const [documents, packageJson] = await Promise.all([readSetup(), readFile("package.json", "utf8").then(JSON.parse)]);
  for (const path of requiredLocalFiles) await assert.doesNotReject(readFile(path), `missing setup reference: ${path}`);

  const scripts = packageJson.scripts ?? {};
  for (const [path, text] of documents) {
    for (const match of text.matchAll(/npm run ([a-z0-9:-]+)/gi)) {
      assert.ok(Object.hasOwn(scripts, match[1]), `${path} references missing npm script ${match[1]}`);
    }
  }
});

test("setup uses four domains and v2 portable authority consistently", async () => {
  const documents = await readSetup();
  for (const [path, text] of documents) {
    for (const domain of ["Game", "Scene", "Asset", "Data"]) {
      assert.match(text, new RegExp(`\\b${domain}\\b`), `${path} omits ${domain}`);
    }
  }

  const agents = documents.get("AGENTS.md");
  const create = documents.get("Documentation/CREATING_A_GAME_WITH_AXIOM.md");
  const use = documents.get("Documentation/HOW_TO_USE_AXIOM.md");
  assert.match(agents, /\.axiom2[^\n]*only writable portable Project authority/);
  assert.match(create, /Save, autosave, checkpoint, and recovery publish `\.axiom2` only/);
  assert.match(use, /Open accepts portable `\.axiom2` projects/);
  assert.doesNotMatch(create, /use the existing portable `\.axiom` bundle as the durable container/);
  assert.doesNotMatch(use, /Open accepts portable `\.axiom` projects/);
  assert.doesNotMatch(use, /Use the World, Assets, Game, and Data rail/);
});

test("setup cannot authorize catalog mutation, unapproved code, or automatic retry", async () => {
  const documents = await readSetup();
  const agents = documents.get("AGENTS.md");
  const workflow = documents.get("Documentation/VALIDATED_FUNCTION_WORKFLOW.md");
  const create = documents.get("Documentation/CREATING_A_GAME_WITH_AXIOM.md");

  assert.match(agents, /catalog:validated:verify/);
  assert.doesNotMatch(agents, /Run `npm run catalog:validated`/);
  assert.match(agents, /Production may import only functions marked `APPROVED`/);
  assert.match(workflow, /never run it to make a mismatch disappear/);
  assert.match(create, /Never auto-retry after approval or adoption/);
  assert.match(workflow, /never trigger an automatic retry/);
  assert.match(create, /candidate paths and candidate bytes are never serialized/i);
});
