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
    readonly protocol: "axiom.blender/2"; readonly extensionVersion: "2.0.0"; readonly extensionDigest: string;
    readonly sourceDigest: string; readonly recipe: string; readonly intent: string; readonly outputByteLimit: number;
    readonly expectedFiles: readonly string[]; readonly authTag: string;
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
    readonly parseGlb: (bytes: Uint8Array) => Readonly<{ nodes: number; meshes: number; skins: number; animations: number }>;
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
        || input.expiresAt - input.issuedAt > 900_000 || input.protocol !== "axiom.blender/2" || input.extensionVersion !== "2.0.0"
        || !DIGEST.test(input.extensionDigest) || !DIGEST.test(input.sourceDigest) || typeof input.recipe !== "string"
        || input.recipe.length < 2 || input.recipe.length > 65_536 || typeof input.intent !== "string" || input.intent.length < 1 || input.intent.length > 1024
        || !Number.isSafeInteger(input.outputByteLimit) || input.outputByteLimit < 20 || input.outputByteLimit > 1_073_741_824
        || !Object.isFrozen(input.expectedFiles) || input.expectedFiles.length < 1 || input.expectedFiles.length > 16
        || input.expectedFiles.some(value => !/^[A-Za-z0-9._-]{1,128}$/u.test(value)) || !DIGEST.test(input.authTag))
        throw new RangeError("Blender authoring task is invalid");
    return Object.freeze({ schema: "AXBLENDTASK2", ...input, expectedFiles: Object.freeze([...input.expectedFiles]) });
}
const statement = (task: BlenderAuthoringTask, result: BlenderWorkerResult) => [task.schema, task.taskId, task.nonce, task.assetId,
    task.expectedGeneration, task.operation, task.issuedAt, task.expiresAt, task.protocol, task.extensionVersion, task.extensionDigest,
    task.sourceDigest, task.recipe, task.outputByteLimit, ...task.expectedFiles, result.schema,
    result.completion, result.exitCode, ...result.tracebacks, ...result.warnings, ...result.files.map(value => `${value.name}:${value.digest}`)].join("\n");
/** AX-AST-169 */
export async function verifyBlenderAuthoringResult(task: BlenderAuthoringTask, result: BlenderWorkerResult, now: number,
dependencies: BlenderAuthoringDependencies, usedTaskIds: ReadonlySet<string> = new Set()): Promise<BlenderAuthoringCandidate> {
    if (!Object.isFrozen(task) || task.schema !== "AXBLENDTASK2" || now < task.issuedAt || now > task.expiresAt)
        throw new RangeError("Blender task is invalid or expired");
    if (usedTaskIds.has(task.taskId)) throw new RangeError("Blender task was already consumed");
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
    const glb = ownedFiles.find(value => value.name.toLowerCase().endsWith(".glb"));
    if (glb === undefined) problems.push(problem("result.inventory", "error", "Blender returned no GLB candidate.",
        "Keep the result quarantined and issue a task with an expected GLB product."));
    else {
        try { dependencies.parseGlb(glb.bytes); }
        catch { problems.push(problem("result.inventory", "error", "The returned GLB could not be parsed by Axiom.",
            "Reject the candidate and inspect unsupported extensions or corrupt output.")); }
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

/** AX-AST-172 */
export function negotiateBlenderAuthoringBridge(input: Readonly<{ protocol: string; extensionVersion: string;
extensionDigest: string; supportedOperations: readonly BlenderAssetOperation[]; maximumOutputBytes: number }>) {
    if (!Object.isFrozen(input) || input.protocol !== "axiom.blender/2" || input.extensionVersion !== "2.0.0"
        || !DIGEST.test(input.extensionDigest) || !Object.isFrozen(input.supportedOperations) || input.supportedOperations.length < 1
        || input.supportedOperations.some(value => !operationValues.includes(value))
        || new Set(input.supportedOperations).size !== input.supportedOperations.length
        || !Number.isSafeInteger(input.maximumOutputBytes) || input.maximumOutputBytes < 20 || input.maximumOutputBytes > 1_073_741_824)
        throw new RangeError("Blender bridge negotiation failed");
    return Object.freeze({ accepted: true, protocol: "axiom.blender/2" as const, extensionVersion: "2.0.0" as const,
        extensionDigest: input.extensionDigest, supportedOperations: Object.freeze([...input.supportedOperations]),
        maximumOutputBytes: input.maximumOutputBytes });
}

export type BlenderSemanticKind = "model" | "material" | "rig" | "animation" | "collision" | "lod" | "bake";
/** AX-AST-173 */
export function diffBlenderCandidateIdentities(before: readonly Readonly<{ kind: BlenderSemanticKind; id: string; name: string }>[],
after: readonly Readonly<{ kind: BlenderSemanticKind; id: string; name: string }>[]) {
    if (!Object.isFrozen(before) || !Object.isFrozen(after) || before.length > 100_000 || after.length > 100_000)
        throw new RangeError("Blender diff input is invalid");
    const own = (values: typeof before) => Object.freeze(values.map(value => {
        if (!Object.isFrozen(value) || !["model", "material", "rig", "animation", "collision", "lod", "bake"].includes(value.kind)
            || !ID.test(value.id) || typeof value.name !== "string" || value.name.length < 1 || value.name.length > 256)
            throw new RangeError("Blender semantic identity is invalid");
        return Object.freeze({ ...value });
    }));
    const prior = own(before), next = own(after), priorKeys = new Map(prior.map(value => [`${value.kind}:${value.id}`, value])),
        nextKeys = new Map(next.map(value => [`${value.kind}:${value.id}`, value]));
    return Object.freeze({ added: Object.freeze(next.filter(value => !priorKeys.has(`${value.kind}:${value.id}`))),
        removed: Object.freeze(prior.filter(value => !nextKeys.has(`${value.kind}:${value.id}`))),
        retained: Object.freeze(next.filter(value => priorKeys.has(`${value.kind}:${value.id}`))),
        renamed: Object.freeze(next.filter(value => priorKeys.get(`${value.kind}:${value.id}`)?.name !== value.name
            && priorKeys.has(`${value.kind}:${value.id}`))) });
}

/** AX-AST-185 */
export function createReviewedHumanoidRigTemplate(kind: "articulated-humanoid" | "presentation-root") {
    if (kind === "presentation-root") return Object.freeze({ schema: "AXRIGTEMPLATE1", kind, presentationOnly: true,
        bones: Object.freeze([Object.freeze({ role: "root", parent: null })]), blockedUses: Object.freeze(["articulated-pose", "retarget"]),
        review: "Whole-character presentation motion only; not a humanoid animation rig." });
    const definitions: readonly [string, string | null][] = [["root", null], ["hips", "root"], ["spine", "hips"], ["chest", "spine"],
        ["neck", "chest"], ["head", "neck"], ["upperArm.L", "chest"], ["lowerArm.L", "upperArm.L"], ["hand.L", "lowerArm.L"],
        ["upperArm.R", "chest"], ["lowerArm.R", "upperArm.R"], ["hand.R", "lowerArm.R"], ["upperLeg.L", "hips"],
        ["lowerLeg.L", "upperLeg.L"], ["foot.L", "lowerLeg.L"], ["upperLeg.R", "hips"], ["lowerLeg.R", "upperLeg.R"],
        ["foot.R", "lowerLeg.R"]];
    return Object.freeze({ schema: "AXRIGTEMPLATE1", kind, presentationOnly: false,
        bones: Object.freeze(definitions.map(([role, parent]) => Object.freeze({ role, parent }))), blockedUses: Object.freeze([]),
        review: "Requires bind-pose, normalized-weight, deformation and animated-bounds review before animation authoring." });
}

/** AX-AST-186 */
export function bindBlenderClipChannels(contract: ReturnType<typeof createBlenderClipContract>,
channels: readonly Readonly<{ action: string; targetId: string; path: "translation" | "rotation" | "scale" | "weights" }>[]) {
    if (!Object.isFrozen(contract) || contract.schema !== "AXBLENDCLIP1" || !Object.isFrozen(channels) || channels.length < 1
        || channels.length > 100_000) throw new RangeError("Blender clip channel binding is invalid");
    const seen = new Set<string>(), owned = channels.map(value => {
        const key = `${value.action}:${value.targetId}:${value.path}`;
        if (!Object.isFrozen(value) || typeof value.action !== "string" || value.action.length < 1 || value.action.length > 256
            || !ID.test(value.targetId) || !["translation", "rotation", "scale", "weights"].includes(value.path) || seen.has(key))
            throw new RangeError("Blender clip channel is malformed or duplicated");
        seen.add(key); return Object.freeze({ ...value });
    });
    return Object.freeze({ schema: "AXBLENDCLIPCHANNELS1", clipId: contract.id, clipName: contract.name,
        channels: Object.freeze(owned), events: contract.events });
}
