import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
const DOMAINS = new Set(["game", "scene", "asset", "data"]);
const COMPOSITION_CONSTRAINTS = new Set(["no-approved-match", "ownership", "signature", "effects", "determinism",
    "performance", "compatibility", "fallback", "dependency"]);
function tokens(value) {
    return value.toLocaleLowerCase("en").split(/[^a-z0-9]+/u).filter(Boolean);
}
/** AX-TOOL-CAP-012 */
export async function searchValidatedCapabilities(workspace, queryValue, domainValue = "all", limitValue = 20) {
    if (typeof workspace !== "string" || !isAbsolute(workspace) || typeof queryValue !== "string"
        || queryValue.trim() !== queryValue || queryValue.length < 2 || queryValue.length > 256
        || domainValue !== "all" && !DOMAINS.has(domainValue) || !Number.isSafeInteger(limitValue) || limitValue < 1 || limitValue > 100)
        throw new TypeError("validated capability search inputs are invalid");
    const root = resolve(workspace), path = join(root, "Documentation", "VALIDATED_FUNCTION_CATALOG.json"), bytes = await readFile(path);
    const catalog = JSON.parse(bytes.toString("utf8"));
    if (catalog.schema !== "axiom.validated-functions/v1" || catalog.workflows === null || typeof catalog.workflows !== "object")
        throw new RangeError("validated capability catalog is invalid");
    const query = queryValue.toLocaleLowerCase("en"), queryTokens = tokens(queryValue), records = [];
    for (const domain of domainValue === "all" ? ["game", "scene", "asset", "data"] : [domainValue]) {
        const values = catalog.workflows[domain];
        if (!Array.isArray(values))
            throw new RangeError(`validated capability catalog is missing ${domain}`);
        for (const value of values) {
            if (value === null || typeof value !== "object" || typeof value.id !== "string" || typeof value.name !== "string"
                || typeof value.capability !== "string" || typeof value.source !== "string")
                throw new RangeError("validated capability catalog record is invalid");
            const fields = {
                id: value.id.toLocaleLowerCase("en"), name: value.name.toLocaleLowerCase("en"),
                capability: value.capability.toLocaleLowerCase("en"), source: value.source.toLocaleLowerCase("en"),
                boundary: typeof value.boundary === "string" ? value.boundary.toLocaleLowerCase("en") : "", domain
            };
            let score = 0;
            const reasons = [];
            if (fields.id === query) {
                score += 1000;
                reasons.push("exact contract ID");
            }
            if (fields.name === query) {
                score += 800;
                reasons.push("exact function name");
            }
            if (fields.capability === query) {
                score += 600;
                reasons.push("exact capability");
            }
            for (const token of queryTokens) {
                if (fields.name.includes(token)) {
                    score += 40;
                    reasons.push(`name:${token}`);
                }
                if (fields.capability.includes(token)) {
                    score += 32;
                    reasons.push(`capability:${token}`);
                }
                if (fields.domain.includes(token)) {
                    score += 24;
                    reasons.push(`domain:${token}`);
                }
                if (fields.boundary.includes(token)) {
                    score += 16;
                    reasons.push(`boundary:${token}`);
                }
                if (fields.source.includes(token)) {
                    score += 8;
                    reasons.push(`source:${token}`);
                }
                if (fields.id.includes(token)) {
                    score += 6;
                    reasons.push(`id:${token}`);
                }
            }
            if (score > 0)
                records.push(Object.freeze({
                    id: value.id, name: value.name, domain, capability: value.capability, source: value.source,
                    boundary: typeof value.boundary === "string" ? value.boundary : null,
                    classification: value.classification === "explicit" ? "explicit" : "legacy-inferred",
                    score, reasons: Object.freeze([...new Set(reasons)])
                }));
        }
    }
    records.sort((left, right) => right.score - left.score || left.id.localeCompare(right.id, "en"));
    return Object.freeze({
        format: "AXCAPSEARCH1", query: queryValue, domain: domainValue,
        catalogHash: createHash("sha256").update(bytes).digest("hex"),
        totalMatches: records.length, matches: Object.freeze(records.slice(0, limitValue))
    });
}
function compositionText(value, field, minimum = 1, maximum = 2048) {
    if (typeof value !== "string" || value.trim() !== value || value.length < minimum || value.length > maximum)
        throw new TypeError(`${field} must be a trimmed string between ${minimum} and ${maximum} characters`);
    return value;
}
/** AX-TOOL-CAP-014 */
export function evaluateValidatedCapabilityCompositions(requestIdValue, searchesValue, attemptsValue) {
    const requestId = compositionText(requestIdValue, "requestId", 1, 64);
    if (!/^AX-REQ-\d{8}-[A-Z0-9]{4,16}$/u.test(requestId) || !Array.isArray(searchesValue) || searchesValue.length < 1
        || searchesValue.length > 64 || !Array.isArray(attemptsValue) || attemptsValue.length < 1 || attemptsValue.length > 32)
        throw new RangeError("capability composition evaluation inputs are invalid");
    const catalogHash = searchesValue[0]?.catalogHash;
    if (typeof catalogHash !== "string" || !/^[a-f0-9]{64}$/u.test(catalogHash))
        throw new RangeError("capability composition catalog hash is invalid");
    const matches = new Map(), searchHashes = [];
    for (const [index, search] of searchesValue.entries()) {
        if (search === null || typeof search !== "object" || search.format !== "AXCAPSEARCH1"
            || search.catalogHash !== catalogHash || !Array.isArray(search.matches))
            throw new RangeError(`capability composition search ${index} is invalid or from another catalog`);
        const canonical = JSON.stringify(search);
        searchHashes.push(createHash("sha256").update(canonical).digest("hex"));
        for (const match of search.matches) {
            if (match === null || typeof match !== "object" || typeof match.id !== "string" || typeof match.name !== "string"
                || !DOMAINS.has(match.domain) || typeof match.capability !== "string" || typeof match.source !== "string")
                throw new RangeError(`capability composition search ${index} contains an invalid match`);
            const prior = matches.get(match.id);
            if (prior !== undefined && JSON.stringify(prior) !== JSON.stringify(match))
                throw new RangeError(`capability composition match ${match.id} is inconsistent`);
            matches.set(match.id, match);
        }
    }
    const attempts = attemptsValue.map((attempt, attemptIndex) => {
        if (attempt === null || typeof attempt !== "object" || Array.isArray(attempt)
            || Object.keys(attempt).sort().join("|") !== "blockingConstraints|capabilityIds|rationale")
            throw new RangeError(`compositionAttempts[${attemptIndex}] is not canonical`);
        if (!Array.isArray(attempt.capabilityIds) || attempt.capabilityIds.length > 16
            || !Array.isArray(attempt.blockingConstraints) || attempt.blockingConstraints.length < 1
            || attempt.blockingConstraints.length > COMPOSITION_CONSTRAINTS.size)
            throw new RangeError(`compositionAttempts[${attemptIndex}] has invalid bounds`);
        const capabilityIds
        = attempt.capabilityIds.map((id, index) => compositionText(id, `compositionAttempts[${attemptIndex}].capabilityIds[${index}]`, 1, 64));
        if (new Set(capabilityIds).size !== capabilityIds.length)
            throw new RangeError(`compositionAttempts[${attemptIndex}] repeats a capability`);
        const blockingConstraints = attempt.blockingConstraints
            .map((constraint, index) => compositionText(constraint, `compositionAttempts[${attemptIndex}].blockingConstraints[${index}]`, 1, 32));
        if (new Set(blockingConstraints).size !== blockingConstraints.length
            || blockingConstraints.some(constraint => !COMPOSITION_CONSTRAINTS.has(constraint)))
            throw new RangeError(`compositionAttempts[${attemptIndex}] contains an invalid blocking constraint`);
        if ((capabilityIds.length === 0) !== blockingConstraints.includes("no-approved-match"))
            throw new RangeError("no-approved-match must be used exactly when an attempt has no capabilities");
        const components = capabilityIds.map(id => {
            const match = matches.get(id);
            if (match === undefined)
                throw new RangeError(`composition capability ${id} was not present in the recorded near matches`);
            return Object.freeze({ id: match.id, name: match.name, domain: match.domain, capability: match.capability,
                source: match.source, boundary: match.boundary ?? null, classification: match.classification });
        });
        return Object.freeze({ capabilityIds: Object.freeze(capabilityIds), blockingConstraints: Object.freeze(blockingConstraints),
            rationale: compositionText(attempt.rationale, `compositionAttempts[${attemptIndex}].rationale`, 20),
            result: "cannot-compose", components: Object.freeze(components) });
    });
    const evidence = { format: "AXCAPCOMP1", requestId, catalogHash, searchHashes: Object.freeze(searchHashes),
        attempts: Object.freeze(attempts) };
    const evidenceHash = createHash("sha256").update(JSON.stringify(evidence)).digest("hex");
    return Object.freeze({ ...evidence, evidenceHash });
}
