export function projectReviewedRetryPresentation(authority) {
    const complete = authority !== null && typeof authority === "object"
        && typeof authority.projectId === "string" && typeof authority.requirementId === "string"
        && typeof authority.originatingCommandId === "string" && Array.isArray(authority.targets)
        && authority.targets.length > 0 && Number.isSafeInteger(authority.expectedProjectRevision)
        && typeof authority.lockTupleHash === "string" && /^[a-f0-9]{64}$/u.test(authority.lockTupleHash);
    return Object.freeze(complete
        ? { enabled: true, guidance: "Review the exact originating command preview before retrying." }
        : { enabled: false, guidance: "Open the originating Project requirement before retrying; this request card is not command authority." });
}
