const HASH = /^[a-f0-9]{64}$/u;
const CONTRACT = /^AX-[A-Z]{3}-\d{3}$/u;
const UUID7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const canonical = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
function exact(value: any, keys: string[], label: string) {
    if (value === null || typeof value !== "object" || Array.isArray(value) || !Object.isFrozen(value)
        || Object.keys(value).sort().join("|") !== [...keys].sort().join("|")) throw new TypeError(`${label} is invalid`);
}
function reference(value: any, label: string) {
    exact(value, ["path", "sha256"], label);
    if (typeof value.path !== "string" || value.path.includes("\\") || value.path.startsWith("/")
        || value.path.split("/").includes("..") || !HASH.test(value.sha256)) throw new RangeError(`${label} is invalid`);
}
/** AX-TOOL-CAP-032 */
export function createAggregateEvidenceReleaseAuthority(digest: (value: string) => string) {
    if (typeof digest !== "function" || !Object.isFrozen(digest)) throw new TypeError("digest adapter is invalid");
    const load = (input: any) => {
        exact(input, ["format", "releaseId", "releases"], "aggregate release");
        if (input.format !== "AXCAPAGGLOAD1" || !UUID7.test(input.releaseId) || !Array.isArray(input.releases)
            || !Object.isFrozen(input.releases) || input.releases.length < 1 || input.releases.length > 256)
            throw new RangeError("aggregate release is invalid");
        const releases = input.releases.map((row: any, index: number) => {
            exact(row, ["contractId", "releaseId", "pFinal", "pTemplate", "outputInventory", "evidenceSha256"], "release row");
            reference(row.pFinal, "P-final"); reference(row.pTemplate, "P-template");
            if (!CONTRACT.test(row.contractId) || row.releaseId !== input.releaseId || !Array.isArray(row.outputInventory)
                || !Object.isFrozen(row.outputInventory) || row.outputInventory.length < 1 || row.outputInventory.length > 4096
                || index > 0
                    && input.releases[index - 1].contractId.localeCompare(row.contractId, "en") >= 0) {
                throw new RangeError("mixed, missing, or unsorted release");
            }
            row.outputInventory.forEach((item: any) => reference(item, "output inventory"));
            const evidenceSha256 = digest(canonical({ pFinal: row.pFinal, pTemplate: row.pTemplate,
                outputInventory: row.outputInventory }));
            if (!HASH.test(evidenceSha256) || evidenceSha256 !== row.evidenceSha256) throw new Error("evidence chain substitution detected");
            return Object.freeze({ contractId: row.contractId, releaseId: row.releaseId, pFinal: row.pFinal,
                pTemplate: row.pTemplate, outputInventory: row.outputInventory, evidenceSha256 });
        });
        const aggregatePublicationSha256 = digest(canonical({ releaseId: input.releaseId, releases }));
        if (!HASH.test(aggregatePublicationSha256)) throw new Error("aggregate digest is invalid");
        return Object.freeze({ format: "AXCAPAGGRELEASE1", releaseId: input.releaseId,
            aggregatePublicationSha256, releases: Object.freeze(releases) });
    };
    const bindProjectLock = (release: any, projectId: string, expectedRevision: number) => {
        if (release?.format !== "AXCAPAGGRELEASE1" || !HASH.test(release.aggregatePublicationSha256)
            || !UUID7.test(projectId) || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0
            || expectedRevision === Number.MAX_SAFE_INTEGER) throw new RangeError("Project aggregate binding is invalid");
        return Object.freeze({ format: "AXPROJECTAGGADOPT1", projectId, expectedRevision,
            nextRevision: expectedRevision + 1, releaseId: release.releaseId,
            aggregatePublicationSha256: release.aggregatePublicationSha256 });
    };
    return Object.freeze({ load, bindProjectLock });
}
