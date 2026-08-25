import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { createAggregateEvidenceBatchFactoryV6 }
  from "./aggregate-evidence-batch-owner-v6.ts";

const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const encoder = new TextEncoder();
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const file = (path, content = path) => {
  const bytes = encoder.encode(content);
  return Object.freeze({ path, sha256: digest(bytes), bytes });
};
const metadata = value => ({ path: value.path, sha256: value.sha256 });
const releases = [];
for (let release = 0; release < 256; release += 1) {
  const contractId = `AX-AAA-${String(release).padStart(3, "0")}`;
  const pFinal = file(`publication/${release}/final.json`);
  const pTemplate = file(`publication/${release}/template.json`);
  const outputInventory = Object.freeze(Array.from({ length: 16 }, (_, row) =>
    file(`dist/${String(release * 16 + row).padStart(4, "0")}`)));
  const evidenceBytes = encoder.encode(`${JSON.stringify({
    pFinal: metadata(pFinal), pTemplate: metadata(pTemplate),
    outputInventory: outputInventory.map(metadata)
  }, null, 2)}\n`);
  releases.push(Object.freeze({ contractId, releaseId, pFinal, pTemplate,
    outputInventory, evidenceSha256: digest(evidenceBytes), evidenceBytes }));
}
const input = Object.freeze({ format: "AXCAPAGGLOAD1", releaseId,
  releases: Object.freeze(releases) });
const before = process.memoryUsage();
const started = performance.now();
const factory = createAggregateEvidenceBatchFactoryV6();
const batch = factory.issueVerifiedReleaseBatch(input);
const verified = performance.now();
const aggregate = factory.composeAggregateRelease(batch);
const composed = performance.now();
const after = process.memoryUsage();
process.stdout.write(JSON.stringify({ verifyMs: verified - started,
  composeMs: composed - verified, fullMs: composed - started,
  digest: aggregate.aggregatePublicationSha256,
  rssDelta: after.rss - before.rss, heapDelta: after.heapUsed - before.heapUsed }));
