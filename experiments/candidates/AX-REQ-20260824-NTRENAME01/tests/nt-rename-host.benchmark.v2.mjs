import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { promisify } from "node:util";
import { spawn } from "node:child_process";

if (process.platform !== "win32") throw new Error("Windows-only benchmark");
const execute = promisify(execFile), candidate = join(import.meta.dirname, ".."), project = join(candidate, "runtime", "native-host", "NtRenameHost.csproj");
const root = await mkdtemp(join(tmpdir(), "axiom-ntrename-benchmark-v2-")), output = join(root, "out"), obj = join(root, "obj") + "/";
const environment = { ...process.env, DOTNET_CLI_HOME: root, DOTNET_SKIP_FIRST_TIME_EXPERIENCE: "1", DOTNET_NOLOGO: "1" };
const stamp = milliseconds => new Date(Date.now() + milliseconds).toISOString().replace("Z", "0000Z");
const hash = value => createHash("sha256").update(value).digest("hex");
try {
    await execute("dotnet", ["restore", project, "--locked-mode", `-p:BaseIntermediateOutputPath=${obj}`], { env: environment, timeout: 120000 });
    await execute("dotnet", ["build", project, "--no-restore", `-p:BaseIntermediateOutputPath=${obj}`, "-o", output], { env: environment, timeout: 120000 });
    const child = spawn("dotnet", [join(output, "NtRenameHost.dll")], { env: environment, stdio: ["pipe", "pipe", "pipe"] });
    const pending = []; let buffer = ""; child.stdout.setEncoding("utf8"); child.stdout.on("data", chunk => { buffer += chunk;
        for (;;) { const newline = buffer.indexOf("\n"); if (newline < 0) break; const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1); pending.shift()?.(JSON.parse(line)); } });
    const request = message => new Promise(resolve => { pending.push(resolve); child.stdin.write(`${JSON.stringify(message)}\n`); });
    const runs = [];
    for (let repeat = 0; repeat < 3; repeat += 1) {
        const samples = [];
        for (let index = 0; index < 350; index += 1) {
            const caseRoot = join(root, `case-${repeat}-${index}`); await mkdir(caseRoot); await writeFile(join(caseRoot, "stage.tmp"), "next");
            if (index % 2) await writeFile(join(caseRoot, "final.bin"), "prior"); const operation = `bench-${repeat}-${index}`;
            const started = performance.now();
            const probe = await request({ Format: "AXNTRENAMEROOTPROBE1", RootPath: caseRoot });
            const session = await request({ Format: "AXNTRENAMEHANDSHAKE1", RootPath: caseRoot,
                ClientNonce: `nonce_${repeat}_${index}_benchmark`, ClaimedCandidateSha256: "a".repeat(64),
                ClaimedToolSha256: "b".repeat(64), ExpectedRootFileId: probe.RootFileId,
                ExpectedVolume: probe.VolumeExact, ExpiresAt: stamp(120000) });
            const authority = await request({ Format: "AXNTRENAMEACQUIRE2", SessionId: session.SessionId, OperationId: operation,
                StagedLeaf: "stage.tmp", DestinationLeaf: "final.bin", PriorSha256: index % 2 ? hash("prior") : null, ExpiresAt: stamp(60000) });
            const receipt = await request({ Format: "AXNTRENAMEPUBLISH2", SessionId: session.SessionId,
                OperationId: operation, AuthorityId: authority.AuthorityId });
            await request({ Format: "AXNTRENAMESHUTDOWN1", SessionId: session.SessionId });
            if (receipt.State !== "published") throw new Error(JSON.stringify(receipt)); if (index >= 50) samples.push(performance.now() - started);
        }
        samples.sort((a, b) => a - b); const percentile = p => samples[Math.ceil(samples.length * p) - 1];
        runs.push({ repeat, samples: samples.length, p50: percentile(.5), p95: percentile(.95), p99: percentile(.99), max: samples.at(-1) });
    }
    child.stdin.end(); const worstP95 = Math.max(...runs.map(run => run.p95));
    console.log(JSON.stringify({ format: "AXCAPBENCH-EXPERIMENT3", requestId: "AX-REQ-20260824-NTRENAME01",
        scope: "full-handshake-acquire-publish-shutdown-ipc-local-ntfs-alternating-create-replace", warmupsPerRepeat: 50,
        samplesPerRepeat: 300, repeats: 3, unit: "ms", runs, budgetP95: 5, worstP95, passed: worstP95 <= 5,
        durabilityClaim: "none" }, null, 2));
} finally { await rm(root, { recursive: true, force: true }); }
