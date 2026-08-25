import { performance } from "node:perf_hooks";
import { createRequirementLedger, projectRequirementGates, type CapabilityRequirement }
from "../src/project/project-capability-requirement-ledger.ts";

const records = Object.freeze(Array.from({ length: 4096 }, (_, index): CapabilityRequirement => Object.freeze({
    requirementId: `requirement:item-${String(index).padStart(4, "0")}`, originatingCommandId: "AX-WLD-068",
    targets: Object.freeze([Object.freeze({ kind: "entity" as const, id: `entity:item-${index}` })]),
    constraints: Object.freeze(["contract:AX-MEDIA-001"]), requestId: "AX-REQ-20260824-MEDPROJ01", required: true,
    fallback: Object.freeze({ approved: false, behavior: "Keep disabled.", limitations: Object.freeze(["Unavailable."]) }),
    status: "unresolved", retry: Object.freeze({ mode: "manual-review", consequential: true,
        reviewedBy: null, reviewedRevision: null })
})));
const ledger = createRequirementLedger(1, records);
for (let index = 0; index < 20; index++) projectRequirementGates(ledger);
const samples = [];
for (let index = 0; index < 100; index++) { const start = performance.now(); projectRequirementGates(ledger); samples.push(performance.now() - start); }
samples.sort((a, b) => a - b);
const result = { format: "AXCAPREQBENCH1", records: 4096, warmup: 20, samples: 100,
    medianMs: samples[49], p95Ms: samples[94], p99Ms: samples[98], maximumMs: samples[99], budgetP95Ms: 25,
    passed: samples[94]! <= 25 };
console.log(JSON.stringify(result));
if (!result.passed) process.exitCode = 1;
