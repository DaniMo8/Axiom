import assert from "node:assert/strict";
import test from "node:test";
import { createCapabilityGateAttemptLedger } from "./src/tooling/capability-gate-attempt-ledger.ts";

const {
  appendResult, beginAttempt, completeAttempt, createAttemptLedger, importLegacyAttempt,
  recoverAttempt, selectAttempt, verifyAttempt
} = createCapabilityGateAttemptLedger();

const h = (character) => character.repeat(64);
const bindings = (change = {}) => ({
  requestHash: h("1"), planHash: h("2"), publicationHash: h("3"),
  candidateHash: h("4"), dependencyHash: h("5"), policyHash: h("6"),
  invocationHash: h("7"), ...change
});
const pass = (id, gate, character = "a") => ({ attemptId: id, gate, status: "passed", receiptHash: h(character) });

function finished(ledger, sequence, inputBindings = bindings(), status = "passed") {
  ledger = beginAttempt(ledger, sequence, inputBindings, ["governance", "tests"]);
  const id = ledger.attempts.at(-1).attemptId;
  ledger = appendResult(ledger, id, pass(id, "tests"));
  ledger = appendResult(ledger, id, { ...pass(id, "governance", "b"), status });
  return completeAttempt(ledger, id);
}

test("creates append-only deterministic attempts and rejects stale sequences", () => {
  const a = beginAttempt(createAttemptLedger("AX-REQ-20260824-GATEATT01"), 1, bindings(), ["tests", "governance"]);
  const b = beginAttempt(createAttemptLedger("AX-REQ-20260824-GATEATT01"), 1, bindings(), ["governance", "tests"]);
  assert.equal(a.attempts[0].attemptId, b.attempts[0].attemptId);
  assert.throws(() => beginAttempt(a, 1, bindings(), ["tests"]), /stale/);
  assert(Object.isFrozen(a.attempts[0]));
});

test("retains failed attempts and selects the newest complete passing fresh attempt", () => {
  let ledger = finished(createAttemptLedger("AX-REQ-20260824-GATEATT01"), 1, bindings(), "failed");
  const failedId = ledger.attempts[0].attemptId;
  ledger = finished(ledger, 2);
  assert.equal(ledger.attempts[0].attemptId, failedId);
  assert.equal(ledger.attempts[0].status, "complete-failed");
  assert.equal(selectAttempt(ledger, bindings()).sequence, 2);
  assert.equal(selectAttempt(ledger, bindings(), { kind: "reviewed", attemptId: ledger.attempts[1].attemptId }).sequence, 2);
  assert.throws(() => selectAttempt(ledger, bindings(), { kind: "reviewed", attemptId: failedId }), /not complete/);
});

test("rejects stale, mixed, duplicate, incomplete, and tampered evidence", () => {
  let ledger = beginAttempt(createAttemptLedger("AX-REQ-20260824-GATEATT01"), 1, bindings(), ["tests"]);
  const id = ledger.attempts[0].attemptId;
  assert.throws(() => appendResult(ledger, id, pass("attempt-foreign", "tests")), /mixed/);
  assert.throws(() => completeAttempt(ledger, id), /incomplete/);
  ledger = appendResult(ledger, id, pass(id, "tests"));
  assert.throws(() => appendResult(ledger, id, pass(id, "tests")), /duplicate/);
  ledger = completeAttempt(ledger, id);
  assert.throws(() => selectAttempt(ledger, bindings({ candidateHash: h("8") })), /no complete/);
  const tampered = structuredClone(ledger.attempts[0]); tampered.results[0].receiptHash = h("f");
  assert.throws(() => verifyAttempt(tampered), /tampered/);
});

test("interruption recovery resumes only a fresh open attempt without replay", () => {
  let ledger = beginAttempt(createAttemptLedger("AX-REQ-20260824-GATEATT01"), 1, bindings(), ["governance", "tests"]);
  const id = ledger.attempts[0].attemptId;
  ledger = appendResult(ledger, id, pass(id, "governance"));
  assert.deepEqual(recoverAttempt(ledger, id, bindings()), { action: "resume", attemptId: id, completedGates: ["governance"] });
  assert.equal(recoverAttempt(ledger, id, bindings({ planHash: h("8") })).action, "reject-stale");
});

test("imports legacy receipts at read-only sequence zero", () => {
  const legacyId = importLegacyAttempt("AX-REQ-20260824-GATEATT01", bindings(), ["tests"], [
    { gate: "tests", status: "passed", receiptHash: h("a") }
  ]);
  assert.equal(legacyId.sequence, 0);
  assert.equal(legacyId.legacy, true);
  assert.equal(verifyAttempt(legacyId), true);
});

test("enforces hostile bounds", () => {
  assert.throws(() => createAttemptLedger("AX-REQ-20260824-GATEATT01", { maxAttempts: 257 }), /1\.\.256/);
  const excessiveGates = Array.from({ length: 17 }, (_, index) => `gate-${index}`);
  assert.throws(
    () => beginAttempt(createAttemptLedger("AX-REQ-20260824-GATEATT01"), 1, bindings(), excessiveGates),
    /1\.\.16/
  );
  let ledger = createAttemptLedger("AX-REQ-20260824-GATEATT01", { maxAttempts: 1 });
  ledger = beginAttempt(ledger, 1, bindings(), ["tests"]);
  assert.throws(() => beginAttempt(ledger, 2, bindings(), ["tests"]), /limit/);
});
