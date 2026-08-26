import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, resolve, sep } from "node:path";

function argumentsFrom(values) {
    const output = {};
    for (let index = 0; index < values.length; index += 2) {
        const key = values[index], value = values[index + 1];
        if (!["--task", "--result"].includes(key) || value === undefined || output[key] !== undefined)
            throw new RangeError("Usage: blender:verify-result -- --task <task.json> --result <result.json>");
        output[key] = value;
    }
    if (output["--task"] === undefined || output["--result"] === undefined) throw new RangeError("Task and result are required");
    return output;
}
function canonical(value) {
    if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
    if (value !== null && typeof value === "object") return `{${Object.keys(value).filter(key => key !== "authTag").sort()
        .map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
    return JSON.stringify(value);
}
function authenticate(value, secret) {
    if (typeof value.authTag !== "string" || !/^[0-9a-f]{64}$/u.test(value.authTag)) return false;
    const expected = createHmac("sha256", secret).update(canonical(value)).digest(), actual = Buffer.from(value.authTag, "hex");
    return expected.length === actual.length && timingSafeEqual(expected, actual);
}
const args = argumentsFrom(process.argv.slice(2)), secret = process.env["AXIOM_BLENDER_SECRET"];
if (typeof secret !== "string" || secret.length < 32) throw new Error("AXIOM_BLENDER_SECRET must contain at least 32 characters");
const taskPath = await realpath(resolve(args["--task"])), resultPath = await realpath(resolve(args["--result"]));
if (dirname(taskPath) !== dirname(resultPath) || isAbsolute(basename(taskPath)) || isAbsolute(basename(resultPath)))
    throw new Error("Task and result must share one private job directory");
const task = JSON.parse(await readFile(taskPath, "utf8")), result = JSON.parse(await readFile(resultPath, "utf8"));
if (task.schema !== "AXBLENDTASK2" || result.schema !== "AXBLENDRESULT2" || task.taskId !== result.taskId
    || task.assetId !== result.assetId || task.expectedGeneration !== result.expectedGeneration) throw new Error("Task/result mismatch");
if (!authenticate(task, secret) || !authenticate(result, secret)) throw new Error("Task/result authentication failed");
if (Date.now() > task.expiresAt || result.completion !== "complete" || result.tracebacks?.length > 0) throw new Error("Result is expired or incomplete");
const directory = dirname(resultPath), expected = new Set(task.expectedFiles), found = new Set();
for (const file of result.files ?? []) {
    const path = await realpath(resolve(directory, file.name));
    if (dirname(path) !== directory || path.split(sep).includes("..")) throw new Error("Result file escaped its private job directory");
    const bytes = await readFile(path), digest = createHash("sha256").update(bytes).digest("hex");
    if (digest !== file.digest) throw new Error(`Digest mismatch: ${file.name}`);
    found.add(file.name);
}
if ([...expected].some(name => !found.has(name))) throw new Error("Expected result inventory is incomplete");
console.log(JSON.stringify({ schema: "axiom.blender-offline-verification/1", taskId: task.taskId,
    assetId: task.assetId, generation: task.expectedGeneration, verifiedFiles: [...found].sort(), candidateOnly: true }));
