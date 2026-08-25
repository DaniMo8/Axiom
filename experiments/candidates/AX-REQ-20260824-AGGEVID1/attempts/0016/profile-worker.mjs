import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { activateAggregateReleaseOwnerV12 as activatePlain,
  issueVerifiedReleaseBatchOwnerV12 as issuePlain }
  from "../0015/aggregate-evidence-release-owner-v12.ts";
import { activateAggregateReleaseOwnerV12 as activateProfiled,
  profileVerifiedReleaseBatchOwnerV12 }
  from "./aggregate-evidence-release-owner-v12-profile.ts";

const mode = process.argv[2];
if (mode !== "plain" && mode !== "profiled") throw new RangeError("mode");
const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec", encoder = new TextEncoder();
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const file = (path, content = path) => { const bytes = encoder.encode(content);
  return Object.freeze({ path, sha256: digest(bytes), bytes }); };
const meta = value => ({ path: value.path, sha256: value.sha256 }), releases = [];
for (let release = 0; release < 256; release++) { const contractId = `AX-AAA-${String(release).padStart(3, "0")}`;
  const pFinal = file(`publication/${release}/final.json`), pTemplate = file(`publication/${release}/template.json`);
  const outputInventory = Object.freeze(Array.from({ length: 16 }, (_, row) =>
    file(`dist/${String(release * 16 + row).padStart(4, "0")}`)));
  const evidenceBytes = encoder.encode(`${JSON.stringify({ pFinal: meta(pFinal), pTemplate: meta(pTemplate),
    outputInventory: outputInventory.map(meta) }, null, 2)}\n`);
  releases.push(Object.freeze({ contractId, releaseId, pFinal, pTemplate, outputInventory,
    evidenceSha256: digest(evidenceBytes), evidenceBytes })); }
const input = Object.freeze({ format: "AXCAPAGGLOAD1", releaseId, releases: Object.freeze(releases) });
const before = process.memoryUsage(), start = performance.now(); let owner, profile = null;
if (mode === "plain") owner = activatePlain(issuePlain(input));
else { const measured = profileVerifiedReleaseBatchOwnerV12(input);
  owner = activateProfiled(measured.batch); profile = measured.profile; }
const elapsedMs = performance.now() - start, after = process.memoryUsage();
process.stdout.write(JSON.stringify({ mode, elapsedMs, digest: owner.aggregatePublicationSha256, profile,
  memoryEndpointDelta: { rss: after.rss - before.rss, heap: after.heapUsed - before.heapUsed,
    external: after.external - before.external, arrayBuffers: after.arrayBuffers - before.arrayBuffers } }));
