import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { createCapabilityGateAttemptLedger } from "../src/tooling/capability-gate-attempt-ledger.ts";

const {
  appendResult, beginAttempt, completeAttempt, createAttemptLedger,
  persistAttempt, readAttemptStore, recoverAttemptStore
} = createCapabilityGateAttemptLedger();

const h = (character) => character.repeat(64);
const bindings = {
  requestHash: h("1"), planHash: h("2"), publicationHash: h("3"),
  candidateHash: h("4"), dependencyHash: h("5"), policyHash: h("6"), invocationHash: h("7")
};
function attempt() {
  let ledger = beginAttempt(createAttemptLedger("AX-REQ-20260824-GATEATT01"), 1, bindings, ["tests"]);
  const id = ledger.attempts[0].attemptId;
  ledger = appendResult(ledger, id, { attemptId: id, gate: "tests", status: "passed", receiptHash: h("a") });
  return completeAttempt(ledger, id).attempts[0];
}

test("publishes a real file-backed attempt without mutable replacement", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "axiom-gate-attempt-"));
  context.after(() => rm(root, { recursive: true, force: true }));
  const value = attempt();
  await persistAttempt(root, value);
  assert.deepEqual((await readAttemptStore(root, value.requestId)).map((item) => item.attemptId), [value.attemptId]);
  await assert.rejects(persistAttempt(root, value), /already exists/);
});

test("recovers a process interruption after durable staging and before publication", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "axiom-gate-interrupt-"));
  context.after(() => rm(root, { recursive: true, force: true }));
  const value = attempt();
  const child = spawnSync(process.execPath, [fileURLToPath(new URL("./interrupt-writer.mjs", import.meta.url)), root, JSON.stringify(value)], {
    env: { ...process.env, AX_GATE_ATTEMPT_INTERRUPT_AFTER_WRITE: "1" }, encoding: "utf8"
  });
  assert.equal(child.status, 73);
  assert.deepEqual(await readAttemptStore(root, value.requestId), []);
  assert.deepEqual(await recoverAttemptStore(root, value.requestId), [value.attemptId]);
  assert.equal((await readAttemptStore(root, value.requestId))[0].contentHash, value.contentHash);
});

test("rejects tampered staged bytes without publishing them", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "axiom-gate-tamper-"));
  context.after(() => rm(root, { recursive: true, force: true }));
  const value = attempt();
  const child = spawnSync(process.execPath, [fileURLToPath(new URL("./interrupt-writer.mjs", import.meta.url)), root, JSON.stringify(value)], {
    env: { ...process.env, AX_GATE_ATTEMPT_INTERRUPT_AFTER_WRITE: "1" }, encoding: "utf8"
  });
  assert.equal(child.status, 73);
  const path = join(root, value.requestId, `.${value.attemptId}.staging`, "attempt.json");
  const stored = JSON.parse(await readFile(path, "utf8"));
  stored.results[0].receiptHash = h("f");
  await writeFile(path, JSON.stringify(stored), "utf8");
  await assert.rejects(recoverAttemptStore(root, value.requestId), /tampered/);
  assert.deepEqual(await readAttemptStore(root, value.requestId), []);
});
