import type { BlenderAssetOperation } from "./blender-compatibility.ts";
export type BlenderProblemCode = "source.rig-missing" | "source.animation-missing" | "worker.traceback" | "worker.incomplete"
    | "export.warning" | "result.digest" | "result.inventory" | "result.stale";
export interface BlenderSourceFacts {
    readonly nodes: number; readonly meshes: number; readonly skins: number; readonly animations: number;
}
export interface BlenderAuthoringProblem {
    readonly code: BlenderProblemCode; readonly severity: "warning" | "error"; readonly message: string; readonly nextAction: string;
}
export interface BlenderAuthoringPreflight {
    readonly allowed: boolean; readonly operation: BlenderAssetOperation; readonly facts: BlenderSourceFacts;
    readonly problems: readonly BlenderAuthoringProblem[]; readonly fallbackActions: readonly string[];
}
export interface BlenderAuthoringTask {
    readonly schema: "AXBLENDTASK2"; readonly taskId: string; readonly nonce: string; readonly assetId: string;
    readonly expectedGeneration: number; readonly operation: BlenderAssetOperation; readonly issuedAt: number; readonly expiresAt: number;
    readonly intent: string; readonly outputByteLimit: number; readonly expectedFiles: readonly string[]; readonly authTag: string;
}
export interface BlenderWorkerResult {
    readonly schema: "AXBLENDRESULT2"; readonly taskId: string; readonly assetId: string; readonly expectedGeneration: number;
    readonly completion: "complete" | "failed"; readonly exitCode: number; readonly tracebacks: readonly string[];
    readonly warnings: readonly string[]; readonly files: readonly Readonly<{ name: string; bytes: Uint8Array; digest: string }>[];
    readonly authTag: string;
}
export interface BlenderAuthoringCandidate {
    readonly taskId: string; readonly assetId: string; readonly expectedGeneration: number; readonly operation: BlenderAssetOperation;
    readonly files: readonly Readonly<{ name: string; bytes: Uint8Array; digest: string }>[];
    readonly problems: readonly BlenderAuthoringProblem[]; readonly publishable: boolean;
}
export interface BlenderAuthoringDependencies {
    readonly authenticate: (statement: string, authTag: string) => boolean | Promise<boolean>;
    readonly sha256: (bytes: Uint8Array) => string | Promise<string>;
}
const ID = /^[0-9a-f]{32}$/u, TOKEN = /^[A-Za-z0-9._-]{12,128}$/u, DIGEST = /^[0-9a-f]{64}$/u;
const operationValues: readonly BlenderAssetOperation[] = Object.freeze(["export-mesh", "assemble-scene", "rig", "skin", "animate",
    "collision", "lod", "bake"]);
const problem = (code: BlenderProblemCode, severity: "warning" | "error", message: string, nextAction: string) =>
    Object.freeze({ code, severity, message, nextAction });
function ownFacts(value: BlenderSourceFacts): BlenderSourceFacts {
    if (value === null || typeof value !== "object" || !Object.isFrozen(value)
        || ![value.nodes, value.meshes, value.skins, value.animations].every(item => Number.isSafeInteger(item) && item >= 0))
        throw new TypeError("Blender source facts are invalid");
    return Object.freeze({ ...value });
}
/** AX-AST-167 */
export function preflightBlenderAuthoring(operation: BlenderAssetOperation, factsValue: BlenderSourceFacts): BlenderAuthoringPreflight {
    if (!operationValues.includes(operation)) throw new RangeError("Blender operation is invalid");
    const facts = ownFacts(factsValue), problems: BlenderAuthoringProblem[] = [];
    if (["animate", "skin"].includes(operation) && facts.skins === 0) problems.push(problem("source.rig-missing", "error",
        "This model has no rig or skin and cannot be pose-animated.", "Create a reviewed rigged derivative before animation."));
    if (operation === "animate" && facts.animations === 0) problems.push(problem("source.animation-missing", "warning",
        "This model has no source animation clips.", "Author clips after the rigged derivative passes skin validation."));
    return Object.freeze({ allowed: !problems.some(value => value.severity === "error"), operation, facts,
        problems: Object.freeze(problems), fallbackActions: Object.freeze(["asset.import", "asset.blockout", "asset.rig-map", "asset.clip-metadata"]) });
}
/** AX-AST-168 */
export function createBlenderAuthoringTask(input: Readonly<Omit<BlenderAuthoringTask, "schema">>): BlenderAuthoringTask {
    if (!Object.isFrozen(input) || !TOKEN.test(input.taskId) || !TOKEN.test(input.nonce) || !ID.test(input.assetId)
        || !Number.isSafeInteger(input.expectedGeneration) || input.expectedGeneration < 0 || !operationValues.includes(input.operation)
        || !Number.isSafeInteger(input.issuedAt) || !Number.isSafeInteger(input.expiresAt) || input.expiresAt <= input.issuedAt
        || input.expiresAt - input.issuedAt > 900_000 || typeof input.intent !== "string" || input.intent.length < 1 || input.intent.length > 1024
        || !Number.isSafeInteger(input.outputByteLimit) || input.outputByteLimit < 20 || input.outputByteLimit > 1_073_741_824
        || !Object.isFrozen(input.expectedFiles) || input.expectedFiles.length < 1 || input.expectedFiles.length > 16
        || input.expectedFiles.some(value => !/^[A-Za-z0-9._-]{1,128}$/u.test(value)) || !DIGEST.test(input.authTag))
        throw new RangeError("Blender authoring task is invalid");
    return Object.freeze({ schema: "AXBLENDTASK2", ...input, expectedFiles: Object.freeze([...input.expectedFiles]) });
}
const statement = (task: BlenderAuthoringTask, result: BlenderWorkerResult) => [task.schema, task.taskId, task.nonce, task.assetId,
    task.expectedGeneration, task.operation, task.issuedAt, task.expiresAt, task.outputByteLimit, ...task.expectedFiles, result.schema,
    result.completion, result.exitCode, ...result.tracebacks, ...result.warnings, ...result.files.map(value => `${value.name}:${value.digest}`)].join("\n");
/** AX-AST-169 */
export async function verifyBlenderAuthoringResult(task: BlenderAuthoringTask, result: BlenderWorkerResult, now: number,
dependencies: BlenderAuthoringDependencies): Promise<BlenderAuthoringCandidate> {
    if (!Object.isFrozen(task) || task.schema !== "AXBLENDTASK2" || now < task.issuedAt || now > task.expiresAt)
        throw new RangeError("Blender task is invalid or expired");
    if (!Object.isFrozen(result) || result.schema !== "AXBLENDRESULT2" || result.taskId !== task.taskId || result.assetId !== task.assetId
        || result.expectedGeneration !== task.expectedGeneration || !Object.isFrozen(result.tracebacks) || !Object.isFrozen(result.warnings)
        || !Object.isFrozen(result.files) || !DIGEST.test(result.authTag)) throw new RangeError("Blender result is mismatched");
    const ownedFiles = Object.freeze(result.files.map(value => Object.freeze({ name: value.name, bytes: new Uint8Array(value.bytes),
        digest: value.digest })));
    if (!await dependencies.authenticate(statement(task, Object.freeze({ ...result, files: ownedFiles })), result.authTag))
        throw new RangeError("Blender result is unauthenticated");
    const problems: BlenderAuthoringProblem[] = [];
    if (result.completion !== "complete" || result.tracebacks.length > 0) problems.push(problem("worker.traceback", "error",
        "Blender did not produce a clean structured completion result.", "Review the traceback and issue a new task after reconciliation."));
    const names = new Set(ownedFiles.map(value => value.name));
    if (task.expectedFiles.some(value => !names.has(value))) problems.push(problem("result.inventory", "error",
        "Blender did not return every expected file.", "Keep the candidate quarantined and inspect the worker result."));
    let total = 0;
    for (const file of ownedFiles) {
        total += file.bytes.byteLength;
        if (!DIGEST.test(file.digest) || await dependencies.sha256(file.bytes) !== file.digest) problems.push(problem("result.digest", "error",
            `Returned file ${file.name} failed digest verification.`, "Discard the candidate and investigate the worker boundary."));
    }
    if (total > task.outputByteLimit) problems.push(problem("result.inventory", "error", "Blender output exceeded the task byte limit.",
        "Reduce the output recipe or issue a reviewed larger task."));
    for (const warning of result.warnings) problems.push(problem("export.warning", "warning", warning,
        "Review portability in the Axiom candidate inspector."));
    return Object.freeze({ taskId: task.taskId, assetId: task.assetId, expectedGeneration: task.expectedGeneration,
        operation: task.operation, files: ownedFiles, problems: Object.freeze(problems),
        publishable: result.completion === "complete" && !problems.some(value => value.severity === "error") });
}
/** AX-AST-170 */
export function createPortableVfxRecipe(kind: "lightning" | "energy-projectile") {
    return kind === "lightning" ? Object.freeze({ schema: "AXVFX1", kind, representation: "animated-mesh",
        runtimeLight: false, particles: false, parameters: Object.freeze({ segments: 7, durationSeconds: .35, color: "#bfe8ff" }) })
        : Object.freeze({ schema: "AXVFX1", kind, representation: "animated-mesh", runtimeLight: false, particles: false,
            parameters: Object.freeze({ radius: .22, durationSeconds: 1.25, color: "#72cfff" }) });
}
/** AX-AST-171 */
export function createBlenderClipContract(input: Readonly<{ id: string; name: string; start: number; end: number; fps: number;
role: string; loop: boolean; rootMotion: boolean; events: readonly Readonly<{ frame: number; name: string }>[] }>) {
    if (!Object.isFrozen(input) || !ID.test(input.id) || typeof input.name !== "string" || input.name.length < 1 || input.name.length > 256
        || !Number.isSafeInteger(input.start) || !Number.isSafeInteger(input.end) || input.end <= input.start || !Number.isFinite(input.fps)
        || input.fps <= 0 || input.fps > 240 || typeof input.role !== "string" || input.role.length < 1 || input.role.length > 64
        || typeof input.loop !== "boolean" || typeof input.rootMotion !== "boolean" || !Object.isFrozen(input.events)
        || input.events.some(value => !Object.isFrozen(value) || !Number.isSafeInteger(value.frame) || value.frame < input.start
            || value.frame > input.end || typeof value.name !== "string" || value.name.length < 1 || value.name.length > 64))
        throw new RangeError("Blender clip contract is invalid");
    return Object.freeze({ schema: "AXBLENDCLIP1", ...input,
        events: Object.freeze(input.events.map(value => Object.freeze({ ...value }))) });
}
