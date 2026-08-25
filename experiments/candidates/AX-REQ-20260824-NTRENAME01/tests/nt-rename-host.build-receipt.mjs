import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { arch, platform, release, version } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execute = promisify(execFile), candidate = join(import.meta.dirname, ".."), source = join(candidate, "runtime", "native-host"),
    project = join(source, "NtRenameHost.csproj"), hash = bytes => createHash("sha256").update(bytes).digest("hex"), builds = [];
for (let index = 0; index < 2; index += 1) {
    const root = await mkdtemp(join(tmpdir(), `axiom-ntrename-build-${index}-`)), obj = join(root, "obj") + "/", output = join(root, "out");
    const env = { ...process.env, DOTNET_CLI_HOME: root, DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1", DOTNET_NOLOGO: "1" };
    try { await execute("dotnet", ["restore", project, "--locked-mode", `-p:BaseIntermediateOutputPath=${obj}`], { env, timeout: 120000 });
        await execute("dotnet", ["build", project, "--no-restore", `-p:BaseIntermediateOutputPath=${obj}`,
            `-p:PathMap=${root}=/_axiom_build`, "-o", output], { env, timeout: 120000 });
        builds.push(hash(await readFile(join(output, "NtRenameHost.dll"))));
    } finally { await rm(root, { recursive: true, force: true }); }
}
const sdk = (await execute("dotnet", ["--version"])).stdout.trim();
const runtimes = (await execute("dotnet", ["--list-runtimes"])).stdout.trim().split(/\r?\n/u);
const receipt = { format: "AXNTRENAMEBUILD3", requestId: "AX-REQ-20260824-NTRENAME01",
    sdk, runtimes, os: { platform: platform(), release: release(), version: version(), arch: arch() },
    restoreCommand: ["dotnet", "restore", "<project>", "--locked-mode", "-p:BaseIntermediateOutputPath=<temp>/obj/"],
    buildCommand: ["dotnet", "build", "<project>", "--no-restore", "-p:BaseIntermediateOutputPath=<temp>/obj/",
        "-p:PathMap=<temp>=/_axiom_build", "-o", "<temp>/out"],
    disposableOutputs: true, cleanup: "removed-after-each-build", repetitions: 2,
    sourceSha256: hash(await readFile(join(source, "Program.cs"))),
    projectSha256: hash(await readFile(project)), lockSha256: hash(await readFile(join(source, "packages.lock.json"))),
    outputSha256: builds, deterministic: new Set(builds).size === 1 };
if (!receipt.deterministic) throw new Error(JSON.stringify(receipt)); console.log(JSON.stringify(receipt, null, 2));
