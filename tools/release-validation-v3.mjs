import { createHash } from "node:crypto";

const HASH = /^[a-f0-9]{64}$/u;
const REQUIRED_RECOVERY = ["audio-denial", "browser", "offline", "storage-failure", "webgl-loss"];
const REQUIRED_ACCESSIBILITY = ["captions", "contrast", "keyboard", "localization-expansion", "reduced-motion", "reflow",
    "remapping", "rtl", "screen-reader"];
const REQUIRED_CORPORA = ["asset", "data", "dependency", "entity", "graph"];
const canonical = value => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
function exact(value, keys, label) {
    if (value === null || typeof value !== "object" || Array.isArray(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new RangeError(`${label} is not canonical`);
}
function namedResults(rows, required, label, allowExternal) {
    if (!Array.isArray(rows) || rows.length !== required.length) throw new RangeError(`${label} evidence is incomplete`);
    const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name));
    if (sorted.map(row => row.name).join("|") !== required.join("|")) throw new RangeError(`${label} evidence is incomplete`);
    for (const row of sorted) {
        exact(row, ["name", "status", "evidenceSha256"], `${label} row`);
        if (!HASH.test(row.evidenceSha256) || !["pass", ...(allowExternal ? ["pending-external"] : [])].includes(row.status))
            throw new RangeError(`${label} result is invalid`);
    }
    return sorted;
}

/** AX-TOOL-CAP-036 */
export function verifyReleaseValidationEvidence(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > 1048576)
        throw new TypeError("release validation evidence bytes are invalid");
    const value = JSON.parse(Buffer.from(bytes).toString("utf8"));
    exact(value, ["format", "platforms", "performance", "resources", "corpora", "recovery", "accessibility", "security"],
        "release validation evidence");
    if (value.format !== "AXRELEASEVALIDATION3" || canonical(value).toString("utf8") !== Buffer.from(bytes).toString("utf8"))
        throw new RangeError("release validation evidence is not canonical");
    if (!Array.isArray(value.platforms) || value.platforms.length !== 3) throw new RangeError("platform evidence is incomplete");
    const platforms = [...value.platforms].sort((a, b) => a.platform.localeCompare(b.platform));
    if (platforms.map(row => row.platform).join("|") !== "linux|macos|windows") throw new RangeError("platform evidence is incomplete");
    for (const row of platforms) {
        exact(row, ["platform", "firstBuildSha256", "repeatBuildSha256", "evidenceSha256", "status"], "platform row");
        if (![row.firstBuildSha256, row.repeatBuildSha256, row.evidenceSha256].every(HASH.test.bind(HASH))
            || !["pass", "pending-external"].includes(row.status)
            || (row.status === "pass" && row.firstBuildSha256 !== row.repeatBuildSha256))
            throw new RangeError("platform determinism result is invalid");
    }
    exact(value.performance, ["calibrated", "budgetMs", "observedP95Ms", "evidenceSha256"], "performance");
    if (value.performance.calibrated !== true || !(value.performance.budgetMs > 0)
        || !(value.performance.observedP95Ms >= 0) || value.performance.observedP95Ms > value.performance.budgetMs
        || !HASH.test(value.performance.evidenceSha256)) throw new RangeError("performance budget is not calibrated or passing");
    exact(value.resources, ["peakBytes", "budgetBytes", "cancelled", "longSessionStable", "evidenceSha256"], "resources");
    if (!Number.isSafeInteger(value.resources.peakBytes) || !Number.isSafeInteger(value.resources.budgetBytes)
        || value.resources.peakBytes < 0 || value.resources.peakBytes > value.resources.budgetBytes
        || value.resources.cancelled !== true || value.resources.longSessionStable !== true
        || !HASH.test(value.resources.evidenceSha256)) throw new RangeError("resource conservation evidence failed");
    const corpora = namedResults(value.corpora, REQUIRED_CORPORA, "corpus", false);
    const recovery = namedResults(value.recovery, REQUIRED_RECOVERY, "recovery", false);
    const accessibility = namedResults(value.accessibility, REQUIRED_ACCESSIBILITY, "accessibility", true);
    exact(value.security, ["dependencyAudit", "licenseReview", "provenanceReview", "evidenceSha256"], "security");
    if (![value.security.dependencyAudit, value.security.licenseReview, value.security.provenanceReview].every(result => result === "pass")
        || !HASH.test(value.security.evidenceSha256)) throw new RangeError("security, license, or provenance review failed");
    const pendingExternal = [...platforms, ...accessibility].filter(row => row.status === "pending-external")
        .map(row => `${"platform" in row ? "platform" : "accessibility"}:${"platform" in row ? row.platform : row.name}`);
    return Object.freeze({ format: "AXRELEASEVALIDATIONRECEIPT3", evidenceSha256: hash(bytes),
        softwareValidation: "pass", releaseStatus: pendingExternal.length === 0 ? "pass" : "pending-external",
        pendingExternal: Object.freeze(pendingExternal), verifiedRows: corpora.length + recovery.length + accessibility.length + platforms.length });
}
