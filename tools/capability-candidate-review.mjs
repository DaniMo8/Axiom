import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { readCapabilityRequestState } from "./capability-request.mjs";
const execute
= promisify(execFile), action = process.argv[2], requestId = process.argv[3], root = process.argv[4] === undefined ? resolve(fileURLToPath(new URL("..",
import.meta.url))) : resolve(process.argv[4]), gateVerifier = fileURLToPath(new URL("verify-capability-candidate-gates.mjs",
import.meta.url)), hash = value => createHash("sha256").update(value).digest("hex"), exact = (value, keys, label) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|"))
        throw new RangeError(`${label} is not canonical`);
};
if (!new Set(["prepare", "finalize", "verify"]).has(action)
    || typeof requestId !== "string" || !/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId))
    throw new RangeError("Use prepare, finalize, or verify with one request ID");
const candidateRoot = join(root, "experiments", "candidates", requestId),
evidenceRoot = join(candidateRoot, "evidence"), prefix = `experiments/candidates/${requestId}/`, reference = async (path, expectedHash, label) => {
    if (typeof path !== "string" || path.includes("..")
        || !path.startsWith(prefix) && path !== `capability-requests/${requestId}/0001-request-created.json`
        || !/^[a-f0-9]{64}$/u.test(expectedHash))
        throw new RangeError(`${label} reference is invalid`);
    const bytes = await readFile(join(root, path));
    if (hash(bytes) !== expectedHash)
        throw new RangeError(`${label} is stale`);
    return { path, sha256: expectedHash, bytes };
};
async function prepare() {
    const state = await readCapabilityRequestState(root, requestId), descriptorBytes
    = await readFile(join(candidateRoot, "candidate.json")), publicationBytes = await readFile(join(candidateRoot, "publication.json")),
    publication = JSON.parse(publicationBytes.toString("utf8")), gateVerification = JSON.parse((await execute(process.execPath, [gateVerifier,
        requestId, root], { cwd: root, timeout: 120000 })).stdout), manifest = publication.files.find(value => value.kind === "manifest");
    if (state.request.status !== "verified" || gateVerification.contractId !== publication.contractId || manifest === undefined)
        throw new RangeError("Candidate review subject is not verified or complete");
    const manifestBytes = await readFile(join(candidateRoot, manifest.source)), benchmarkPath
    = join(evidenceRoot, "benchmark-receipt.json"), benchmarkBytes = state.initialRequest.performance.hotPath ? await readFile(benchmarkPath) : null;
    if (benchmarkBytes !== null && JSON.parse(benchmarkBytes.toString("utf8")).decision?.status !== "passed")
        throw new RangeError("Candidate benchmark has not passed");
    const gateReceipts = gateVerification.receipts.map(value => ({ gate: value.gate,
        path: `${prefix}${value.path}`, sha256: value.sha256 })), accessibilityPath = join(evidenceRoot, "gates", "accessibility.json");
    try {
        const bytes = await readFile(accessibilityPath), value = JSON.parse(bytes.toString("utf8"));
        if (value.format !== "AXCAPGATEWAIVER1" || value.gate !== "accessibility" || value.status !== "not-applicable"
            || value.subject?.subjectId !== requestId || value.subject?.subjectSha256 !== hash(descriptorBytes)
            || JSON.stringify(value.subject?.contractIds) !== JSON.stringify([publication.contractId]))
            throw new RangeError("Candidate accessibility waiver is invalid");
        gateReceipts.push({ gate: "accessibility", path: `${prefix}evidence/gates/accessibility.json`, sha256: hash(bytes) });
    }
    catch (error) {
        if (error?.code !== "ENOENT")
            throw error;
    }
    gateReceipts.sort((left, right) => left.gate.localeCompare(right.gate));
    const bundle = { format: "AXCAPCANDBUNDLE1", requestId, request: { path: `capability-requests/${requestId}/0001-request-created.json`,
            sha256: hash(await readFile(join(root, "capability-requests", requestId, "0001-request-created.json"))) },
        candidate: { path: `${prefix}candidate.json`, sha256: hash(descriptorBytes) },
        publication: { path: `${prefix}publication.json`, sha256: hash(publicationBytes) },
        manifests: [{ contractId: publication.contractId, path: `${prefix}${manifest.source}`, sha256: hash(manifestBytes) }],
        gateReceipts,
        benchmark: benchmarkBytes === null ?
            null : { path: `${prefix}evidence/benchmark-receipt.json`, sha256: hash(benchmarkBytes) } }, bytes = `${JSON.stringify(bundle, null, 2)}\n`;
    await writeFile(join(evidenceRoot, "review-bundle.json"), bytes, { flag: "wx" });
    return { format: "AXCAPCANDBUNDLEPREP1", requestId, bundle: { path: `${prefix}evidence/review-bundle.json`, sha256: hash(bytes) } };
}
async function validateChain(requireReview) {
    const state = await readCapabilityRequestState(root, requestId), bundlePath = `${prefix}evidence/review-bundle.json`, bundleBytes = await readFile(join(root, bundlePath)), bundle = JSON.parse(bundleBytes.toString("utf8")), authorizationPath = `${prefix}evidence/review-authorization.json`, authorizationBytes = await readFile(join(root, authorizationPath)), authorization = JSON.parse(authorizationBytes.toString("utf8"));
    exact(authorization, ["format", "requestId", "bundle", "reviewer", "producerActorId", "decision", "reviewerIndependence",
        "rationale", "authorizedAt", "policyVersion"], "candidate review authorization");
    await reference(authorization.bundle.path, authorization.bundle.sha256, "candidate review bundle");
    if (bundle.format !== "AXCAPCANDBUNDLE1" || bundle.requestId !== requestId || authorization.format !== "AXCAPCANDAUTH1"
        || authorization.requestId !== requestId || authorization.bundle.path !== bundlePath || authorization.bundle.sha256 !== hash(bundleBytes)
        || authorization.decision !== "approved" || authorization.reviewerIndependence !== "passed"
        || authorization.policyVersion !== "AXCAP-POLICY-2" || authorization.producerActorId !== state.initialRequest.requestedBy.agent
        || authorization.reviewer?.actorId === authorization.producerActorId || typeof authorization.rationale !== "string"
        || authorization.rationale.length < 20)
        throw new RangeError("Candidate review authorization is invalid");
    for (const value of [bundle.request, bundle.candidate, bundle.publication, ...bundle.manifests, ...bundle.gateReceipts,
        ...(bundle.benchmark === null ? [] : [bundle.benchmark])])
        await reference(value.path, value.sha256, "candidate bundle input");
    await execute(process.execPath, [gateVerifier, requestId, root], { cwd: root, timeout: 120000 });
    const publication = JSON.parse(await readFile(join(candidateRoot, "publication.json"), "utf8")), review = {
        format: "AXCAPCANDREVIEW1", batchId: requestId, contractIds: [publication.contractId],
        bundle: { path: bundlePath, sha256: hash(bundleBytes) }, reviewer: authorization.reviewer,
        producerActorId: authorization.producerActorId, decision: "approved", rationale: authorization.rationale,
        reviewedAt: authorization.authorizedAt, policyVersion: authorization.policyVersion,
        authorization: { path: authorizationPath, sha256: hash(authorizationBytes) }
    }, bytes = `${JSON.stringify(review, null, 2)}\n`;
    if (requireReview) {
        const existing = await readFile(join(evidenceRoot, "review.json"));
        if (existing.toString("utf8") !== bytes)
            throw new RangeError("Candidate review receipt is stale or noncanonical");
    }
    return { review, bytes };
}
let result;
if (action === "prepare")
    result = await prepare();
else if (action === "finalize") {
    const value = await validateChain(false);
    await writeFile(join(evidenceRoot, "review.json"), value.bytes, { flag: "wx" });
    result = { format: "AXCAPCANDREVIEWFINAL1", requestId,
        review: { path: `${prefix}evidence/review.json`, sha256: hash(value.bytes) } };
}
else {
    const value = await validateChain(true);
    result = { format: "AXCAPCANDREVIEWVERIFY1", requestId,
        reviewSha256: hash(value.bytes), decision: value.review.decision };
}
console.log(JSON.stringify(result, null, 2));
