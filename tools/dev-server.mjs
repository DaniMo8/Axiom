import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { searchValidatedCapabilities } from "./capability-discovery.mjs";
import { composeCapabilityEvidenceComparison, readCapabilityRequestState,
verifyCapabilityCandidateEvidence, approveCapabilityCandidate, publishCapabilityTransition } from "./capability-request.mjs";
import { authorizeCapabilityLifecycleAction } from "./capability-lifecycle-authorization.mjs";
import { authenticateCapabilityLifecycleSession,
createCapabilityLifecycleSessionHost, exchangeCapabilityLifecycleBootstrap } from "./capability-lifecycle-session.mjs";
import { beginCapabilityLifecycleOperation,
completeCapabilityLifecycleOperation, readCapabilityLifecycleOperation } from "./capability-lifecycle-operation.mjs";
import { createProjectCapabilityAdoptionAuthorization, publishApprovedCapability, recoverCapabilityPublication } from "./capability-publication.mjs";
const root = resolve(process.cwd());
let lifecycleHost = null;
if (process.env.AXIOM_DEV_PRINCIPAL_JSON !== undefined) {
    const value = JSON.parse(process.env.AXIOM_DEV_PRINCIPAL_JSON), roles = Object.freeze([...value.roles].sort());
    lifecycleHost = createCapabilityLifecycleSessionHost(Object.freeze({ actorId: value.actorId,
        displayName: value.displayName, roles }));
}
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".map": "application/json" };
const securityHeaders = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
    "content-security-policy": "default-src 'self';object-src 'none';base-uri 'none';frame-ancestors 'none'" };
async function readJsonBody(request) {
    const declared = Number(request.headers["content-length"] ?? "0");
    if (!Number.isSafeInteger(declared) || declared < 2 || declared > 16384
        || request.headers["content-type"] !== "application/json")
        throw new RangeError("invalid JSON request body");
    const chunks = [];
    let bytes = 0;
    for await (const chunk of request) {
        bytes += chunk.length;
        if (bytes > 16384)
            throw new RangeError("request body is too large");
        chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function cookieValue(request, name) {
    for (const part of String(request.headers.cookie ?? "").split(";")) {
        const [key, ...rest] = part.trim().split("=");
        if (key === name)
            return rest.join("=");
    }
    return null;
}
function authenticatedSession(request, csrf) {
    if (lifecycleHost === null)
        return null;
    const cookie = cookieValue(request, "axiom_dev_session");
    if (cookie === null || typeof csrf !== "string")
        return null;
    try {
        return authenticateCapabilityLifecycleSession(lifecycleHost, cookie, csrf, new Date().toISOString());
    }
    catch {
        return null;
    }
}
function sendLifecycleError(response, status, code, message, operationId = null, retryable = false, current = null) {
    response.writeHead(status, { ...securityHeaders, "content-type": "application/json; charset=utf-8",
        ...(status === 423 ? { "retry-after": "1" } : {}) });
    response.end(JSON.stringify({ format: "AXCAPUIERROR1", operationId, code, message, retryable, current }));
}
createServer(async (request, response) => {
    try {
        const url = new URL(request.url ?? "/", "http://127.0.0.1"), pathname = url.pathname;
        if (pathname === "/__axiom/session/exchange" && request.method === "POST") {
            if (lifecycleHost === null || request.headers.origin !== "http://127.0.0.1:4173")
                throw new Error("session unavailable");
            const body = await readJsonBody(request),
            exchange = exchangeCapabilityLifecycleBootstrap(lifecycleHost, body.bootstrapToken, new Date().toISOString());
            response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8",
                "set-cookie": `axiom_dev_session=${exchange.cookie}; HttpOnly; SameSite=Strict; Path=/` });
            response.end(JSON.stringify({ format: exchange.format, csrfToken: exchange.csrfToken, session: exchange.session }));
            return;
        }
        if (pathname === "/__axiom/capabilities/search") {
            const result = await searchValidatedCapabilities(root,
            url.searchParams.get("q") ?? "", url.searchParams.get("domain") ?? "all", Number(url.searchParams.get("limit") ?? "8"));
            response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
            response.end(JSON.stringify(result));
            return;
        }
        if (pathname === "/__axiom/capabilities/requests") {
            const session
            = authenticatedSession(request, request.headers["x-axiom-csrf"]), requestRoot = resolve(root, "capability-requests"),
            names = await readdir(requestRoot).catch(error => error?.code === "ENOENT" ? [] : Promise.reject(error)), records = [];
            for (const name of names.filter(value => /^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(value)).sort()) {
                const state = await readCapabilityRequestState(root, name), requestValue = state.request, latest
                = state.transitions.at(-1), publication = await readFile(resolve(root, "capability-requests", name, "publication-receipt.json"), "utf8")
                    .then(JSON.parse).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error)),
                    publicationOwner = await readFile(resolve(root, ".axiom", "locks", "capability-publication.lock", "owner.json"), "utf8")
                    .then(JSON.parse).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error)), published = publication?.format
                    === "AXCAPPUBLISH1" && publication.requestId === name, interrupted = publicationOwner?.format === "AXCAPPUBLISHLOCK1"
                    && publicationOwner.requestId === name, publisher = session !== null && (session.roles.includes("publisher") || session.roles
                    .includes("admin")), reviewer = session !== null && (session.roles.includes("engine-reviewer") || session.roles.includes("admin"))
                    && session.actorId !== requestValue.requestedBy.agent, adopter = session !== null && (session.roles.includes("project-editor")
                    || session.roles.includes("project-owner") || session.roles.includes("admin"));
                records.push({ requestId: requestValue.requestId, transitionSequence: state.transitions.length,
                    domain: requestValue.domain, state: requestValue.status,
                    title: requestValue.capability, intent: requestValue.problem, affectedItem: requestValue.gameEvidence[0],
                    fallback: requestValue.fallback, lastUpdate: latest?.timestamp ?? "Requested",
                    standaloneAffected: requestValue.compatibility.includes("standalone"), blocksBuild: true,
                    technicalSummary: requestValue.contract.signature, risk: requestValue.performance.hotPath ? "high" : "medium",
                    testSummary: requestValue.plannedEvidence.join(", "),
                    benchmarkSummary: requestValue.performance.hotPath ? requestValue.performance.budget : "Not performance-sensitive",
                    evidenceHash: latest?.artifactHash ?? null,
                    actionFenceHash: latest?.artifactHash ?? state.creation.requestHash,
                    published, publicationInterrupted: interrupted,
                    permissions: { compare: requestValue.status === "verified" || requestValue.status === "approved",
                        approve: reviewer, reject: reviewer,
                        publish: publisher && requestValue.status === "approved" && !published && !interrupted,
                        recover: publisher && interrupted,
                        adopt: published && session !== null && (session.roles.includes("project-editor")
                            || session.roles.includes("project-owner") || session.roles.includes("admin")) },
                    permissionReasons: {
                        approve: reviewer ? null : session === null ? "Sign in as an independent engine reviewer."
                            : session.actorId === requestValue.requestedBy.agent ? "The proposing agent cannot self-approve."
                                : "Requires the engine-reviewer role.",
                        reject: reviewer ? null : session === null ? "Sign in as an independent engine reviewer."
                            : session.actorId === requestValue.requestedBy.agent ? "The proposing agent cannot decline its own request."
                                : "Requires the engine-reviewer role.",
                        publish: publisher ? null : "Requires the publisher role.",
                        recover: publisher ? null : "Requires the publisher role.",
                        adopt: adopter ? null : "Requires a project-editor or project-owner role."
                    } });
            }
            response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
            response.end(JSON.stringify(records));
            return;
        }
        const actionMatch = /^\/__axiom\/capabilities\/requests\/(AX-REQ-\d{8}-[A-Z0-9]{4,16})\/actions$/u.exec(pathname);
        if (actionMatch !== null && request.method === "POST") {
            if (request.headers.origin !== "http://127.0.0.1:4173" || request.headers["sec-fetch-site"] !== undefined
                && request.headers["sec-fetch-site"] !== "same-origin") {
                sendLifecycleError(response, 403, "cross-origin-rejected", "Lifecycle changes require the local Axiom origin.");
                return;
            }
            const csrf = request.headers["x-axiom-csrf"], session = authenticatedSession(request, csrf);
            if (session === null) {
                sendLifecycleError(response, 401, "authentication-required", "Sign in again before changing engine capabilities.");
                return;
            }
            const body = await readJsonBody(request), lifecycleAction = body.action === "reject" ? "decline" : body.action,
            state = await readCapabilityRequestState(root, actionMatch[1]), evidence = ["approve", "publish", "recover", "adopt"].includes(body.action)
                ? await verifyCapabilityCandidateEvidence(root, actionMatch[1]) :
                null, latest = state.transitions.at(-1), evidenceHash = evidence?.artifactHash ?? latest?.artifactHash ?? state.creation
                .requestHash, publication = await readFile(resolve(root, "capability-requests", actionMatch[1], "publication-receipt.json"), "utf8")
                .then(JSON.parse).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error)),
                publicationOwner = await readFile(resolve(root, ".axiom", "locks", "capability-publication.lock", "owner.json"), "utf8")
                .then(JSON
                .parse).catch(error => error?.code === "ENOENT" ? null : Promise.reject(error)), published = publication?.format === "AXCAPPUBLISH1"
                && publication.requestId === actionMatch[1], publicationInterrupted = publicationOwner?.format === "AXCAPPUBLISHLOCK1"
                && publicationOwner.requestId
                    === actionMatch[1], context = Object.freeze({ format: "AXCAPAUTHCTX1", requestId: actionMatch[1], state: state.request.status,
                requestedByActorId: state.initialRequest.requestedBy.agent, sequence: state.transitions.length,
                evidenceHash, risk: state.request.performance.hotPath ? "high" : "medium", published, publicationInterrupted,
                projectId: body.action === "adopt" ? body.projectId : null,
                projectWritable: body.action === "adopt" && (session.roles.includes("project-editor")
                    || session.roles.includes("project-owner")
                    || session.roles.includes("admin")) }), attempt = Object.freeze({ format: "AXCAPATTEMPT1", action: lifecycleAction,
                requestId: actionMatch[1], expectedSequence: body.expectedSequence, expectedEvidenceHash: body.expectedEvidenceHash,
                projectId: body.action === "adopt" ? body.projectId :
                    null, csrfToken: csrf }), authorization = authorizeCapabilityLifecycleAction(session, context, attempt, new Date().toISOString());
            if (!authorization.allowed) {
                sendLifecycleError(response, 403, "forbidden", authorization.reason, body.operationId);
                return;
            }
            if (typeof body.rationale !== "string" || body.rationale.trim() !== body.rationale || body.rationale.length < 10
                || body.rationale.length > 2048)
                throw new RangeError("lifecycle rationale is invalid");
            if (body.expectedState !== state.request.status) {
                sendLifecycleError(response, 409, "request-stale", `The request is now ${state.request.status}. Refresh before reviewing it again.`, body.operationId, true, { sequence: state.transitions.length, state: state.request.status, evidenceHash });
                return;
            }
            if (body.action === "publish" || body.action === "recover") {
                const result = body.action === "publish" ? await publishApprovedCapability(root, actionMatch[1])
                    : await recoverCapabilityPublication(root, actionMatch[1]);
                response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
                response.end(JSON.stringify({ format: "AXCAPUIRESULT1", operationId: body.operationId,
                    outcome: "complete", authorization, result }));
                return;
            }
            if (body.action === "adopt") {
                const result = await createProjectCapabilityAdoptionAuthorization(root, actionMatch[1], body.projectId);
                response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
                response.end(JSON.stringify({ format: "AXCAPUIRESULT1", operationId: body.operationId,
                    outcome: "complete", authorization, result }));
                return;
            }
            const timestamp = new Date().toISOString(), operationIntent = Object.freeze({ format: "AXCAPOPINTENT2", operationId: body.operationId,
                requestId: actionMatch[1], action: lifecycleAction, expectedState: body.expectedState,
                expectedSequence: body.expectedSequence, expectedEvidenceHash: body.expectedEvidenceHash,
                actorId: session.actorId, rationale: body.rationale, policyVersion: "AXCAP-POLICY-1", timestamp,
                targetState: body.action === "approve" ? "approved" : "rejected", artifactHash: evidenceHash,
                evidenceHashes: evidence?.evidenceHashes ?? latest?.evidenceHashes ?? [], authorization,
                approvalEvidence: evidence }), operation = await beginCapabilityLifecycleOperation(root, operationIntent);
            if (operation.outcome === "complete") {
                response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
                response.end(JSON.stringify(operation.result));
                return;
            }
            if (operation.outcome === "failed") {
                response.writeHead(409, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
                response.end(JSON.stringify(operation.result));
                return;
            }
            if (operation.outcome !== "new" && operation.outcome !== "resume") {
                sendLifecycleError(response, operation.outcome === "busy" ? 423 : 409, operation.outcome === "busy" ? "request-operation-active" :
                    "operation-superseded", operation.outcome === "busy" ? "Another reviewed action is already running for this request."
                    : "The request changed before this operation could complete.", body.operationId, operation.outcome === "busy");
                return;
            }
            const lockedState = await readCapabilityRequestState(root, actionMatch[1]), lockedEvidence = body.action === "approve"
                ? await verifyCapabilityCandidateEvidence(root, actionMatch[1]) :
                null, lockedLatest = lockedState.transitions.at(-1), lockedHash = lockedEvidence?.artifactHash ?? lockedLatest?.artifactHash
                ?? lockedState.creation.requestHash, unchanged = lockedState.transitions.length === operationIntent.expectedSequence
                && lockedState.request.status === operationIntent.expectedState && lockedHash === operationIntent.expectedEvidenceHash
                && (lockedEvidence === null || JSON.stringify(lockedEvidence.evidenceHashes) === JSON.stringify(operationIntent.evidenceHashes));
            if (!unchanged) {
                const failure = Object.freeze({ format: "AXCAPUIERROR1", operationId: body.operationId, code: "request-stale",
                    message: "The request or its evidence changed while the reviewed operation was being locked.", retryable: true,
                    current: Object.freeze({ sequence: lockedState.transitions.length, state: lockedState.request.status,
                        evidenceHash: lockedHash }) });
                await completeCapabilityLifecycleOperation(root, actionMatch[1], body.operationId, failure);
                response.writeHead(409, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
                response.end(JSON.stringify(failure));
                return;
            }
            const lockedContext = Object.freeze({ ...context, state: lockedState.request.status,
                sequence: lockedState.transitions.length, evidenceHash:
                lockedHash }), lockedAuthorization = authorizeCapabilityLifecycleAction(session, lockedContext, attempt, authorization.authorizedAt);
            if (!lockedAuthorization.allowed)
                throw new Error("locked lifecycle authorization was withdrawn");
            const result = body.action === "approve"
                ? await approveCapabilityCandidate(root, actionMatch[1], { sequence: state.transitions.length + 1, to: "approved",
                    operationId: body.operationId,
                    actor: session.actorId, timestamp, rationale: body.rationale, artifactHash: evidence.artifactHash,
                    evidenceHashes: evidence.evidenceHashes, policyVersion: "AXCAP-POLICY-1" })
                : await publishCapabilityTransition(root, actionMatch[1], { sequence: state.transitions.length + 1, to: "rejected",
                    operationId: body.operationId,
                    actor: session.actorId, timestamp, rationale: body.rationale, artifactHash: evidenceHash,
                    evidenceHashes: latest?.evidenceHashes ?? [], policyVersion: "AXCAP-POLICY-1" });
            const completed = Object.freeze({ format: "AXCAPUIRESULT1", outcome: "complete", authorization, result });
            await completeCapabilityLifecycleOperation(root, actionMatch[1], body.operationId, completed);
            response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
            response.end(JSON.stringify(completed));
            return;
        }
        const operationMatch = /^\/__axiom\/capabilities\/requests\/(AX-REQ-\d{8}-[A-Z0-9]{4,16})\/operations\/([0-9a-f-]{36})$/u.exec(pathname);
        if (operationMatch !== null && request.method === "GET") {
            const session = authenticatedSession(request, request.headers["x-axiom-csrf"]);
            if (session === null) {
                sendLifecycleError(response, 401, "authentication-required", "Sign in again before checking this operation.", operationMatch[2]);
                return;
            }
            const operation = await readCapabilityLifecycleOperation(root, operationMatch[1], operationMatch[2]);
            response.writeHead(operation.outcome === "missing" ?
                404 : operation.outcome === "complete" ? 200 : 202, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
            response.end(JSON.stringify(operation));
            return;
        }
        const comparisonMatch = /^\/__axiom\/capabilities\/requests\/(AX-REQ-\d{8}-[A-Z0-9]{4,16})\/compare$/u.exec(pathname);
        if (comparisonMatch !== null) {
            const evidence
            = await verifyCapabilityCandidateEvidence(root, comparisonMatch[1]), comparison = composeCapabilityEvidenceComparison(null, evidence);
            response.writeHead(200, { ...securityHeaders, "content-type": "application/json; charset=utf-8" });
            response.end(JSON.stringify(comparison));
            return;
        }
        const requested = resolve(root, pathname === "/" ? "index.html" : `.${pathname}`);
        if (requested !== root && !requested.startsWith(root + sep))
            throw new Error("outside root");
        const content = await readFile(requested);
        response.writeHead(200, { ...securityHeaders, "content-type": types[extname(requested)] ?? "application/octet-stream" });
        response.end(content);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Unexpected local service failure";
        if (/operation ID was already used/u.test(message))
            sendLifecycleError(response, 409, "operation-id-reused", message);
        else if (/stale|sequence/u.test(message))
            sendLifecycleError(response, 409, "request-stale", message, null, true);
        else if (error instanceof SyntaxError || error instanceof TypeError || error instanceof RangeError)
            sendLifecycleError(response, 400, "invalid-command", message);
        else {
            response.writeHead(404, securityHeaders);
            response.end("Not found");
        }
    }
}).listen(4173, "127.0.0.1", () => {
    console.log("Axiom development server: http://127.0.0.1:4173");
    if (lifecycleHost !== null)
        console.log(`Local development authorization only: http://127.0.0.1:4173/#bootstrap=${lifecycleHost.bootstrapToken}`);
});
