import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const worker = fileURLToPath(new URL("./benchmark-worker.mjs", import.meta.url)); const samples = [];
for (let i = 0; i < 30; i++) {
  samples.push(JSON.parse(execFileSync(process.execPath, ["--experimental-strip-types", worker], { encoding: "utf8" })));
}
const values = samples.map((sample) => sample.resolverMs).sort((a, b) => a - b);
const percentile = (fraction) => values[Math.ceil(values.length * fraction) - 1];
console.log(JSON.stringify({ sampleCount: samples.length, medianMs: percentile(0.5), p95Ms: percentile(0.95),
  maxMs: values.at(-1), budgetMs: 10, decision: percentile(0.95) <= 10 ? "pass" : "fail",
  warmIndexedReadMedianMs: samples.map((sample) => sample.indexedReadMs).sort((a, b) => a - b)[14],
  finalLedgers: [...new Set(samples.map((sample) => JSON.stringify(sample.ledger)))], rawResolverSamplesMs: values }, null, 2));
