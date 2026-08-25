import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const execute = promisify(execFile), toolRoot = resolve(fileURLToPath(new URL("..", import.meta.url))), arguments_ = process.argv.slice(2),
workspaceIndex = arguments_.indexOf("--workspace"),
inputIndex = arguments_.indexOf("--input"), planIndex = arguments_.indexOf("--plan"),
root = workspaceIndex < 0 ? toolRoot : resolve(arguments_[workspaceIndex + 1] ?? ""),
input = arguments_[inputIndex + 1], plan = arguments_[planIndex + 1],
valid = value => typeof value === "string" && !value.includes("\\") && !value.startsWith("/") && !value.split("/").includes("..");
if (!valid(input) || !valid(plan)) throw new RangeError("release-set verification path is invalid");
const toolPath = resolve(toolRoot, "tools", "prepare-explicit-evidence-release-set.mjs"), planPath = resolve(root, plan),
inputPath = resolve(root, input), [bytes, inputBytes, toolBytes] = await Promise.all([readFile(planPath), readFile(inputPath), readFile(toolPath)]),
digest = value => createHash("sha256").update(value).digest("hex"), result = await execute(process.execPath,
    [toolPath, "--input", input, "--workspace", root], { cwd: root, timeout: 120000 });
if (result.stdout !== bytes.toString("utf8")) throw new RangeError("release-set plan is stale or non-deterministic");
const reconstructed = JSON.parse(result.stdout);
if (reconstructed.evidenceLoadPolicy !== "aggregate-only") throw new RangeError("release-set evidence loader is not aggregate-only");
const snapshot = async () => Promise.all(reconstructed.preconditions.map(async item => {
    if (!valid(item.path) || typeof item.sha256 !== "string") throw new RangeError("release-set precondition is invalid");
    const value = await readFile(resolve(root, item.path)), sha256 = digest(value);
    if (sha256 !== item.sha256) throw new RangeError("release-set transitive precondition is stale");
    return [item.path, sha256];
})), before = await snapshot(), confirmation = await execute(process.execPath,
    [toolPath, "--input", input, "--workspace", root], { cwd: root, timeout: 120000 }), after = await snapshot();
if (confirmation.stdout !== result.stdout || JSON.stringify(before) !== JSON.stringify(after))
    throw new RangeError("release-set transitive authority changed during verification");
const [finalPlan, finalInput, finalTool] = await Promise.all([readFile(planPath), readFile(inputPath), readFile(toolPath)]);
if (digest(finalPlan) !== digest(bytes) || digest(finalInput) !== digest(inputBytes) || digest(finalTool) !== digest(toolBytes))
    throw new RangeError("release-set verification authority changed during verification");
console.log(JSON.stringify({ format: "AXCAPRELEASESETVERIFY1", input, inputSha256: digest(inputBytes), plan,
    planSha256: digest(bytes), toolSha256: digest(toolBytes), status: "verified" }, null, 2));
