import { createHash } from "node:crypto"; import { performance } from "node:perf_hooks";
import { issueAggregateReleaseOwnerV3 } from "./aggregate-evidence-release-owner-v3.ts";
const rid = "019c5d94-8661-7c34-8b45-5508b52c67ec", enc = new TextEncoder();
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const file = (path, content = path) => { const bytes = enc.encode(content);
  return Object.freeze({ path, sha256: digest(bytes), bytes }); };
const meta = value => ({ path: value.path, sha256: value.sha256 }), releases = [];
for (let release = 0; release < 256; release++) { const contractId = `AX-AAA-${String(release).padStart(3, "0")}`;
  const pFinal = file(`publication/${release}/final.json`), pTemplate = file(`publication/${release}/template.json`);
  const outputInventory = Object.freeze(Array.from({ length: 16 }, (_, row) =>
    file(`dist/${String(release * 16 + row).padStart(4, "0")}`)));
  const evidenceBytes = enc.encode(`${JSON.stringify({ pFinal: meta(pFinal), pTemplate: meta(pTemplate),
    outputInventory: outputInventory.map(meta) }, null, 2)}\n`);
  releases.push(Object.freeze({ contractId, releaseId: rid, pFinal, pTemplate, outputInventory,
    evidenceSha256: digest(evidenceBytes), evidenceBytes })); }
const before = process.memoryUsage(), started = performance.now();
const owner = issueAggregateReleaseOwnerV3(Object.freeze({ format: "AXCAPAGGLOAD1",
  releaseId: rid, releases: Object.freeze(releases) }));
const elapsedMs = performance.now() - started, after = process.memoryUsage();
process.stdout.write(JSON.stringify({ elapsedMs, digest: owner.aggregatePublicationSha256,
  rssDelta: after.rss - before.rss, heapDelta: after.heapUsed - before.heapUsed }));
