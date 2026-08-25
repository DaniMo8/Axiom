import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { destroyNativeProjectV2BlobSetOwner, issueNativeProjectV2BlobSetOwner,
    type NativeBlobChunkHasherFactory } from "./native-project-v2-blob-set-owner.ts";

const project = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", frozen = Object.freeze;
const hasher: NativeBlobChunkHasherFactory = () => { const value = createHash("sha256"); return {
    update: chunk => { value.update(chunk); }, digest: () => value.digest("hex") }; };
const size = 64 * 1024 * 1024, bytes = new Uint8Array(size);
for (let offset = 0; offset < bytes.length; offset += 4096) bytes[offset] = offset >>> 12 & 255;
const sha256 = createHash("sha256").update(bytes).digest("hex"), input = frozen({ bytes, sha256, byteLength: bytes.byteLength,
    mime: "application/octet-stream", role: "derived" as const, provenance: frozen({ classification: "derived" as const,
        recipeId: "benchmark:stream", recipeVersion: 1, toolId: "axiom:blob-lab", toolVersion: "1.0.0", inputDigest: sha256 }) });
const samples: number[] = [], warmups = 2, sampleCount = 10;
for (let index = 0; index < warmups + sampleCount; index += 1) {
    const started = performance.now(), owner = await issueNativeProjectV2BlobSetOwner(project, 1, frozen([sha256]), frozen([input]), hasher);
    const elapsed = performance.now() - started; destroyNativeProjectV2BlobSetOwner(owner);
    if (index >= warmups) samples.push(elapsed);
}
const ordered = [...samples].sort((a, b) => a - b), at = (rank: number) => ordered[Math.ceil(ordered.length * rank) - 1]!;
console.log(JSON.stringify({ format: "AXBLOBSETBENCH1", status: "isolated-experimental", environment:
    "local-current-node-runtime", corpus: { blobs: 1, bytes: size, chunkBytes: 65536,
        payloadChunks: size / 65536, digestOperations: { payload: 1, descriptorSet: 1 } }, warmups, samples: sampleCount, unit: "milliseconds",
    p50: at(.5), p95: at(.95), maximum: ordered.at(-1), throughputMiBPerSecondP95: 64 / (at(.95) / 1000) }, null, 2));
