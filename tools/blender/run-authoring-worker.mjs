import { spawn } from "node:child_process";
import { readFile, realpath } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

const values = process.argv.slice(2), option = name => {
    const index = values.indexOf(name); if (index < 0 || index === values.length - 1) throw new RangeError(`Missing ${name}`);
    return values[index + 1];
};
const executable = await realpath(resolve(option("--blender"))), job = await realpath(resolve(option("--job"))),
    timeout = Number(option("--timeout")), taskPath = join(job, "task.json"), task = JSON.parse(await readFile(taskPath, "utf8"));
if (basename(job) !== task.taskId || !Number.isSafeInteger(timeout) || timeout < 1_000 || timeout > 900_000)
    throw new RangeError("Blender worker job identity or timeout is invalid");
const secret = process.env["AXIOM_BLENDER_SECRET"];
if (typeof secret !== "string" || secret.length < 32) throw new Error("AXIOM_BLENDER_SECRET must contain at least 32 characters");
const child = spawn(executable, ["--background", "--factory-startup", "--python", resolve("tools/blender/axiom_workbench_addon.py"),
    "--", "--axiom-task", taskPath], { cwd: job, windowsHide: true, shell: false,
    env: { ...process.env, AXIOM_BLENDER_SECRET: secret }, stdio: ["ignore", "pipe", "pipe"] });
let output = "", overflow = false, timedOut = false;
const collect = chunk => { if (output.length + chunk.length > 1_048_576) overflow = true; else output += chunk.toString("utf8"); };
child.stdout.on("data", collect); child.stderr.on("data", collect);
const timer = setTimeout(() => { timedOut = true; child.kill(); }, timeout);
const exitCode = await new Promise((accept, reject) => { child.once("error", reject); child.once("exit", code => accept(code ?? -1)); });
clearTimeout(timer);
if (timedOut || overflow || exitCode !== 0 || !output.includes("AXIOM_TASK_COMPLETE"))
    throw new Error(timedOut ? "Blender worker timed out" : overflow ? "Blender worker log exceeded one MiB"
        : `Blender worker incomplete (exit ${exitCode})`);
console.log(JSON.stringify({ schema: "axiom.blender-worker-run/1", taskId: task.taskId, exitCode, completed: true,
    result: join(job, "result.json") }));
