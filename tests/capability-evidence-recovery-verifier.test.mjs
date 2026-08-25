import assert from "node:assert/strict";
import test from "node:test";
import { verifyCapabilityEvidenceRecovery }
  from "../experiments/recovery-authority-verifier/verify-capability-evidence-recovery.mjs";

const input = "experiments/recovery-authority-verifier/formatter-incident-input.json";

test("verifies the canonical recovery authority without granting eligibility", async () => {
  const receipt = await verifyCapabilityEvidenceRecovery(process.cwd(), input);
  assert.equal(receipt.result.artifactCount, 15);
  assert.equal(receipt.result.eligible, false);
  assert.equal(receipt.result.reviewVerified, false);
  assert(receipt.result.affectedConsumers.length > 0);
  assert.match(receipt.resultSha256, /^[0-9a-f]{64}$/u);
});

test("rejects hostile audit mutation without writing authority", async () => {
  const original = await import("node:fs/promises").then(({ readFile }) => readFile);
  const reader = async (path) => {
    const bytes = await original(path);
    if (!path.endsWith("2026-08-24-formatter.json")) return bytes;
    const value = JSON.parse(bytes.toString("utf8"));
    value.eligibility = "eligible";
    return Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
  };
  await assert.rejects(verifyCapabilityEvidenceRecovery(process.cwd(), input, reader), /audit binding/);
});

test("rejects substituted tool, current, and recovered artifact bytes", async () => {
  const { readFile } = await import("node:fs/promises");
  const targets = [
    "tools\\search-explicit-capability-evidence.mjs",
    "src\\assets\\asset-package-rights-evidence.ts",
    "publication\\runtime.ts"
  ];
  for (const target of targets) {
    const reader = async (path) => {
      const bytes = await readFile(path);
      return path.endsWith(target) ? Buffer.concat([bytes, Buffer.from("hostile")]) : bytes;
    };
    await assert.rejects(verifyCapabilityEvidenceRecovery(process.cwd(), input, reader), /stale/);
  }
});

test("rejects a hostile expected corpus before trusting audit-derived rows", async () => {
  const { readFile } = await import("node:fs/promises");
  const reader = async (path) => {
    const bytes = await readFile(path);
    if (!path.endsWith("formatter-incident-input.json")) return bytes;
    const value = JSON.parse(bytes.toString("utf8"));
    value.artifactPaths[0] = "src/foreign.ts";
    return Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
  };
  await assert.rejects(verifyCapabilityEvidenceRecovery(process.cwd(), input, reader), /corpus/);
});
