import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { readCapabilityRequestState } from "./capability-request.mjs";
const OPERATION = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const REQUEST = /^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u, SHA = /^[a-f0-9]{64}$/u;
const INTENT_KEYS = ["format", "operationId", "requestId", "action", "expectedState", "expectedSequence",
    "expectedEvidenceHash", "actorId", "rationale", "policyVersion", "timestamp", "targetState", "artifactHash",
    "evidenceHashes", "authorization", "approvalEvidence"];
function exact(value, keys) {
    if (value === null || typeof value !== "object" || Array.isArray(value) || !Object.isFrozen(value)
        || Object.keys(value).join("|") !== keys.join("|"))
        throw new TypeError("lifecycle operation value is not exact and immutable");
}
function operationPaths(root, requestId, operationId) {
    if (typeof root !== "string" || root.length < 1 || !REQUEST.test(requestId) || !OPERATION.test(operationId))
        throw new RangeError("lifecycle operation identity is invalid");
    const workspace = resolve(root), directory = resolve(workspace, "capability-requests",
    requestId, "operations", operationId), lock = resolve(workspace, ".axiom", "locks", "capability-lifecycle", `${requestId}.lock`);
    if (!directory.startsWith(workspace + sep) || !lock.startsWith(workspace + sep))
        throw new RangeError("lifecycle operation path escapes the workspace");
    return { directory, intent: join(directory, "intent.json"), result: join(directory, "result.json"),
        lock, owner: join(lock, "owner.json") };
}
async function optionalJson(path) {
    try {
        return JSON.parse(await readFile(path, "utf8"));
    }
    catch (error) {
        if (error?.code === "ENOENT")
            return null;
        throw error;
    }
}
async function publishResult(paths, result) {
    const text = `${JSON.stringify(result, null, 2)}\n`, temporary = `${paths.result}.tmp`;
    await rm(temporary, { force: true });
    try {
        await writeFile(temporary, text, { encoding: "utf8", flag: "wx" });
        await rename(temporary, paths.result);
    }
    catch (error) {
        await rm(temporary, { force: true });
        if (error?.code !== "EEXIST" || await readFile(paths.result, "utf8") !== text)
            throw error;
    }
}
function validateIntent(intent) {
    exact(intent, INTENT_KEYS);
    if (intent.format !== "AXCAPOPINTENT2" || !OPERATION.test(intent.operationId) || !REQUEST.test(intent.requestId)
        || !["approve", "decline"].includes(intent.action) || typeof intent.expectedState !== "string"
        || !Number.isSafeInteger(intent.expectedSequence) || intent.expectedSequence < 0 || !SHA.test(intent.expectedEvidenceHash)
        || typeof intent.actorId !== "string" || intent.actorId.length < 1 || intent.actorId.length > 128
        || typeof intent.rationale !== "string" || intent.rationale.trim() !== intent.rationale || intent.rationale.length < 10
        || intent.rationale.length > 2048 || intent.policyVersion !== "AXCAP-POLICY-1"
        || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(intent.timestamp)
        || intent.targetState !== (intent.action === "approve" ? "approved" : "rejected") || !SHA.test(intent.artifactHash)
        || !Array.isArray(intent.evidenceHashes) || !Object.isFrozen(intent.evidenceHashes)
        || intent.evidenceHashes.some(value => !SHA.test(value)) || intent.authorization?.format !== "AXCAPAUTHZ1"
        || intent.action === "approve" && intent.approvalEvidence?.format !== "AXCAPEVID1"
        || intent.action === "decline" && intent.approvalEvidence !== null)
        throw new RangeError("lifecycle operation intent is invalid");
}
function intentHash(intent) { return createHash("sha256").update(`${JSON.stringify(intent)}\n`).digest("hex"); }
async function acquire(paths, intent) {
    await mkdir(resolve(paths.lock, ".."), { recursive: true });
    try {
        await mkdir(paths.lock);
    }
    catch (error) {
        if (error?.code !== "EEXIST")
            throw error;
        const owner = await optionalJson(paths.owner);
        if (owner?.format === "AXCAPOPLOCK1" && owner.requestId === intent.requestId
            && owner.operationId === intent.operationId && owner.intentHash === intentHash(intent))
            return "owned";
        return "busy";
    }
    try {
        await writeFile(paths.owner, `${JSON.stringify({ format: "AXCAPOPLOCK1", requestId: intent.requestId,
            operationId: intent.operationId, actorId: intent.actorId, intentHash: intentHash(intent),
            startedAt: intent.timestamp }, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    }
    catch (error) {
        await rm(paths.lock, { recursive: true, force: true });
        throw error;
    }
    return "new";
}
async function release(paths, intent) {
    const owner = await optionalJson(paths.owner);
    if (owner?.operationId !== intent.operationId || owner?.intentHash !== intentHash(intent))
        throw new Error("lifecycle operation lock ownership changed");
    await rm(paths.lock, { recursive: true, force: true });
}
function matchingTransition(intent, transition) {
    return transition !== undefined && transition.sequence === intent.expectedSequence + 1
        && transition.operationId === intent.operationId
        && transition.from === intent.expectedState && transition.to === intent.targetState && transition.actor === intent.actorId
        && transition.timestamp === intent.timestamp && transition.rationale === intent.rationale
        && transition.artifactHash === intent.artifactHash && transition.policyVersion === intent.policyVersion
        && JSON.stringify(transition.evidenceHashes) === JSON.stringify(intent.evidenceHashes);
}
async function reconcile(root, intent, paths) {
    const result = await optionalJson(paths.result);
    if (result !== null)
        return Object.freeze({ format: "AXCAPOPSTATE2",
            outcome: result.format === "AXCAPUIRESULT1" ? "complete" : "failed", result });
    const state = await readCapabilityRequestState(root, intent.requestId), transition = state.transitions[intent.expectedSequence];
    if (matchingTransition(intent, transition)) {
        const transitionResult = Object.freeze({ request: state.request, receipt: transition }), resultValue = intent.action === "approve"
            ? Object.freeze({ evidence: intent.approvalEvidence, transition: transitionResult }) :
            transitionResult, completed = Object.freeze({ format: "AXCAPUIRESULT1", outcome: "complete", authorization: intent.authorization,
            result: resultValue });
        await publishResult(paths, completed);
        await release(paths, intent);
        return Object.freeze({ format: "AXCAPOPSTATE2", outcome: "complete", result: completed });
    }
    if (state.transitions.length === intent.expectedSequence && state.request.status === intent.expectedState) {
        const owned = await acquire(paths, intent);
        return Object.freeze({ format: "AXCAPOPSTATE2",
            outcome: owned === "busy" ? "busy" : "resume", result: null });
    }
    return Object.freeze({ format: "AXCAPOPSTATE2", outcome: "superseded", result: null });
}
/** AX-TOOL-CAP-026 */
export async function beginCapabilityLifecycleOperation(root, intent) {
    validateIntent(intent);
    const paths = operationPaths(root, intent.requestId, intent.operationId), text = `${JSON.stringify(intent, null, 2)}\n`;
    await mkdir(resolve(paths.directory, ".."), { recursive: true });
    const prior = await optionalJson(paths.intent);
    if (prior !== null) {
        if (`${JSON.stringify(prior, null, 2)}\n` !== text)
            throw new Error("operation ID was already used for different lifecycle intent");
        return reconcile(root, intent, paths);
    }
    const staging = `${paths.directory}.staging`;
    try {
        await rm(staging, { recursive: true, force: true });
        await mkdir(staging);
        await writeFile(join(staging, "intent.json"), text, { encoding: "utf8", flag: "wx" });
        await rename(staging, paths.directory);
    }
    catch (error) {
        await rm(staging, { recursive: true, force: true });
        if (error?.code !== "EEXIST" || await readFile(paths.intent, "utf8") !== text)
            throw error;
    }
    const owned = await acquire(paths, intent);
    if (owned === "busy")
        return Object.freeze({ format: "AXCAPOPSTATE2", outcome: "busy", result: null });
    return Object.freeze({ format: "AXCAPOPSTATE2", outcome: "new", result: null });
}
/** AX-TOOL-CAP-027 */
export async function completeCapabilityLifecycleOperation(root, requestId, operationId, result) {
    if (result?.format === "AXCAPUIRESULT1") {
        exact(result, ["format", "outcome", "authorization", "result"]);
        if (result.outcome !== "complete")
            throw new RangeError("lifecycle operation result is invalid");
    }
    else {
        exact(result, ["format", "operationId", "code", "message", "retryable", "current"]);
        if (result.format !== "AXCAPUIERROR1" || result.operationId !== operationId)
            throw new RangeError("lifecycle operation failure is invalid");
    }
    const paths = operationPaths(root, requestId, operationId),
    stored = await optionalJson(paths.intent), intent = Object.freeze({ ...stored, evidenceHashes: Object.freeze([...stored.evidenceHashes]),
        authorization: Object.freeze({ ...stored.authorization }), approvalEvidence: stored.approvalEvidence === null
            ? null : Object.freeze({ ...stored.approvalEvidence }) });
    validateIntent(intent);
    await publishResult(paths, result);
    await release(paths, intent);
    return Object.freeze({ format: "AXCAPOPSTATE2",
        outcome: result.format === "AXCAPUIRESULT1" ? "complete" : "failed", result });
}
/** AX-TOOL-CAP-028 */
export async function readCapabilityLifecycleOperation(root, requestId, operationId) {
    const paths = operationPaths(root, requestId, operationId), stored = await optionalJson(paths.intent);
    if (stored === null)
        return Object.freeze({ format: "AXCAPOPSTATE2", outcome: "missing", result: null });
    const intent = Object.freeze({ ...stored, evidenceHashes: Object.freeze([...stored.evidenceHashes]),
        authorization: Object.freeze({ ...stored.authorization }), approvalEvidence: stored.approvalEvidence === null
            ? null : Object.freeze({ ...stored.approvalEvidence }) });
    validateIntent(intent);
    return reconcile(root, intent, paths);
}
