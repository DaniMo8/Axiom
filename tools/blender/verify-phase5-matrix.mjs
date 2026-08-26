import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseGlb } from "../../dist/src/assets/glb-scene.js";
const lanes = Object.freeze([{ name: "4.5.11", executable: ".axiom-tools/blender-matrix/blender-4.5.11-windows-x64/blender.exe" },
    { name: "5.2.0", executable: ".axiom-tools/blender-matrix/blender-5.2.0-windows-x64/blender.exe" }]), evidence = [];
for (const lane of lanes) {
    const executable = resolve(lane.executable), output = resolve("Phase5Tests", "BlenderMatrix", lane.name), env = {
        ...process.env, AXIOM_TEST_OUTPUT: output, AXIOM_BLENDER_LANE: `${lane.name}-supported` };
    for (const script of ["Phase5Tests/blender_identity_matrix.py", "Phase5Tests/RyuIntroRemake/create_rigged_derivative.py",
        "Phase5Tests/RyuIntroRemake/create_intro_candidate.py"]) {
        const run = spawnSync(executable, ["--background", "--factory-startup", "--python", resolve(script)],
            { cwd: process.cwd(), env, encoding: "utf8", maxBuffer: 4 * 1024 * 1024, windowsHide: true });
        const complete = script.includes("identity") ? "AXIOM_IDENTITY_MATRIX_OK" : "AXIOM_TASK_COMPLETE";
        if (run.status !== 0 || !(run.stdout + run.stderr).includes(complete) || (run.stdout + run.stderr).includes("Traceback"))
            throw new Error(`Blender ${lane.name} matrix failed in ${script}: ${(run.stdout + run.stderr).slice(-2_000)}`);
    }
    const bytes = await readFile(resolve(output, "RyuIntroRemake_candidate.glb")), container = parseGlb(bytes.buffer.slice(
        bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), document = container.document;
    evidence.push(Object.freeze({ lane: lane.name, bytes: bytes.byteLength, nodes: (document.nodes ?? []).length,
        meshes: (document.meshes ?? []).length, skins: (document.skins ?? []).length, animations: (document.animations ?? []).length }));
}
console.log(JSON.stringify({ schema: "axiom.blender-phase5-matrix/1", lanes: evidence, candidateOnly: true }));
