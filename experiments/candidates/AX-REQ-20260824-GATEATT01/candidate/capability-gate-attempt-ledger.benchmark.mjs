import { performance } from "node:perf_hooks";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createCapabilityGateAttemptLedger } from "./src/tooling/capability-gate-attempt-ledger.ts";

const { appendResult, beginAttempt, completeAttempt, createAttemptLedger, selectAttempt }
  = createCapabilityGateAttemptLedger();

const h = (character) => character.repeat(64);
const bindings = {
  requestHash: h("1"), planHash: h("2"), publicationHash: h("3"),
  candidateHash: h("4"), dependencyHash: h("5"), policyHash: h("6"), invocationHash: h("7")
};
let ledger = createAttemptLedger("AX-REQ-20260824-GATEATT01");
for (let sequence = 1; sequence <= 256; sequence += 1) {
  ledger = beginAttempt(ledger, sequence, bindings, ["tests"]);
  const attemptId = ledger.attempts.at(-1).attemptId;
  ledger = appendResult(ledger, attemptId, { attemptId, gate: "tests", status: "passed", receiptHash: h("a") });
  ledger = completeAttempt(ledger, attemptId);
}
const samples = [];
for (let index = 0; index < 200; index += 1) {
  const start = performance.now();
  selectAttempt(ledger, bindings);
  samples.push(performance.now() - start);
}
samples.sort((a, b) => a - b);
const p95Ms = samples[Math.ceil(samples.length * 0.95) - 1];
const fileHash = async (url) => createHash("sha256").update(await readFile(url)).digest("hex");
const evidence = {
  format: "AXGATEATTPERF1", attempts: 256, samples: samples.length, p95Ms, budgetMs: 25, passed: p95Ms <= 25,
  bindingHashes: {
    candidateHash: await fileHash(new URL("./src/tooling/capability-gate-attempt-ledger.ts", import.meta.url)),
    benchmarkHash: await fileHash(new URL(import.meta.url)),
    requestHash: await fileHash(new URL("../../../../capability-requests/AX-REQ-20260824-GATEATT01/request.json", import.meta.url)),
    contractHash: await fileHash(new URL("../evidence/contract.md", import.meta.url)),
    invocationHash: createHash("sha256").update("node capability-gate-attempt-ledger.benchmark.mjs|attempts=256|samples=200").digest("hex")
  }
};
console.log(JSON.stringify(evidence, null, 2));
if (!evidence.passed) process.exitCode = 1;
