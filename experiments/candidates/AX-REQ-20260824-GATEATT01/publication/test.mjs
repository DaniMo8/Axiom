import assert from "node:assert/strict";
import test from "node:test";
import { createCapabilityGateAttemptLedger } from "../src/tooling/capability-gate-attempt-ledger.ts";

const h = (character) => character.repeat(64);
const bindings = {
  requestHash: h("1"), planHash: h("2"), publicationHash: h("3"),
  candidateHash: h("4"), dependencyHash: h("5"), policyHash: h("6"), invocationHash: h("7")
};

test("relocated approved factory owns the bounded append-only ledger", () => {
  const capability = createCapabilityGateAttemptLedger();
  let ledger = capability.createAttemptLedger("AX-REQ-20260824-GATEATT01");
  ledger = capability.beginAttempt(ledger, 1, bindings, ["tests"]);
  const attemptId = ledger.attempts[0].attemptId;
  ledger = capability.appendResult(ledger, attemptId, {
    attemptId, gate: "tests", status: "passed", receiptHash: h("a")
  });
  ledger = capability.completeAttempt(ledger, attemptId);
  assert.equal(capability.selectAttempt(ledger, bindings).attemptId, attemptId);
  assert(Object.isFrozen(capability));
});
