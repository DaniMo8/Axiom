import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile), root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const planArgument = process.argv[2];
if (typeof planArgument !== "string" || !/^Documentation\/CapabilityMigrationGatePlans\/[A-Z0-9_-]+\.json$/u.test(planArgument))
    throw new RangeError("Provide one governed capability migration gate plan path");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const planBytes = await readFile(join(root, planArgument)), plan = JSON.parse(planBytes.toString("utf8"));
if (plan.format !== "AXCAPGATEPLAN1" || !/^Documentation\/CapabilityMigrationCandidates\/[A-Z0-9_-]+\.json$/u.test(plan.candidate)
    || !Array.isArray(plan.gates) || plan.gates.length < 1 || plan.gates.length > 9)
    throw new RangeError("Capability migration gate plan is invalid");
const candidateBytes = await readFile(join(root, plan.candidate)), candidate = JSON.parse(candidateBytes.toString("utf8"));
if (candidate.format !== "AXCAPMIGCAND1" || candidate.batch.contractIds.join("_") !== plan.batchId)
    throw new RangeError("Capability migration gate plan subject is stale");
const contractIds = Object.freeze([...candidate.batch.contractIds]), subjectHash = hash(candidateBytes);
const dependencyLockBytes = await readFile(join(root, "package-lock.json"));
const outputRoot = join(root, "Documentation", "CapabilityMigrationEvidence", plan.batchId, "gates");
await mkdir(outputRoot, { recursive: true });
const seen = new Set();
for (const gatePlan of plan.gates) {
    if (gatePlan === null || typeof gatePlan !== "object" || Object.keys(gatePlan).sort().join("|") !== "args|gate|rationale|runner"
        || !["governance", "contract", "failureRollback", "determinism", "playIsolation", "standalone", "compatibility",
            "securityLicense"].includes(gatePlan.gate) || seen.has(gatePlan.gate) || typeof gatePlan.rationale !== "string"
        || gatePlan.rationale.length < 20 || gatePlan.rationale.length > 1024 || !Array.isArray(gatePlan.args))
        throw new RangeError("Capability migration gate entry is invalid or duplicated");
    seen.add(gatePlan.gate);
    let command, args;
    if (gatePlan.runner === "npm-script") {
        if (gatePlan.args.length !== 1 || !["governance", "standalone:verify", "typecheck:all"].includes(gatePlan.args[0]))
            throw new RangeError("Capability migration npm gate is not allowlisted");
        const npmCli = process.env.npm_execpath;
        if (typeof npmCli !== "string" || !/[\\/]npm-cli\.js$/u.test(npmCli))
            throw new RangeError("The governed npm CLI authority is unavailable");
        command = process.execPath;
        args = [npmCli, "run", gatePlan.args[0]];
    }
    else if (gatePlan.runner === "node-test") {
        if (gatePlan.args.length < 1 || gatePlan.args.length > 16
            || gatePlan.args.some(value => typeof value !== "string" || !/^tests\/[a-z0-9-]+\.test\.(?:ts|mjs)$/u.test(value)))
            throw new RangeError("Capability migration test gate paths are not allowlisted");
        command = process.execPath;
        args = ["--experimental-strip-types", "--test", ...gatePlan.args];
    }
    else
        throw new RangeError("Capability migration gate runner is not allowlisted");
    const inputs = candidate.artifacts.map(value => ({ kind: value.kind, path: value.path, sha256: value.sha256 }));
    const executionAuthority = { subject: { kind: "migration-batch", subjectId: plan.batchId, subjectSha256: subjectHash,
            contractIds }, invocation: { runner: gatePlan.runner, argv: gatePlan.args, cwd: ".", timeoutMs: 120000 },
        environment: { platform: process.platform, arch: process.arch, runtime: "node", runtimeVersion: process.version,
            dependencyLock: { path: "package-lock.json", sha256: hash(dependencyLockBytes) } }, inputs };
    const executionKey = hash(JSON.stringify(executionAuthority));
    const startedAt = new Date().toISOString();
    let stdout = "", stderr = "", exitCode = 0;
    try {
        const result = await execute(command, args, { cwd: root, timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
        stdout = result.stdout;
        stderr = result.stderr;
    }
    catch (error) {
        stdout = typeof error?.stdout === "string" ? error.stdout : "";
        stderr = typeof error?.stderr === "string" ? error.stderr : String(error?.message ?? error);
        exitCode = Number.isInteger(error?.code) ? error.code : 1;
    }
    const stdoutPath = join(outputRoot, `${gatePlan.gate}.stdout.txt`), stderrPath = join(outputRoot, `${gatePlan.gate}.stderr.txt`);
    await writeFile(stdoutPath, stdout);
    await writeFile(stderrPath, stderr);
    const outputs = { stdoutSha256: hash(stdout), stderrSha256: hash(stderr), artifacts: [
            { kind: "stdout", path: relative(root, stdoutPath).replaceAll("\\", "/"), sha256: hash(stdout) },
            { kind: "stderr", path: relative(root, stderrPath).replaceAll("\\", "/"), sha256: hash(stderr) }
        ] };
    const resultHash = hash(JSON.stringify({ executionKey, outputs, status: exitCode === 0 ? "passed" : "failed", exitCode }));
    const receipt = { format: "AXCAPGATEEXEC1", gate: gatePlan.gate, rationale: gatePlan.rationale,
        ...executionAuthority, outputs, result: { status: exitCode === 0 ? "passed" : "failed", exitCode,
            startedAt, finishedAt: new Date().toISOString() }, executionKey, resultHash };
    const path = join(outputRoot, `${gatePlan.gate}.json`), bytes = `${JSON.stringify(receipt, null, 2)}\n`;
    await writeFile(path, bytes);
    console.log(`${gatePlan.gate} ${receipt.result.status} ${relative(root, path).replaceAll("\\", "/")} ${hash(bytes)}`);
    if (exitCode !== 0)
        process.exitCode = 1;
}
