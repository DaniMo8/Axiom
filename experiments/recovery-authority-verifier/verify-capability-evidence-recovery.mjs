import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HASH = /^[0-9a-f]{64}$/u;
const ID = /^AX-(?:[A-Z]+-)+[0-9]+$/u;
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const canonical = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
function exact(value, keys, label) {
  if (!value || Array.isArray(value) || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) {
    throw new RangeError(`${label} fields are not canonical`);
  }
}
function contained(root, path, label) {
  if (typeof path !== "string" || isAbsolute(path) || path.includes("\\") || path.split("/").includes("..")) {
    throw new RangeError(`${label} path is invalid`);
  }
  const target = resolve(root, path), relation = relative(root, target);
  if (!relation || relation === ".." || relation.startsWith(`..${sep}`) || isAbsolute(relation)) {
    throw new RangeError(`${label} path escapes workspace`);
  }
  return target;
}

export async function verifyCapabilityEvidenceRecovery(workspace, inputPath, reader = readFile) {
  const root = resolve(workspace), inputBytes = await reader(contained(root, inputPath, "verification input"));
  const input = JSON.parse(inputBytes.toString("utf8"));
  exact(input, ["format", "incidentId", "audit", "artifactPaths", "affectedContractIds",
    "excludedActorIds", "verificationTime"], "verification input");
  if (input.format !== "AXCAPEVIDRECOVERYVERIFYINPUT1" || !inputBytes.equals(canonical(input))
      || !Array.isArray(input.artifactPaths) || input.artifactPaths.length !== 15
      || new Set(input.artifactPaths).size !== 15 || !Array.isArray(input.affectedContractIds)
      || !Array.isArray(input.excludedActorIds) || !Number.isFinite(Date.parse(input.verificationTime))) {
    throw new RangeError("verification input is invalid");
  }
  const auditBytes = await reader(contained(root, input.audit.path, "audit"));
  if (hash(auditBytes) !== input.audit.sha256) throw new RangeError("input audit binding is stale");
  const audit = JSON.parse(auditBytes.toString("utf8"));
  const auditKeys = ["format", "incidentId", "timestamp", "cause", "searchedFileCount", "gitAvailable",
    "searchManifest", "runnerReceipt", "assertionMap", "recovered", "irrecoverable", "audits", "decision", "eligibility"];
  exact(audit, auditKeys, "audit");
  if (!auditBytes.equals(canonical(audit)) || audit.format !== "AXCAPEVIDRECOVERY1"
      || audit.incidentId !== input.incidentId || audit.decision !== "require-full-revalidation"
      || audit.gitAvailable !== false) {
    throw new RangeError("audit authority is invalid");
  }
  const reference = async (value, label) => {
    exact(value, ["path", "sha256"], label);
    const bytes = await reader(contained(root, value.path, label));
    if (!HASH.test(value.sha256) || hash(bytes) !== value.sha256) throw new RangeError(`${label} hash is stale`);
    return { bytes, value: JSON.parse(bytes.toString("utf8")) };
  };
  const manifest = await reference(audit.searchManifest, "search manifest");
  const runner = await reference(audit.runnerReceipt, "runner receipt");
  const assertions = await reference(audit.assertionMap, "assertion map");
  exact(manifest.value.tool, ["name", "version", "path", "bytes", "sha256"], "search tool");
  const toolBytes = await reader(contained(root, manifest.value.tool.path, "search tool"));
  if (toolBytes.length !== manifest.value.tool.bytes || hash(toolBytes) !== manifest.value.tool.sha256
      || JSON.stringify(runner.value.tool) !== JSON.stringify(manifest.value.tool)) throw new RangeError("runner tool binding is stale");
  if (runner.value.searchManifestSha256 !== audit.searchManifest.sha256 || runner.value.exitCode !== 0
      || JSON.stringify(runner.value.execution) !== JSON.stringify(manifest.value.execution)
      || runner.value.operationId !== manifest.value.execution.operationId
      || runner.value.result.searchedFileCount !== audit.searchedFileCount
      || manifest.value.inventory.fileCount !== audit.searchedFileCount) throw new RangeError("runner invocation is stale");
  const actor = manifest.value.execution.actor;
  if (actor.role !== "recovery-auditor" || actor.assurance !== "unauthenticated"
      || actor.authentication !== "none" || actor.session !== "local-development") throw new RangeError("actor provenance is invalid");
  for (const exclusion of manifest.value.exclusions) {
    exact(exclusion, ["path", "reason", "inventory"], "exclusion");
    if (!exclusion.reason || !Number.isSafeInteger(exclusion.inventory.fileCount)) throw new RangeError("exclusion is invalid");
    const bytes = await reader(contained(root, exclusion.inventory.path, "exclusion inventory"));
    if (hash(bytes) !== exclusion.inventory.sha256) throw new RangeError("exclusion inventory is stale");
  }
  const rows = [...audit.recovered, ...audit.irrecoverable];
  if (rows.length !== 15 || audit.recovered.length !== 1) throw new RangeError("recovery must bind exactly 15 artifacts");
  if (JSON.stringify(rows.map((row) => row.path).sort()) !== JSON.stringify([...input.artifactPaths].sort())) {
    throw new RangeError("audit artifact corpus differs from explicit input");
  }
  const queries = new Map(manifest.value.queries.map((query) => [query.path, query]));
  const consumers = new Set();
  for (const row of rows) {
    const query = queries.get(row.path);
    if (!query || !HASH.test(row.priorEvidenceSha256) || !HASH.test(row.incidentFormattedSha256)
        || !HASH.test(row.finalCurrentSha256) || JSON.stringify(query.hashes) !== JSON.stringify({
          prior: row.priorEvidenceSha256, incidentFormatted: row.incidentFormattedSha256,
          finalCurrent: row.finalCurrentSha256, recovered: row.recoveredSha256 ?? null
        })) throw new RangeError(`artifact binding is stale: ${row.path}`);
    const current = await reader(contained(root, row.path, "current artifact"));
    if (hash(current) !== row.finalCurrentSha256) throw new RangeError(`current artifact is stale: ${row.path}`);
    for (const id of row.contractIds) { if (!ID.test(id)) throw new RangeError("consumer ID is invalid"); consumers.add(id); }
    if (row.availability === "known-recovered") {
      const recovered = await reader(contained(root, row.recoveredPath, "recovered artifact"));
      if (hash(recovered) !== row.recoveredSha256 || row.recoveredSha256 !== row.priorEvidenceSha256) {
        throw new RangeError("recovered bytes are stale");
      }
    } else if (row.availability !== "unavailable-prior") throw new RangeError("artifact availability is invalid");
  }
  const mapped = new Set(assertions.value.capabilities.map((item) => item.contractId));
  if ([...consumers].some((id) => !mapped.has(id))) throw new RangeError("affected consumer lacks assertion mapping");
  if (JSON.stringify([...consumers].sort()) !== JSON.stringify([...input.affectedContractIds].sort())) {
    throw new RangeError("affected consumers differ from explicit input");
  }
  const verifyAuthorization = async (referenceValue, format, role, scope) => {
    const resolved = await reference(referenceValue, `${format} receipt`), receipt = resolved.value;
    const common = ["format", "decision", "scope", "requestId", "operationId", "subjectSha256",
      "affectedContractIds", "references", "reviewer", "policy", "revocationGeneration", "authorizedAt",
      "expiresAt", "rationale", "limitations"];
    exact(receipt, format === "AXCAPASSERTREVIEW1" ? [...common, "accessibilityWaiverGranted"]
      : [...common, "applicability", "assertionReviewGranted"], `${format} receipt`);
    exact(receipt.reviewer, ["actorId", "roles", "sessionId", "assurance", "authentication", "portable",
      "directoryGenerationSha256"], `${format} reviewer`);
    exact(receipt.limitations, ["auditEligibilityGranted", "capabilityApprovalGranted", "publicationAuthorized"],
      `${format} limitations`);
    if (receipt.format !== format || receipt.decision !== "approved" || receipt.scope !== scope
        || !input.affectedContractIds.every((id) => receipt.affectedContractIds.includes(id))
        || receipt.affectedContractIds.length !== input.affectedContractIds.length
        || receipt.reviewer?.assurance !== "local-development" || receipt.reviewer?.portable !== false
        || !receipt.reviewer?.roles?.includes(role) || input.excludedActorIds.includes(receipt.reviewer.actorId)
        || Date.parse(receipt.expiresAt) <= Date.parse(input.verificationTime)
        || !receipt.operationId || !HASH.test(receipt.subjectSha256)
        || receipt.references?.recoveryAudit?.sha256 !== input.audit.sha256
        || receipt.references?.assertionMap?.sha256 !== audit.assertionMap.sha256
        || receipt.limitations?.auditEligibilityGranted !== false
        || receipt.limitations?.capabilityApprovalGranted !== false
        || receipt.limitations?.publicationAuthorized !== false) {
      throw new RangeError(`${format} authority is invalid, expired, or not independent`);
    }
    return receipt;
  };
  let review = null;
  if (assertions.value.review !== null && assertions.value.review !== undefined) {
    review = await verifyAuthorization(assertions.value.review, "AXCAPASSERTREVIEW1",
      "engine-reviewer", "supporting-assertion-attribution-only");
  }
  const waiverRows = assertions.value.waivers ?? [];
  const waiverReceipts = [];
  for (const waiver of waiverRows) if (waiver.receipt !== null && waiver.receipt !== undefined) {
    waiverReceipts.push(await verifyAuthorization(waiver.receipt, "AXCAPA11YWAIVER1",
      "admin", "headless-accessibility-not-applicable-only"));
  }
  const operations = [review, ...waiverReceipts].filter(Boolean).map((receipt) => receipt.operationId);
  if (new Set(operations).size !== operations.length) throw new RangeError("authorization operation is replayed");
  const reviewers = [review, ...waiverReceipts].filter(Boolean).map((receipt) => receipt.reviewer.actorId);
  if (new Set(reviewers).size !== reviewers.length) throw new RangeError("authorization reviewers are not independent");
  if (review && waiverReceipts.some((waiver) => waiver.reviewer.actorId === review.reviewer.actorId
      || waiver.reviewer.sessionId === review.reviewer.sessionId || waiver.operationId === review.operationId)) {
    throw new RangeError("review and waiver authorities are not independent or one-use");
  }
  const waiversComplete = waiverRows.length > 0 && waiverReceipts.length === waiverRows.length;
  const eligible = assertions.value.status === "independently-reviewed" && review !== null && waiversComplete;
  const expected = eligible ? "eligible" : "ineligible-pending-assertion-review-and-accessibility-waivers";
  if (audit.eligibility !== expected) throw new RangeError("audit eligibility claim is inconsistent");
  const result = { incidentId: audit.incidentId, artifactCount: rows.length,
    affectedConsumers: [...consumers].sort(), reviewVerified: review !== null,
    waiverReceiptCount: waiverReceipts.length, eligible };
  const verifierBytes = await reader(fileURLToPath(import.meta.url));
  return Object.freeze({
    format: "AXCAPEVIDRECOVERYVERIFY1",
    tool: { path: "experiments/recovery-authority-verifier/verify-capability-evidence-recovery.mjs",
      sha256: hash(verifierBytes) },
    audit: input.audit,
    input: { path: inputPath, sha256: hash(inputBytes) },
    result,
    resultSha256: hash(canonical(result))
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = await verifyCapabilityEvidenceRecovery(process.cwd(), process.argv[2]);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}
