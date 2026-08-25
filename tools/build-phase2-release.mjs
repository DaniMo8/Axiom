import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { buildSummitReferenceStandalone } from "./build-summit-reference-standalone.mjs";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const canonical = value => `${JSON.stringify(value)}\n`;
async function atomicText(path, text) {
    const temporary = `${path}.tmp`;
    await mkdir(dirname(path), { recursive: true });
    try { await writeFile(temporary, text); await rename(temporary, path); }
    finally { await rm(temporary, { force: true }); }
}

/** AX-TOOL-BLD-006 */
export async function buildPhase2Release(workspace, outputDirectory = "games/summit-rush/build/phase2") {
    const root = resolve(workspace), output = resolve(root, outputDirectory), web = resolve(output, "web"),
    desktop = resolve(output, "desktop"), cachePath = resolve(output, "build-cache.json");
    const standalone = await buildSummitReferenceStandalone(root, `${outputDirectory}/web/index.html`);
    const html = new Uint8Array(await readFile(resolve(web, "index.html"))), inputDigest = hash(html);
    let previous = null;
    try { previous = JSON.parse(await readFile(cachePath, "utf8")); } catch { /* first build */ }
    const reused = previous?.inputDigest === inputDigest && previous?.artifactSha256 === standalone.sha256;
    const qualityProfiles = Object.freeze([
        Object.freeze({ id: "safe", frameBudgetMs: 22, gpuBudgetMiB: 256 }),
        Object.freeze({ id: "balanced", frameBudgetMs: 16.67, gpuBudgetMiB: 512 }),
        Object.freeze({ id: "showcase", frameBudgetMs: 16.67, gpuBudgetMiB: 1024 }),
    ]);
    const corpus = Object.freeze(["fps", "strategy", "rpg", "bowling", "terrain", "animation", "blender", "summit-rush"]);
    const metadata = Object.freeze({ format: "AXIOMPHASE2RELEASE1", project: "Summit Rush", targets: Object.freeze([
        Object.freeze({ id: "single-file-web", entry: "web/index.html", offline: true }),
        Object.freeze({ id: "portable-desktop", entry: "desktop/index.html", offline: true }),
    ]), artifactBytes: html.byteLength, artifactSha256: standalone.sha256, inputDigest, reused,
    qualityProfiles, recovery: Object.freeze({ crashReport: "local-only", saveMigration: "preserve-source",
        input: "release-and-rebind", audio: "caption-and-continue", graphics: "context-restore-or-safe-stop" }), corpus });
    await mkdir(desktop, { recursive: true });
    await writeFile(resolve(desktop, "index.html"), html);
    await atomicText(resolve(desktop, "launch.cmd"), "@start \"Axiom Game\" \"%~dp0index.html\"\r\n");
    const shellLauncher = "#!/bin/sh\n( command -v open >/dev/null && open \"$(dirname \"$0\")/index.html\" )"
        + " || xdg-open \"$(dirname \"$0\")/index.html\"\n";
    await atomicText(resolve(desktop, "launch.sh"), shellLauncher);
    await atomicText(resolve(output, "release-report.json"), canonical(metadata));
    await atomicText(cachePath, canonical(Object.freeze({ inputDigest, artifactSha256: standalone.sha256 })));
    return metadata;
}

if (import.meta.url === new URL(`file:///${process.argv[1]?.replaceAll("\\", "/")}`).href)
    console.log(JSON.stringify(await buildPhase2Release(process.cwd())));
