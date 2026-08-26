import { createHash, createHmac } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, relative, resolve } from "node:path";
const values = process.argv.slice(2), get = name => {
    const index = values.indexOf(name); if (index < 0 || index === values.length - 1) throw new RangeError(`Missing ${name}`);
    return values[index + 1];
};
const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(",")}]` : value !== null && typeof value === "object"
    ? `{${Object.keys(value).filter(key => key !== "authTag").sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`
    : JSON.stringify(value);
const root = resolve(get("--jobs-root")), taskId = get("--task-id"), source = resolve(get("--source")), secret = process.env["AXIOM_BLENDER_SECRET"];
if (!/^[A-Za-z0-9._-]{12,128}$/u.test(taskId) || typeof secret !== "string" || secret.length < 32)
    throw new RangeError("Task ID or AXIOM_BLENDER_SECRET is invalid");
const job = resolve(root, taskId), fromRoot = relative(root, job);
if (fromRoot !== taskId || basename(job) !== taskId) throw new RangeError("Private Blender job path escaped its root");
await mkdir(job, { recursive: false }); const bytes = await readFile(source), now = Date.now();
const task = { schema: "AXBLENDTASK2", taskId, nonce: get("--nonce"), assetId: get("--asset-id"),
    expectedGeneration: Number(get("--generation")), operation: get("--operation"), issuedAt: now, expiresAt: now + 900_000,
    protocol: "axiom.blender/2", extensionVersion: "2.0.0", extensionDigest: get("--extension-digest"),
    sourceDigest: createHash("sha256").update(bytes).digest("hex"), recipe: get("--recipe"), intent: get("--intent"),
    outputByteLimit: Number(get("--byte-limit")), expectedFiles: ["candidate.glb"] };
task.authTag = createHmac("sha256", secret).update(canonical(task)).digest("hex");
await copyFile(source, resolve(job, "source.glb")); await writeFile(resolve(job, "task.json"), JSON.stringify(task, null, 2));
console.log(JSON.stringify({ schema: "axiom.blender-task-package/1", taskId, job, sourceDigest: task.sourceDigest }));
