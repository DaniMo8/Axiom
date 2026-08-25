import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "./project-canonical.ts";
import { projectStableIdKey } from "./project-domain-identity.ts";
import { decodeProjectManifestV2,
encodeProjectManifestV2, validateProjectManifestV2, type ProjectManifestBuildSettingsV2, type ProjectManifestV2 } from "./project-manifest-v2.ts";
import { assertProjectReferenceClosure, createProjectReferenceClosure, type ProjectReferenceClosure } from "./project-reference-closure.ts";
import { verifyProjectV1MigrationPlanIntegrity, type ProjectV1MigrationPlan } from "./project-v1-migration-plan.ts";
import type { ProjectSha256Adapter } from "./project-digest.ts";
export interface ProjectPackageV2 {
    readonly magic: "AXIOM_PROJECT_V2";
    readonly schemaVersion: 2;
    readonly manifest: ProjectManifestV2;
    readonly migrationPlan: ProjectV1MigrationPlan;
    readonly referenceClosure: ProjectReferenceClosure;
}
const LIMITS = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
function freezeGraph(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freezeGraph(child);
    return Object.freeze(value);
}
async function ownClosure(value: ProjectReferenceClosure, adapter: ProjectSha256Adapter): Promise<ProjectReferenceClosure> {
    const recreated = await createProjectReferenceClosure(value.domainRevisions, value.resources, value.edges, adapter);
    if (recreated.digest !== value.digest || canonicalizeProjectValue(recreated.findings, LIMITS)
        !== canonicalizeProjectValue(value.findings, LIMITS))
        throw new Error("project package reference closure is invalid");
    assertProjectReferenceClosure(recreated, recreated.domainRevisions);
    return recreated;
}
function roots(plan: ProjectV1MigrationPlan, kind: "game-document" | "scene" | "asset" | "data-schema") {
    return Object.freeze(plan.documents.filter(document => document.id.kind === kind).map(document => document.id)
        .sort((a, b) => projectStableIdKey(a).localeCompare(projectStableIdKey(b))));
}
function assertBuildEntryEdge(buildSettings: ProjectManifestBuildSettingsV2, closure: ProjectReferenceClosure): void {
    if (buildSettings.entryGameId === null)
        return;
    const source = `game-document:${buildSettings.entryGameId}`, target = `scene:${buildSettings.startSceneId}`;
    if (!closure.edges.some(edge => projectStableIdKey(edge.source) === source && projectStableIdKey(edge.target) === target))
        throw new Error("project package entry Game does not reference its start Scene");
}
/** AX-PRJ-145 */
export async function finalizeProjectPackageV2(plan: ProjectV1MigrationPlan,
closure: ProjectReferenceClosure, buildSettings: ProjectManifestBuildSettingsV2, adapter: ProjectSha256Adapter): Promise<ProjectPackageV2> {
    await verifyProjectV1MigrationPlanIntegrity(plan, adapter);
    const ownedClosure = await ownClosure(closure, adapter), resources = new Set(ownedClosure.resources.map(value => projectStableIdKey(value.id)));
    if (plan.documents.some(document => !resources.has(projectStableIdKey(document.id))))
        throw new Error("project package closure omits a migrated document");
    assertBuildEntryEdge(buildSettings, ownedClosure);
    const game = roots(plan, "game-document"), scene = roots(plan, "scene"), asset = roots(plan, "asset"), data = roots(plan, "data-schema"),
    blobIds = Object.freeze(plan.blobs.map(blob => blob.sha256)), totalBytes = plan.blobs.reduce((sum, blob) => sum + blob.byteLength, 0);
    const manifest = validateProjectManifestV2({ magic: "AXIOM_MANIFEST", schemaVersion: 2, projectId: plan.projectId,
        projectRevision: plan.projectRevision, game: { rootIds: game }, scene: { rootIds: scene }, asset: { rootIds: asset },
        data: { rootIds: data }, blobAuthority: { algorithm: "sha256", blobIds, totalBytes }, buildSettings,
        migration: { sourceSchemaVersion: 1, sourceHash: plan.receipt.sourceHash, migratedAtRevision: plan.projectRevision },
        referenceClosure: { digest: ownedClosure.digest, domainRevisions: ownedClosure.domainRevisions } });
    return Object.freeze({ magic: "AXIOM_PROJECT_V2", schemaVersion: 2, manifest, migrationPlan: plan,
        referenceClosure: ownedClosure });
}
/** AX-PRJ-146 */
export async function encodeProjectPackageV2(value: ProjectPackageV2, adapter: ProjectSha256Adapter): Promise<Uint8Array> {
    const validated = await validatePackage(value, adapter);
    return new TextEncoder().encode(canonicalizeProjectValue(validated, LIMITS));
}
async function validatePackage(value: ProjectPackageV2, adapter: ProjectSha256Adapter): Promise<ProjectPackageV2> {
    if (!Object.isFrozen(value) || value.magic !== "AXIOM_PROJECT_V2" || value.schemaVersion !== 2
        || Object.keys(value).sort().join(",") !== "magic,manifest,migrationPlan,referenceClosure,schemaVersion")
        throw new TypeError("project v2 package shape is invalid");
    const manifest = validateProjectManifestV2(value.manifest);
    await verifyProjectV1MigrationPlanIntegrity(value.migrationPlan, adapter);
    const closure = await ownClosure(value.referenceClosure, adapter);
    assertBuildEntryEdge(manifest.buildSettings, closure);
    if (manifest.projectId !== value.migrationPlan.projectId || manifest.projectRevision !== value.migrationPlan.projectRevision
        || manifest.migration.sourceHash !== value.migrationPlan.receipt.sourceHash
        || manifest.referenceClosure.digest !== closure.digest
        || canonicalizeProjectValue(manifest.referenceClosure.domainRevisions, LIMITS)
            !== canonicalizeProjectValue(closure.domainRevisions, LIMITS))
        throw new Error("project v2 package authorities disagree");
    const expectedRoots = [roots(value.migrationPlan, "game-document"), roots(value.migrationPlan, "scene"),
        roots(value.migrationPlan, "asset"), roots(value.migrationPlan, "data-schema")], actualRoots = [manifest.game.rootIds,
        manifest.scene.rootIds, manifest.asset.rootIds, manifest.data.rootIds];
    if (expectedRoots.some((expected, index) => canonicalizeProjectValue(expected, LIMITS)
        !== canonicalizeProjectValue(actualRoots[index], LIMITS)))
        throw new Error("project v2 package roots disagree");
    return Object.freeze({ magic: "AXIOM_PROJECT_V2", schemaVersion: 2, manifest,
        migrationPlan: value.migrationPlan, referenceClosure: closure });
}
/** AX-PRJ-147 */
export async function decodeProjectPackageV2(bytes: Uint8Array, adapter: ProjectSha256Adapter): Promise<ProjectPackageV2> {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes)
        throw new RangeError("project v2 package bytes are invalid");
    const owned = bytes.slice(), decoded = freezeGraph(decodeCanonicalProjectValue(owned,
    LIMITS)) as ProjectPackageV2, result = await validatePackage(decoded, adapter), canonical = await encodeProjectPackageV2(result, adapter);
    if (canonical.byteLength !== owned.byteLength || canonical.some((byte, index) => byte !== owned[index]))
        throw new Error("project v2 package bytes are not canonical");
    decodeProjectManifestV2(encodeProjectManifestV2(result.manifest));
    return result;
}
