import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { createAggregateEvidenceWorkerBrokerV10 } from "./aggregate-evidence-worker-broker-v10.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const encoder = new TextEncoder();
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const file = (path, content) => { const bytes = encoder.encode(content);
  return Object.freeze({ path, sha256: hash(bytes), bytes }); };
const metadata = value => ({ path: value.path, sha256: value.sha256 });
function row(index) {
  const contractId = `AX-AST-${String(100 + index).padStart(3, "0")}`;
  const payload = `${contractId}:${"x".repeat(8_192)}`;
  const pFinal = file(`${contractId}/final`, `${payload}:final`);
  const pTemplate = file(`${contractId}/template`, `${payload}:template`);
  const outputInventory = Object.freeze(Array.from({ length: 4 }, (_, output) =>
    file(`dist/${contractId}/${output}.bin`, `${payload}:${output}`)));
  const evidenceBytes = encoder.encode(`${JSON.stringify({ pFinal: metadata(pFinal),
    pTemplate: metadata(pTemplate), outputInventory: outputInventory.map(metadata) }, null, 2)}\n`);
  return Object.freeze({ contractId, releaseId, pFinal, pTemplate, outputInventory,
    evidenceSha256: hash(evidenceBytes), evidenceBytes });
}
const fixture = () => Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
  releases: Object.freeze(Array.from({ length: 64 }, (_, index) => row(index))) });
const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[
  Math.ceil(values.length * fraction) - 1];

const results = [];
for (const mode of [0, 1, 2]) {
  const before = process.memoryUsage();
  const broker = await createAggregateEvidenceWorkerBrokerV10(mode);
  const afterStartup = process.memoryUsage();
  const samples = [];
  for (let sample = 0; sample < 30; sample += 1)
    samples.push(await broker.verify(fixture(), mode === 2 && sample % 2 === 1));
  const afterVerify = process.memoryUsage();
  const digests = [...new Set(samples.map(sample => sample.owner.aggregatePublicationSha256))];
  results.push({ mode, sampleCount: samples.length, startupMs: broker.startupMs,
    fullMs: { median: percentile(samples.map(x => x.fullMs), 0.5),
      p95: percentile(samples.map(x => x.fullMs), 0.95) },
    preflightP95Ms: percentile(samples.map(x => x.preflightMs), 0.95),
    dispatchSettleP95Ms: percentile(samples.map(x => x.dispatchSettleMs), 0.95),
    hostValidationP95Ms: percentile(samples.map(x => x.hostValidationMs), 0.95),
    mergeP95Ms: percentile(samples.map(x => x.mergeMs), 0.95),
    longestMainThreadSpanP95Ms: percentile(samples.map(x => x.longestMainThreadSpanMs), 0.95),
    copiedInputBytes: samples[0].copiedInputBytes, digestCount: digests.length,
    digest: digests[0], memoryEndpointDelta: {
      startupRss: afterStartup.rss - before.rss,
      verifyRss: afterVerify.rss - afterStartup.rss,
      startupHeapUsed: afterStartup.heapUsed - before.heapUsed,
      verifyHeapUsed: afterVerify.heapUsed - afterStartup.heapUsed,
      startupExternal: afterStartup.external - before.external,
      verifyExternal: afterVerify.external - afterStartup.external,
      startupArrayBuffers: afterStartup.arrayBuffers - before.arrayBuffers,
      verifyArrayBuffers: afterVerify.arrayBuffers - afterStartup.arrayBuffers },
    targetFullP95Ms: 25,
    targetPass: percentile(samples.map(x => x.fullMs), 0.95) <= 25 });
  await broker.destroy();
}
const evidence = { candidate: "AX-REQ-20260824-AGGEVID1", attempt: "0010",
  measuredAt: new Date().toISOString(), fixture: { releases: 64, outputsPerRelease: 4,
    approximatePayloadBytesPerFile: 8192 }, cancellation: "unsupported",
  memoryClaim: "endpoint deltas only; no peak-memory claim", results,
  crossModeDigestParity: new Set(results.map(result => result.digest)).size === 1 };
await writeFile(new URL("./benchmark-results.json", import.meta.url),
  `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
console.log(JSON.stringify(evidence, null, 2));
