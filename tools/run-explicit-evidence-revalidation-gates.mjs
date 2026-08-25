import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile), root = resolve(fileURLToPath(new URL("..", import.meta.url))),
hash = value => createHash("sha256").update(value).digest("hex"), GATES = ["accessibility", "compatibility", "contract",
    "determinism", "failureRollback", "governance", "playIsolation", "securityLicense", "standalone"];
const planPath = resolve(root, process.argv[2]), planBytes = await readFile(planPath), plan = JSON.parse(planBytes.toString("utf8")),
candidateBytes = await readFile(resolve(root, plan.candidate)), candidate = JSON.parse(candidateBytes.toString("utf8"));
if (plan.format !== "AXCAPREVALIDATEGATEPLAN1" || candidate.format !== "AXCAPREVALIDATECAND1"
    || plan.candidateSha256 !== hash(candidateBytes) || plan.batchId !== candidate.batch.contractIds.join("_")
    || !Array.isArray(plan.gates) || plan.gates.length !== 9 || plan.gates.map(value => value.gate).join("|") !== GATES.join("|"))
    throw new RangeError("explicit evidence revalidation gate plan is stale or invalid");
const catalogBytes = await readFile(resolve(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"));
if (hash(catalogBytes) !== candidate.catalog.sha256) throw new RangeError("revalidation catalog binding is stale");
const catalog = JSON.parse(catalogBytes.toString("utf8")), grouped = Object.entries(catalog.workflows).flatMap(([workflow, records]) => records
    .filter(record => candidate.batch.contractIds.includes(record.id)).map(() => workflow));
if (grouped.length !== candidate.batch.contractIds.length || new Set(grouped).size !== 1)
    throw new RangeError("revalidation workflow grouping is invalid");
for (const artifact of candidate.artifacts)
    if (hash(await readFile(resolve(root, artifact.path))) !== artifact.afterSha256)
        throw new RangeError(`revalidation artifact is stale: ${artifact.path}`);
const dependencyBytes = await readFile(resolve(root, "package-lock.json")), outputRoot = resolve(root, "Documentation",
    "CapabilityEvidenceRefreshEvidence", `${plan.batchId}.${plan.candidateSha256}`, "gates");
await mkdir(outputRoot, { recursive: true });
for (const entry of plan.gates) {
    if (entry === null || typeof entry !== "object" || Object.keys(entry).sort().join("|") !== "args|gate|rationale|runner"
        || typeof entry.rationale !== "string" || entry.rationale.length < 20 || !Array.isArray(entry.args))
        throw new RangeError("revalidation gate entry is invalid");
    let command, args;
    if (entry.runner === "npm-script" && entry.args.length === 1
        && ["governance", "standalone:verify", "typecheck:all"].includes(entry.args[0])) {
        if (typeof process.env.npm_execpath !== "string" || !/[\\/]npm-cli\.js$/u.test(process.env.npm_execpath))
            throw new RangeError("governed npm authority is unavailable");
        command = process.execPath; args = [process.env.npm_execpath, "run", entry.args[0]];
    }
    else if (entry.runner === "node-test" && entry.args.length > 0 && entry.args.length <= 16
        && entry.args.every(value => /^tests\/[a-z0-9-]+\.test\.(?:ts|mjs)$/u.test(value))) {
        command = process.execPath; args = ["--experimental-strip-types", "--test", ...entry.args];
    }
    else throw new RangeError("revalidation gate runner is not allowlisted");
    const authority = { subject: { kind: "explicit-evidence-revalidation", batchId: plan.batchId,
            candidateSha256: plan.candidateSha256, contractIds: candidate.batch.contractIds, workflow: grouped[0] },
        invocation: { runner: entry.runner, argv: entry.args, cwd: ".", timeoutMs: 120000 },
        environment: { platform: process.platform, arch: process.arch, runtimeVersion: process.version,
            dependencyLock: { path: "package-lock.json", sha256: hash(dependencyBytes) } },
        inputs: candidate.artifacts.map(value => ({ path: value.path, sha256: value.afterSha256 })) };
    let stdout = "", stderr = "", exitCode = 0; const startedAt = new Date().toISOString();
    try {
        const result = await execute(command, args, { cwd: root, timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
        stdout = result.stdout; stderr = result.stderr;
    }
    catch (error) {
        stdout = error?.stdout ?? ""; stderr = error?.stderr ?? String(error?.message ?? error);
        exitCode = Number.isInteger(error?.code) ? error.code : 1;
    }
    const stdoutPath = resolve(outputRoot, `${entry.gate}.stdout.txt`), stderrPath = resolve(outputRoot, `${entry.gate}.stderr.txt`);
    await writeFile(stdoutPath, stdout, { flag: "wx" }); await writeFile(stderrPath, stderr, { flag: "wx" });
    const executionKey = hash(JSON.stringify(authority)), outputs = {
        stdout: { path: relative(root, stdoutPath).replaceAll("\\", "/"), sha256: hash(stdout) },
        stderr: { path: relative(root, stderrPath).replaceAll("\\", "/"), sha256: hash(stderr) } },
    receipt = { format: "AXCAPREVALIDATEGATEEXEC1", gate: entry.gate, rationale: entry.rationale, ...authority, outputs,
        result: { status: exitCode === 0 ? "passed" : "failed", exitCode, startedAt, finishedAt: new Date().toISOString() }, executionKey },
    bytes = `${JSON.stringify(receipt, null, 2)}\n`, receiptPath = resolve(outputRoot, `${entry.gate}.json`);
    await writeFile(receiptPath, bytes, { flag: "wx" }); console.log(`${entry.gate} ${receipt.result.status} ${hash(bytes)}`);
    if (exitCode !== 0) process.exitCode = 1;
}
