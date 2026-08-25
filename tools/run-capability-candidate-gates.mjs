import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { tmpdir } from "node:os";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import ts from "typescript";
const execute = promisify(execFile), root = process.argv[3] === undefined ? resolve(fileURLToPath(new URL("..", import.meta.url)))
    : resolve(process.argv[3]), requestId = process.argv[2], hash = value => createHash("sha256").update(value).digest("hex");
if (typeof requestId !== "string" || !/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId))
    throw new RangeError("Provide one canonical capability request ID");
const candidateRoot = join(root, "experiments", "candidates", requestId), planPath = join(candidateRoot,
"evidence", "gate-plan.json"), planBytes = await readFile(planPath), plan = JSON.parse(planBytes.toString("utf8")), descriptorPath
= join(candidateRoot, "candidate.json"), descriptorBytes = await readFile(descriptorPath), descriptor = JSON.parse(descriptorBytes.toString("utf8"));
if (plan.format !== "AXCAPCANDGATEPLAN1" || plan.requestId !== requestId || descriptor.format !== "AXCAPCAND1"
    || descriptor.requestId !== requestId || !/^AX-(?:[A-Z]+-)+\d+$/u.test(plan.contractId)
    || !Array.isArray(plan.gates) || plan.gates.length < 1 || plan.gates.length > 9)
    throw new RangeError("Capability candidate gate plan is invalid");
const publicationPath = join(candidateRoot,
"publication.json"), publicationBytes = await readFile(publicationPath), publication = JSON.parse(publicationBytes.toString("utf8"));
if (publication.contractId !== plan.contractId || publication.requestId !== requestId)
    throw new RangeError("Capability candidate publication plan is stale");
const required = [{ kind: "candidate", path: "candidate.json", bytes: descriptorBytes },
    { kind: "publication", path: "publication.json", bytes: publicationBytes }];
const productionLayoutPlanned = plan.gates.some(value => value?.runner === "production-layout"), internalContractsBytes = productionLayoutPlanned
    ? await readFile(join(root, "Documentation", "INTERNAL_FUNCTION_CONTRACTS.md")) : Buffer.from("");
if (productionLayoutPlanned)
    required.push({ kind: "internalContracts", path: "Documentation/INTERNAL_FUNCTION_CONTRACTS.md", bytes: internalContractsBytes });
let publicationInput = null, publicationInputBytes = null;
try {
    publicationInputBytes = await readFile(join(candidateRoot, "publication-input.json"));
    publicationInput = JSON.parse(publicationInputBytes.toString("utf8"));
}
catch (error) {
    if (error?.code !== "ENOENT")
        throw error;
}
if (publicationInputBytes !== null)
    required.push({ kind: "publicationInput", path: "publication-input.json", bytes: publicationInputBytes });
for (const kind of ["runtime", "test", "manifest"]) {
    const entry = publication.files.find(value => value.kind === kind);
    if (entry === undefined || typeof entry.source !== "string"
        || !entry.source.startsWith("candidate/") && !entry.source.startsWith("publication/"))
        throw new RangeError(`Capability candidate ${kind} input is missing`);
    const source = entry.source.startsWith("candidate/") ? entry.source : publicationInput?.[kind]?.source;
    if (typeof source !== "string" || !source.startsWith("candidate/"))
        throw new RangeError(`Capability candidate ${kind} source authority is missing`);
    const bytes = await readFile(join(candidateRoot, source)), staged = await readFile(join(candidateRoot, entry.source));
    if (hash(bytes) !== hash(staged) || typeof entry.sha256 === "string" && entry.sha256 !== hash(staged))
        throw new RangeError(`Capability candidate ${kind} differs from its staged publication`);
    required.push({ kind, path: source, bytes });
}
const inputs = required.map(value => ({ kind: value.kind, path: value.path,
    sha256: hash(value.bytes) })), dependencyLock = await readFile(join(root, "package-lock.json")), outputRoot = join(candidateRoot, "evidence", "gates");
await mkdir(outputRoot, { recursive: true });
const seen = new Set();
for (const gatePlan of plan.gates) {
    if (gatePlan === null || typeof gatePlan !== "object" || Object.keys(gatePlan).sort().join("|") !== "args|gate|rationale|runner"
        || !["governance", "contract", "failureRollback", "determinism", "playIsolation", "standalone", "compatibility",
            "securityLicense", "productionLayout"].includes(gatePlan.gate) || seen.has(gatePlan.gate) || typeof gatePlan.rationale !== "string"
        || gatePlan.rationale.length < 20 || gatePlan.rationale.length > 1024 || !Array.isArray(gatePlan.args))
        throw new RangeError("Capability candidate gate entry is invalid or duplicated");
    seen.add(gatePlan.gate);
    let command, args, cwd, relocationRoot = null;
    if (gatePlan.runner === "npm-script") {
        if (gatePlan.args.length !== 1 || !["governance", "standalone:verify", "typecheck:all"].includes(gatePlan.args[0]))
            throw new RangeError("Capability candidate npm gate is not allowlisted");
        const npmCli = process.env.npm_execpath;
        if (typeof npmCli !== "string" || !/[\\/]npm-cli\.js$/u.test(npmCli))
            throw new RangeError("Governed npm CLI is unavailable");
        command = process.execPath;
        args = [npmCli, "run", gatePlan.args[0]];
        cwd = root;
    }
    else if (gatePlan.runner === "candidate-test") {
        if (gatePlan.args.length < 1 || gatePlan.args.length > 16
            || gatePlan.args.some(value => typeof value !== "string"
                || !/^candidate\/(?:tests\/)?[a-z0-9-]+\.test\.mjs$/u.test(value)))
            throw new RangeError("Capability candidate test paths are not isolated or allowlisted");
        command = process.execPath;
        args = ["--test", ...gatePlan.args];
        cwd = candidateRoot;
    }
    else if (gatePlan.runner === "production-layout") {
        if (gatePlan.args.length !== 0 || publicationInput === null
            || publicationInput.format !== "AXCAPPUBINPUT1")
            throw new RangeError("Capability production-layout gate is invalid");
        const runtime = publicationInput.runtime, test = publicationInput.test;
        if (runtime === null || test === null || typeof runtime !== "object" || typeof test !== "object"
            || typeof runtime.source !== "string" || typeof runtime.target !== "string"
            || typeof test.source !== "string" || typeof test.target !== "string"
            || !runtime.source.startsWith("candidate/") || !test.source.startsWith("candidate/")
            || !/^src\/[a-z0-9/-]+\.ts$/u.test(runtime.target) || !/^tests\/[a-z0-9-]+\.test\.mjs$/u.test(test.target))
            throw new RangeError("Capability production-layout targets are not allowlisted");
        const runtimeBytes = await readFile(join(candidateRoot, runtime.source)), runtimeText
        = runtimeBytes.toString("utf8"), tree = ts.createSourceFile(runtime.target, runtimeText, ts.ScriptTarget.Latest, true, ts.ScriptKind
            .TS), internalNames = new Set([...internalContractsBytes.toString("utf8").matchAll(/\|\s*AX-INT-(?:[A-Z]+-)+\d+\s*\|\s*`(\w+)`[^|]*\|/gu)]
            .map(match => match[1])), exportedFunctions = [];
        if (tree.parseDiagnostics.length > 0)
            throw new RangeError("Capability production-layout runtime has syntax diagnostics");
        for (const statement of tree.statements)
            if (ts.isFunctionDeclaration(statement) && statement.name !== undefined) {
                const exported = statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false;
                if (exported) {
                    const leading = runtimeText.slice(statement
                        .getFullStart(), statement.getStart(tree)), contractId = /\/\*\*\s+(AX-(?:[A-Z]+-)+\d+)\s+\*\//u.exec(leading)?.[1] ?? null;
                    exportedFunctions.push({ name: statement.name.text, contractId });
                }
                else if (!internalNames.has(statement.name.text))
                    throw new RangeError(`Capability production-layout private helper ${statement.name.text} is undocumented`);
            }
        if (exportedFunctions.length !== 1 || exportedFunctions[0].name !== publication.exportName
            || exportedFunctions[0].contractId !== plan.contractId)
            throw new RangeError("Capability production-layout exported function surface is invalid");
        relocationRoot = await mkdtemp(join(tmpdir(), "axiom-candidate-layout-"));
        for (const entry of [runtime, test]) {
            const target = join(relocationRoot, entry.target);
            await mkdir(dirname(target), { recursive: true });
            await writeFile(target, entry === runtime ? runtimeBytes
                : await readFile(join(candidateRoot, entry.source)));
        }
        command = process.execPath;
        args = ["--test", test.target];
        cwd = relocationRoot;
    }
    else
        throw new RangeError("Capability candidate gate runner is not allowlisted");
    const subject = { kind: "capability-request", subjectId: requestId, subjectSha256: hash(descriptorBytes),
        contractIds: [plan.contractId] }, invocation = { runner: gatePlan.runner, argv: gatePlan.args,
        cwd: gatePlan.runner === "candidate-test" ? `experiments/candidates/${requestId}`
            : gatePlan.runner === "production-layout" ? "<isolated-production-layout>" :
                ".", timeoutMs: 120000 }, environment = { platform: process.platform, arch: process.arch, runtime: "node", runtimeVersion: process.version,
        dependencyLock: {
            path: "package-lock.json", sha256: hash(dependencyLock)
        } }, executionKey = hash(JSON.stringify({ subject, invocation, environment, inputs }));
    let stdout = "", stderr = "", exitCode = 0;
    const startedAt = new Date().toISOString();
    try {
        const result = await execute(command, args, { cwd, timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
        stdout = result.stdout;
        stderr = result.stderr;
    }
    catch (error) {
        stdout = typeof error?.stdout === "string" ? error.stdout : "";
        stderr = typeof error?.stderr === "string" ? error.stderr : String(error?.message ?? error);
        exitCode = Number.isInteger(error?.code) ? error.code : 1;
    }
    finally {
        if (relocationRoot !== null)
            await rm(relocationRoot, { recursive: true, force: true });
    }
    const stdoutPath = join(outputRoot, `${gatePlan.gate}.stdout.txt`), stderrPath = join(outputRoot, `${gatePlan.gate}.stderr.txt`);
    await writeFile(stdoutPath, stdout);
    await writeFile(stderrPath, stderr);
    const outputs = { stdoutSha256: hash(stdout), stderrSha256: hash(stderr), artifacts: [
            { kind: "stdout", path: `evidence/gates/${gatePlan.gate}.stdout.txt`, sha256: hash(stdout) },
            { kind: "stderr", path: `evidence/gates/${gatePlan.gate}.stderr.txt`, sha256: hash(stderr) }
        ] }, resultHash = hash(JSON.stringify({ executionKey, outputs, status: exitCode === 0 ? "passed" : "failed",
        exitCode })), receipt = { format: "AXCAPGATEEXEC1", gate: gatePlan.gate, rationale: gatePlan.rationale, subject, invocation, environment,
        inputs, outputs, result: { status: exitCode === 0 ? "passed" : "failed", exitCode, startedAt,
            finishedAt: new Date().toISOString() }, executionKey,
        resultHash }, receiptPath = join(outputRoot, `${gatePlan.gate}.json`), receiptBytes = `${JSON.stringify(receipt, null, 2)}\n`;
    await writeFile(receiptPath, receiptBytes);
    console.log(`${gatePlan.gate} ${receipt.result.status} ${relative(root, receiptPath).replaceAll("\\", "/")} ${hash(receiptBytes)}`);
    if (exitCode !== 0)
        process.exitCode = 1;
}
