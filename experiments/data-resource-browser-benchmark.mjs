import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const sampleCount = 30;
const worker = fileURLToPath(new URL("./data-resource-browser-benchmark.ts", import.meta.url));
const raw = { compileMs: [], browserMs: [], pickerMs: [] };
let corpus = null;
for (let sample = 0; sample < sampleCount; sample += 1) {
    const child = spawnSync(process.execPath, ["--expose-gc", "--experimental-strip-types", worker], { encoding: "utf8",
        windowsHide: true, maxBuffer: 1024 * 1024 });
    if (child.status !== 0) throw new Error(`benchmark sample ${sample} failed: ${child.stderr}`);
    const value = JSON.parse(child.stdout);
    corpus ??= value.corpus;
    if (value.corpus.resources !== corpus.resources || value.corpus.usages !== corpus.usages)
        throw new Error("benchmark corpus changed between samples");
    raw.compileMs.push(value.compileMs); raw.browserMs.push(value.browserMs); raw.pickerMs.push(value.pickerMs);
}
const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
const summary = values => ({ p50: percentile(values, .50), p95: percentile(values, .95), p99: percentile(values, .99),
    max: Math.max(...values) });
const result = { corpus, sampleCount, processIsolation: true, explicitGcBeforeTimedCompile: true,
    compileMs: summary(raw.compileMs), browserMs: summary(raw.browserMs), pickerMs: summary(raw.pickerMs), raw };
console.log(JSON.stringify(result));
if (result.compileMs.p95 > 750 || result.browserMs.p95 > 12 || result.pickerMs.p95 > 25)
    throw new Error("candidate Data resource browser performance budget failed");
