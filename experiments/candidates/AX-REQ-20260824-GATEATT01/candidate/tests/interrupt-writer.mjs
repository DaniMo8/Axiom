import { createCapabilityGateAttemptLedger } from "../src/tooling/capability-gate-attempt-ledger.ts";

const { persistAttempt } = createCapabilityGateAttemptLedger();
await persistAttempt(process.argv[2], JSON.parse(process.argv[3]));
