import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { createAggregateEvidenceReleaseAuthority } from "./src/tooling/aggregate-evidence-release-authority.ts";
const warmup = Number(process.argv[2]), count = Number(process.argv[3]);
const digest = Object.freeze(value => createHash("sha256").update(value).digest("hex"));
const releaseId = "019c5d94-8661-7c34-8b45-5508b52c67ec";
const ref = (path, character) => Object.freeze({ path, sha256: character.repeat(64) });
const releases = Object.freeze(Array.from({ length: 256 }, (_, releaseIndex) => {
    const pFinal = ref(`final-${releaseIndex}.json`, "a"), pTemplate = ref(`template-${releaseIndex}.json`, "b");
    const outputInventory = Object.freeze(Array.from({ length: 16 }, (_, outputIndex) =>
        ref(`output-${releaseIndex}-${outputIndex}.json`, "c")));
    const evidenceSha256 = digest(`${JSON.stringify({ pFinal, pTemplate, outputInventory }, null, 2)}\n`);
    return Object.freeze({ contractId: `AX-AST-${String(releaseIndex).padStart(3, "0")}`, releaseId,
        pFinal, pTemplate, outputInventory, evidenceSha256 });
}));
const input = Object.freeze({ format: "AXCAPAGGLOAD1", releaseId, releases });
const authority = createAggregateEvidenceReleaseAuthority(digest), samples = [];
for (let index = 0; index < warmup; index += 1) authority.load(input);
for (let index = 0; index < count; index += 1) {
    const start = performance.now(); authority.load(input); samples.push(performance.now() - start);
}
samples.sort((a, b) => a - b);
console.log(JSON.stringify({ baselineValue: 25, resultValue: samples[Math.ceil(samples.length * .95) - 1] }));
