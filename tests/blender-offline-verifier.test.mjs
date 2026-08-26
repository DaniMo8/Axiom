import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(",")}]` : value !== null && typeof value === "object"
    ? `{${Object.keys(value).filter(key => key !== "authTag").sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`
    : JSON.stringify(value);
const sign = (value, secret) => ({ ...value, authTag: createHmac("sha256", secret).update(canonical(value)).digest("hex") });
test("offline Blender verifier authenticates and byte-verifies a quarantined result", async () => {
    const directory = await mkdtemp(join(tmpdir(), "axiom-blender-job-")), secret = "s".repeat(64), bytes = Buffer.from("glTF candidate bytes");
    try {
        const task = sign({ schema: "AXBLENDTASK2", taskId: "offline-task-1234", assetId: "1".repeat(32), expectedGeneration: 2,
            expiresAt: Date.now() + 60_000, expectedFiles: ["candidate.glb"] }, secret);
        const result = sign({ schema: "AXBLENDRESULT2", taskId: task.taskId, assetId: task.assetId, expectedGeneration: 2,
            completion: "complete", tracebacks: [], files: [{ name: "candidate.glb",
                digest: createHash("sha256").update(bytes).digest("hex") }] }, secret);
        await writeFile(join(directory, "task.json"), JSON.stringify(task)); await writeFile(join(directory, "result.json"), JSON.stringify(result));
        await writeFile(join(directory, "candidate.glb"), bytes);
        const execution = spawnSync(process.execPath, ["tools/blender/verify-authoring-result.mjs", "--task", join(directory, "task.json"),
            "--result", join(directory, "result.json")], { cwd: process.cwd(), env: { ...process.env, AXIOM_BLENDER_SECRET: secret }, encoding: "utf8" });
        assert.equal(execution.status, 0, execution.stderr); assert.match(execution.stdout, /"candidateOnly":true/u);
    } finally { await rm(directory, { recursive: true, force: true }); }
});
