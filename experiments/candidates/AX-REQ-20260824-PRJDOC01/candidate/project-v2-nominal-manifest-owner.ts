import { canonicalizeProjectValue } from "../../../../src/project/project-canonical.ts";
import {
    validateProjectManifestV2,
    type ProjectManifestV2
} from "../../../../src/project/project-manifest-v2.ts";

/**
 * Experimental nominal authority only. The intentionally empty public object
 * is not a brand: authenticity and lifecycle live exclusively in this module.
 */
export interface ProjectV2NominalManifestOwnerCandidate {}

interface ManifestOwnerState {
    status: "live" | "consumed" | "destroyed";
    readonly manifest: ProjectManifestV2;
    readonly canonicalBytes: Uint8Array;
}

export interface ConsumedProjectV2ManifestCandidate {
    readonly manifest: ProjectManifestV2;
    readonly canonicalBytes: Uint8Array;
}

const LIMITS = Object.freeze({ maximumDepth: 16, maximumNodes: 300000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 });
const states = new WeakMap<ProjectV2NominalManifestOwnerCandidate, ManifestOwnerState>();

function stateOf(owner: ProjectV2NominalManifestOwnerCandidate): ManifestOwnerState {
    if (typeof owner !== "object" || owner === null)
        throw new TypeError("project Manifest owner is foreign");
    const state = states.get(owner);
    if (state === undefined)
        throw new TypeError("project Manifest owner is foreign");
    return state;
}

/** Hostile boundary: invokes the canonical Manifest-v2 validator exactly once. */
export function issueProjectV2NominalManifestOwner(
    rawManifest: unknown
): ProjectV2NominalManifestOwnerCandidate {
    const manifest = validateProjectManifestV2(rawManifest);
    const canonicalBytes = new TextEncoder().encode(canonicalizeProjectValue(manifest, LIMITS));
    const owner = Object.freeze({}) as ProjectV2NominalManifestOwnerCandidate;
    states.set(owner, { status: "live", manifest, canonicalBytes });
    return owner;
}

/** Raw-object convenience boundary; still performs the complete hostile scan. */
export function validateAndConsumeProjectV2Manifest(
    rawManifest: unknown
): ConsumedProjectV2ManifestCandidate {
    const owner = issueProjectV2NominalManifestOwner(rawManifest);
    const state = stateOf(owner);
    return consumeProjectV2NominalManifestOwner(owner,
        state.manifest.projectId, state.manifest.projectRevision);
}

/** One-use handoff. The exact expected revision is part of consumption authority. */
export function consumeProjectV2NominalManifestOwner(
    owner: ProjectV2NominalManifestOwnerCandidate,
    expectedProjectId: string,
    expectedProjectRevision: number
): ConsumedProjectV2ManifestCandidate {
    const state = stateOf(owner);
    if (state.status === "consumed")
        throw new Error("project Manifest owner was already consumed");
    if (state.status === "destroyed")
        throw new Error("project Manifest owner is destroyed");
    if (state.manifest.projectId !== expectedProjectId
        || state.manifest.projectRevision !== expectedProjectRevision)
        throw new Error("project Manifest owner revision binding does not match");
    state.status = "consumed";
    return Object.freeze({ manifest: state.manifest, canonicalBytes: state.canonicalBytes.slice() });
}

export function destroyProjectV2NominalManifestOwner(
    owner: ProjectV2NominalManifestOwnerCandidate
): void {
    const state = stateOf(owner);
    if (state.status === "consumed")
        throw new Error("project Manifest owner was already consumed");
    state.status = "destroyed";
}
