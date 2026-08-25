import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { buildSummitRushReferenceProject } from "../games/summit-rush/reference-project.ts";
import { destroyProjectBlobStore } from "../src/project/project-blob-store.ts";
import { decodeProjectBundleV2 } from "../src/project/project-bundle-v2.ts";
import { readProjectDocumentDual } from "../src/project/project-dual-read.ts";
import { compileGameIr } from "../src/project/compiled-game-ir.ts";
import { buildStandaloneGameHtml } from "../src/project/standalone-game-html.ts";
import { buildProjectRuntimeClosure } from "./build-project-runtime-closure.mjs";
const digest = async bytes => createHash("sha256").update(bytes).digest();

/** AX-TOOL-BLD-005 */
export async function buildSummitReferenceStandalone(workspace, outputPath) {
    const root = resolve(workspace), glb = new Uint8Array(await readFile(resolve(root, "assets/workbench/summit_rush.glb")));
    const fixture = await buildSummitRushReferenceProject(glb, digest), decoded = await decodeProjectBundleV2(fixture.bytes, digest);
    try {
        const normalized = await readProjectDocumentDual(fixture.bytes, digest), ir = await compileGameIr(normalized,
            decoded.packageV2.referenceClosure, decoded.packageV2.manifest.buildSettings, Object.freeze([]), digest);
        const blobId = createHash("sha256").update(glb).digest("hex"), runtime = await buildProjectRuntimeClosure(root,
            normalized.projectId, "dist/src/project/summit-rush-standalone-entry.js", Object.freeze([Object.freeze({
                    id: blobId, mime: "model/gltf-binary", bytes: glb })]));
        const standalone = await buildStandaloneGameHtml(ir, digest, runtime), output = resolve(root, outputPath), temporary = `${output}.tmp`;
        const directory = resolve(output, ".."), manifestPath = resolve(directory, "integrity-manifest.json"),
        licensesPath = resolve(directory, "LICENSES.txt"), reportPath = resolve(directory, "build-report.txt");
        const manifest = Object.freeze({ format: "AXSUMMITRELEASE1", projectId: normalized.projectId,
            projectRevision: normalized.projectRevision, entry: output.split(/[\\/]/u).at(-1), artifactBytes: standalone.bytes.byteLength,
            artifactSha256: standalone.digest, irDigest: standalone.irDigest, runtimeModules: runtime.modules.length,
            reachableBlobs: Object.freeze(runtime.blobs.map(blob => Object.freeze({ sha256: blob.id, mime: blob.mime,
                bytes: blob.bytes.byteLength }))) });
        const licenses = "Summit Rush reference project\n\nassets/workbench/summit_rush.glb\n"
            + "License: Axiom project asset\nProvenance: Existing Axiom Summit Rush vertical-slice GLB\n";
        const report = `Axiom Summit Rush standalone build\nProject: ${normalized.projectId}\nRevision: ${normalized.projectRevision}\n`
            + `Entry: ${manifest.entry}\nBytes: ${standalone.bytes.byteLength}\nSHA-256: ${standalone.digest}\n`
            + `Runtime modules: ${runtime.modules.length}\nReachable blobs: ${runtime.blobs.length}\nNetwork required: no\n`;
        await mkdir(directory, { recursive: true });
        try {
            await writeFile(temporary, standalone.bytes);
            await rename(temporary, output);
            await writeFile(`${manifestPath}.tmp`, `${JSON.stringify(manifest)}\n`); await rename(`${manifestPath}.tmp`, manifestPath);
            await writeFile(`${licensesPath}.tmp`, licenses); await rename(`${licensesPath}.tmp`, licensesPath);
            await writeFile(`${reportPath}.tmp`, report); await rename(`${reportPath}.tmp`, reportPath);
        }
        finally {
            await Promise.all([temporary, `${manifestPath}.tmp`, `${licensesPath}.tmp`, `${reportPath}.tmp`]
                .map(path => rm(path, { force: true })));
        }
        return Object.freeze({ path: output, bytes: standalone.bytes.byteLength, sha256: standalone.digest,
            irDigest: standalone.irDigest, modules: runtime.modules.length, blobs: runtime.blobs.length,
            manifestPath, licensesPath, reportPath });
    }
    finally { destroyProjectBlobStore(decoded.blobs); }
}
if (import.meta.url === new URL(`file:///${process.argv[1]?.replaceAll("\\", "/")}`).href)
    console.log(JSON.stringify(await buildSummitReferenceStandalone(process.cwd(),
        "games/summit-rush/build/summit-rush.html")));
