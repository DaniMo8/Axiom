import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const MARKER = "AXIOM_BLENDER_PROBE=";
const probeExpression = "import bpy,json,platform;print('AXIOM_BLENDER_PROBE='+json.dumps({"
    + "'version':bpy.app.version_string,'build_hash':bpy.app.build_hash.decode('ascii'),"
    + "'platform':platform.platform(),'python':platform.python_version()},separators=(',',':')))";
/** AX-TOOL-BLD-007 */
export function parseBlenderProbeOutput(output) {
    if (typeof output !== "string" || output.length > 1_048_576) throw new TypeError("Blender probe output is invalid");
    const line = output.split(/\r?\n/u).find(value => value.startsWith(MARKER));
    if (line === undefined) return null;
    const value = JSON.parse(line.slice(MARKER.length));
    if (value === null || typeof value !== "object" || typeof value.version !== "string" || typeof value.build_hash !== "string"
        || typeof value.platform !== "string" || typeof value.python !== "string") throw new RangeError("Blender probe result is invalid");
    return Object.freeze({ version: value.version, buildHash: value.build_hash.toLowerCase(), platform: value.platform,
        pythonVersion: value.python });
}
/** AX-TOOL-BLD-008 */
export function discoverBlenderCandidates(environment = process.env, configured = []) {
    if (environment === null || typeof environment !== "object" || !Array.isArray(configured)) throw new TypeError("Blender discovery input is invalid");
    const roots = [environment.ProgramFiles, environment["ProgramFiles(x86)"], environment.LOCALAPPDATA].filter(value => typeof value === "string"),
        standard = roots.flatMap(root => {
            const foundation = resolve(root, "Blender Foundation"), known = ["Blender 4.5", "Blender 5.2"];
            const installed = existsSync(foundation) ? readdirSync(foundation, { withFileTypes: true })
                .filter(value => value.isDirectory() && /^Blender \d+\.\d+$/u.test(value.name)).map(value => value.name) : [];
            return [...new Set([...known, ...installed])].map(name => resolve(foundation, name, "blender.exe"));
        }), unique = new Set();
    for (const candidate of [...configured, ...standard]) {
        if (typeof candidate !== "string" || candidate.length < 1 || candidate.length > 32768) throw new RangeError("Blender candidate path is invalid");
        unique.add(resolve(candidate));
    }
    return Object.freeze([...unique].sort((a, b) => a.localeCompare(b, "en")));
}
/** AX-TOOL-BLD-009 */
export function probeBlenderInstallation(executable) {
    if (typeof executable !== "string" || executable.length < 1 || executable.length > 32768) throw new TypeError("Blender executable is invalid");
    const path = resolve(executable);
    if (!existsSync(path)) return Object.freeze({ executable: path, available: false, reason: "not-found" });
    const result = spawnSync(path, ["--background", "--factory-startup", "--python-expr", probeExpression], {
        encoding: "utf8", shell: false, windowsHide: true, timeout: 15000, maxBuffer: 1_048_576,
    });
    if (result.error !== undefined || result.status !== 0) return Object.freeze({ executable: path, available: false,
        reason: result.error?.code === "ETIMEDOUT" ? "timeout" : "probe-failed" });
    const probe = parseBlenderProbeOutput(`${result.stdout ?? ""}\n${result.stderr ?? ""}`);
    return probe === null ? Object.freeze({ executable: path, available: false, reason: "unrecognized-output" })
        : Object.freeze({ executable: path, available: true, ...probe });
}
function configuredArguments(values) {
    const candidates = [];
    for (let index = 0; index < values.length; index += 1) {
        if (values[index] !== "--candidate" || values[index + 1] === undefined) throw new RangeError("Use --candidate <absolute Blender path>");
        candidates.push(values[index + 1]); index += 1;
    }
    return candidates;
}
if (process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
    const candidates = discoverBlenderCandidates(process.env, configuredArguments(process.argv.slice(2)));
    console.log(JSON.stringify({ schema: "axiom.blender-discovery/1", installations: candidates.map(probeBlenderInstallation) }, null, 2));
}
