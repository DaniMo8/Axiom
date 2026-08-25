import { canonicalizeProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { encodeProjectFile } from "./project-document.ts";
import { finalizeProjectPackageV2, encodeProjectPackageV2, type ProjectPackageV2 } from "./project-package-v2.ts";
import { createProjectV1MigrationPlan, reconstructProjectEnvelopeV1 } from "./project-v1-migration-plan.ts";
import { createProjectReferenceClosure, type ProjectReferenceClosure, type ProjectReferenceEdge } from "./project-reference-closure.ts";
import type { ProjectManifestBuildSettingsV2 } from "./project-manifest-v2.ts";
import type { ProjectEnvelopeV1 } from "./project-envelope.ts";
import type { ProjectStableId } from "./project-domain-identity.ts";
export interface ProjectV2PersistenceContext {
    readonly format: "AXIOMV2CONTEXT1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly blobGeneration: number;
    readonly buildSettings: ProjectManifestBuildSettingsV2;
    readonly referenceClosure: ProjectReferenceClosure;
}
export interface PreparedProjectV2PersistenceSnapshot {
    readonly format: "AXIOMV2SNAPSHOT1";
    readonly projectId: string;
    readonly projectRevision: number;
    readonly blobGeneration: number;
    readonly packageV2: ProjectPackageV2;
    readonly checkpointBytes: Uint8Array;
    readonly checkpointHash: string;
}
const LIMITS = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
/** AX-PRJ-163 */
export async function createProjectV2PersistenceContext(project:
ProjectEnvelopeV1, blobGeneration: number, resourceIds: readonly ProjectStableId[], edges:
readonly ProjectReferenceEdge[], buildSettings: ProjectManifestBuildSettingsV2, adapter: ProjectSha256Adapter): Promise<ProjectV2PersistenceContext> {
    if (!Number.isSafeInteger(blobGeneration) || blobGeneration < 0 || !Object.isFrozen(resourceIds)
        || !Object.isFrozen(edges))
        throw new TypeError("project v2 persistence context input is invalid");
    const revision = project.revision, resources
    = Object.freeze(resourceIds.map(id => Object.freeze({ id, revision }))), domainRevisions = Object.freeze({ game: revision, scene: revision,
        asset: revision, data: revision }), referenceClosure
        = await createProjectReferenceClosure(domainRevisions, resources, edges, adapter), plan = await createProjectV1MigrationPlan(project,
        adapter), packageV2 = await finalizeProjectPackageV2(plan, referenceClosure, buildSettings, adapter);
    return Object.freeze({ format: "AXIOMV2CONTEXT1", projectId: packageV2.manifest.projectId,
        projectRevision: packageV2.manifest.projectRevision, blobGeneration,
        buildSettings: packageV2.manifest.buildSettings, referenceClosure: packageV2.referenceClosure });
}
/** AX-PRJ-164 */
export async function prepareProjectV2PersistenceSnapshot(project: ProjectEnvelopeV1,
blobGeneration: number, context: ProjectV2PersistenceContext, adapter: ProjectSha256Adapter): Promise<PreparedProjectV2PersistenceSnapshot> {
    if (!Object.isFrozen(context) || context.format !== "AXIOMV2CONTEXT1" || context.projectId !== project.projectId
        || context.projectRevision !== project.revision || context.blobGeneration !== blobGeneration)
        throw new Error("project v2 persistence context is missing or stale");
    const plan = await createProjectV1MigrationPlan(project, adapter), packageV2 = await finalizeProjectPackageV2(plan,
    context.referenceClosure, context.buildSettings, adapter), reconstructed = await reconstructProjectEnvelopeV1(plan, adapter);
    if (canonicalizeProjectValue(reconstructed, LIMITS) !== canonicalizeProjectValue(project, LIMITS)
        || packageV2.manifest.projectId !== context.projectId
        || packageV2.manifest.projectRevision !== context.projectRevision
        || packageV2.referenceClosure.digest !== context.referenceClosure.digest)
        throw new Error("project v2 persistence snapshot does not preserve its source authority");
    const checkpointBytes = await encodeProjectPackageV2(packageV2, adapter), checkpointHash = await sha256ProjectBytes(checkpointBytes, adapter);
    if (await sha256ProjectBytes(encodeProjectFile(reconstructed), adapter) !== plan.receipt.sourceHash)
        throw new Error("project v2 persistence snapshot source hash changed");
    return Object.freeze({ format: "AXIOMV2SNAPSHOT1", projectId: context.projectId,
        projectRevision: context.projectRevision, blobGeneration, packageV2,
        checkpointBytes, checkpointHash });
}
