import { performance } from "node:perf_hooks";
import { ACCESSIBILITY_DIMENSIONS, compileAccessibilityConformanceCorpus, type AccessibilityWorkflowEvidence }
    from "./accessibility-conformance-corpus-candidate.ts";

const corpus = Object.freeze(Array.from({ length: 512 }, (_, rank): AccessibilityWorkflowEvidence => Object.freeze({
    workflowId: `workflow-${rank.toString(36).padStart(3, "0")}`, name: `Workflow ${rank}`,
    cases: Object.freeze(ACCESSIBILITY_DIMENSIONS.map(dimension => Object.freeze({ dimension, status: "pass" as const,
        evidenceIds: Object.freeze([`tests/workflow-${rank}/${dimension}.json`]), explanation: null })))
})));
for (let rank = 0; rank < 5; rank++) compileAccessibilityConformanceCorpus(corpus);
const samples: number[] = [];
for (let rank = 0; rank < 25; rank++) {
    const started = performance.now(); compileAccessibilityConformanceCorpus(corpus); samples.push(performance.now() - started);
}
samples.sort((a, b) => a - b);
const p95 = samples[Math.ceil(samples.length * 0.95) - 1]!;
console.log(JSON.stringify({ schema: "axiom.accessibility-conformance-benchmark/1", workflows: 512,
    cases: 512 * ACCESSIBILITY_DIMENSIONS.length, runs: samples.length, p95Ms: p95, budgetMs: 25, pass: p95 <= 25 }, null, 2));
if (p95 > 25) process.exit(1);
