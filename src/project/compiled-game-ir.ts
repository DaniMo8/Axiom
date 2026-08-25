import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { projectStableIdKey, type ProjectStableId } from "./project-domain-identity.ts";
import type { NormalizedProjectDocument } from "./project-dual-read.ts";
import { assertProjectReferenceClosure, type ProjectReferenceClosure } from "./project-reference-closure.ts";
import { deriveProjectRuntimeInputTrace } from "./project-runtime-input-trace.ts";
import type { ProjectManifestBuildSettingsV2, ProjectManifestCapabilityLockEntryV2 } from "./project-manifest-v2.ts";
export interface CompiledGameIrDocument {
    readonly id: ProjectStableId;
    readonly name: string;
    readonly kind: string;
    readonly payload: unknown;
    readonly payloadHash: string;
}
export interface CompiledGameIr {
    readonly format: "AXGAMEIR1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly entryGameKey: string;
    readonly startSceneKey: string;
    readonly closureHash: string;
    readonly capabilities: readonly ProjectManifestCapabilityLockEntryV2[];
    readonly documents: readonly CompiledGameIrDocument[];
    readonly digest: string;
}
export interface ApprovedCapabilityEvidenceBinding {
    readonly contractId: string;
    readonly version: string;
    readonly evidenceHash: string;
    readonly approvalStatus: "APPROVED";
}
const CAPABILITY = /^AX-(?:[A-Z0-9]+-)+\d+$/u,
SEMVER = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u, SHA256 = /^[a-f0-9]{64}$/u, LIMITS = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
function freezeGraph(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freezeGraph(child);
    return Object.freeze(value);
}
function validateCompiledCapabilities(value:
readonly ProjectManifestCapabilityLockEntryV2[], requireFrozen: boolean): readonly ProjectManifestCapabilityLockEntryV2[] {
    if (!Array.isArray(value) || requireFrozen && !Object.isFrozen(value) || value.length > 65535)
        throw new TypeError("compiled game capability lock is invalid");
    let prior = "";
    for (const entry of value) {
        if (entry === null || typeof entry !== "object" || requireFrozen && !Object.isFrozen(entry)
            || Object.keys(entry).sort().join("|") !== "contractId|evidenceHash|version"
            || !CAPABILITY.test(entry.contractId) || !SEMVER.test(entry.version) || !SHA256.test(entry.evidenceHash)
            || prior !== "" && prior.localeCompare(entry.contractId, "en") >= 0)
            throw new TypeError("compiled game capability lock is invalid, duplicated, or unsorted");
        prior = entry.contractId;
    }
    return value;
}
/** AX-PRJ-158 */
export async function compileGameIr(project: NormalizedProjectDocument, closure: ProjectReferenceClosure, buildSettings: ProjectManifestBuildSettingsV2,
approvedEvidence: readonly ApprovedCapabilityEvidenceBinding[], adapter: ProjectSha256Adapter): Promise<CompiledGameIr> {
    if (buildSettings.entryGameId === null || buildSettings.startSceneId === null)
        throw new Error("compiled game requires explicit portable entry Game and start Scene authority");
    const runtime = await deriveProjectRuntimeInputTrace(project, buildSettings.entryGameId, adapter);
    assertProjectReferenceClosure(closure, closure.domainRevisions);
    if (runtime.startSceneKey !== `scene:${buildSettings.startSceneId}` || !Object.isFrozen(buildSettings.capabilityLock)
        || !Object.isFrozen(approvedEvidence) || approvedEvidence.length !== buildSettings.capabilityLock.length)
        throw new Error("compiled game build authority or approved evidence is mismatched");
    validateCompiledCapabilities(buildSettings.capabilityLock, true);
    const evidenceById = new Map<string, ApprovedCapabilityEvidenceBinding>();
    for (const evidence of approvedEvidence) {
        if (!Object.isFrozen(evidence) || Object.keys(evidence).sort().join("|")
            !== "approvalStatus|contractId|evidenceHash|version" || evidence.approvalStatus !== "APPROVED"
            || !CAPABILITY.test(evidence.contractId) || !SEMVER.test(evidence.version) || !SHA256.test(evidence.evidenceHash)
            || evidenceById.has(evidence.contractId))
            throw new TypeError("compiled game approved capability evidence is invalid");
        evidenceById.set(evidence.contractId, evidence);
    }
    const capabilities = Object.freeze(buildSettings.capabilityLock.map(lock => {
        const evidence = evidenceById.get(lock.contractId);
        if (evidence === undefined || evidence.version !== lock.version || evidence.evidenceHash !== lock.evidenceHash)
            throw new Error(`compiled game capability ${lock.contractId} lacks exact approved evidence`);
        return Object.freeze({ contractId: lock.contractId, version: lock.version, evidenceHash: lock.evidenceHash });
    }));
    const byKey = new Map(project.documents.map(document =>
    [projectStableIdKey(document.id), document] as const)), resources = new Set(closure.resources.map(resource => projectStableIdKey(resource.id)));
    if ([...byKey.keys()].some(key => !resources.has(key)))
        throw new Error("compiled game closure omits an authored document");
    const reachable = new Set<string>([runtime.entryGameKey!]), queue = [runtime.entryGameKey!];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const source = queue[cursor]!;
        for (const edge of closure.edges)
            if (projectStableIdKey(edge.source) === source) {
                const target = projectStableIdKey(edge.target);
                if (!reachable.has(target)) {
                    reachable.add(target);
                    queue.push(target);
                }
            }
    }
    if (!reachable.has(runtime.startSceneKey!))
        throw new Error("compiled game start Scene is unreachable");
    const documents = Object.freeze([...reachable].filter(key => byKey.has(key)).sort().map(key => {
        const document = byKey.get(key)!;
        return Object.freeze({ id: document.id, name: document.name, kind: document.kind,
            payload: document.payload, payloadHash: document.payloadHash });
    })), body = Object.freeze({ format: "AXGAMEIR1" as const, projectId: project.projectId,
        projectRevision: project.projectRevision, entryGameKey: runtime.entryGameKey!, startSceneKey: runtime.startSceneKey!,
        closureHash: closure.digest,
        capabilities, documents }), digest = await sha256ProjectBytes(new TextEncoder().encode(canonicalizeProjectValue(body, LIMITS)), adapter);
    return Object.freeze({ ...body, digest });
}
/** AX-PRJ-159 */
export function encodeGameIr(value: CompiledGameIr): Uint8Array {
    if (!Object.isFrozen(value) || value.format !== "AXGAMEIR1" || !/^[0-9a-f]{64}$/u.test(value.digest)
        || !Object.isFrozen(value.documents) || !Object.isFrozen(value.capabilities))
        throw new TypeError("compiled game IR is invalid");
    validateCompiledCapabilities(value.capabilities, true);
    return new TextEncoder().encode(canonicalizeProjectValue(value, LIMITS));
}
/** AX-PRJ-160 */
export async function decodeGameIr(bytes: Uint8Array, adapter: ProjectSha256Adapter): Promise<CompiledGameIr> {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes)
        throw new RangeError("compiled game IR bytes are invalid");
    const owned = bytes.slice(), decoded = decodeCanonicalProjectValue(owned, LIMITS) as CompiledGameIr, record = decoded as unknown as Record<string, unknown>;
    if (record["format"] !== "AXGAMEIR1" || typeof record["digest"] !== "string" || !Array.isArray(record["capabilities"]))
        throw new TypeError("compiled game IR shape is invalid");
    validateCompiledCapabilities(record["capabilities"] as ProjectManifestCapabilityLockEntryV2[], false);
    const { digest, ...body } = decoded, actual = await sha256ProjectBytes(new TextEncoder()
        .encode(canonicalizeProjectValue(body, LIMITS)), adapter), canonical = new TextEncoder().encode(canonicalizeProjectValue(decoded, LIMITS));
    if (digest !== actual || canonical.byteLength !== owned.byteLength || canonical.some((byte, index) => byte !== owned[index]))
        throw new Error("compiled game IR digest or canonical bytes are invalid");
    return freezeGraph(decoded) as CompiledGameIr;
}
