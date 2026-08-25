import { canonicalizeProjectValue } from "./project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { projectStableIdKey, validateProjectStableId, type ProjectStableId } from "./project-domain-identity.ts";
import { assertProjectReferenceClosure,
createProjectReferenceClosure, type ProjectDomainRevisions, type ProjectReferenceClosure } from "./project-reference-closure.ts";
import type { WorldEntityDeletePreview } from "../world/world-scene-session.ts";
export type ProjectReferenceRepairAction = "replace" | "trash" | "delete" | "migrate";
export interface ProjectReferenceRewrite {
    readonly source: ProjectStableId;
    readonly fieldPath: string;
    readonly from: ProjectStableId;
    readonly to: ProjectStableId;
}
export interface ProjectReferenceRepairBlocker {
    readonly source: ProjectStableId;
    readonly fieldPath: string;
    readonly target: ProjectStableId;
    readonly reason: "incoming-reference";
}
export interface ProjectReferenceRepairPlan {
    readonly format: "AXREFREPAIR1";
    readonly action: ProjectReferenceRepairAction;
    readonly target: ProjectStableId;
    readonly replacement: ProjectStableId | null;
    readonly closureDigest: string;
    readonly domainRevisions: ProjectDomainRevisions;
    readonly rewrites: readonly ProjectReferenceRewrite[];
    readonly blockers: readonly ProjectReferenceRepairBlocker[];
    readonly planDigest: string;
}
const LIMITS = { maximumDepth: 16, maximumNodes: 1000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 16777216 } as const;
async function verifiedClosure(value: ProjectReferenceClosure, adapter: ProjectSha256Adapter): Promise<ProjectReferenceClosure> {
    const recreated = await createProjectReferenceClosure(value.domainRevisions, value.resources, value.edges, adapter);
    if (recreated.digest !== value.digest || canonicalizeProjectValue(recreated.findings, LIMITS)
        !== canonicalizeProjectValue(value.findings, LIMITS))
        throw new Error("project repair closure evidence is invalid");
    assertProjectReferenceClosure(recreated, recreated.domainRevisions);
    return recreated;
}
function body(plan: Omit<ProjectReferenceRepairPlan, "planDigest">): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(plan, LIMITS));
}
/** AX-PRJ-186 */
export async function createProjectReferenceRepairPlan(closureValue: ProjectReferenceClosure, action: ProjectReferenceRepairAction,
targetValue: ProjectStableId, replacementValue: ProjectStableId | null, adapter: ProjectSha256Adapter): Promise<ProjectReferenceRepairPlan> {
    if (!["replace", "trash", "delete", "migrate"].includes(action))
        throw new RangeError("project repair action is invalid");
    const closure = await verifiedClosure(closureValue, adapter), target = validateProjectStableId(targetValue), replacement = replacementValue
        === null ? null : validateProjectStableId(replacementValue), keys = new Set(closure.resources.map(resource => projectStableIdKey(resource.id)));
    if (!keys.has(projectStableIdKey(target)) || (["replace", "migrate"].includes(action)) !== (replacement !== null)
        || replacement !== null && (!keys.has(projectStableIdKey(replacement)) || replacement.kind !== target.kind
            || replacement.value === target.value))
        throw new Error("project repair target or replacement is invalid");
    const incoming = closure.edges.filter(edge => projectStableIdKey(edge.target)
        === projectStableIdKey(target)), rewrites = Object.freeze((replacement === null ? [] : incoming.map(edge => Object.freeze({ source: edge.source,
        fieldPath: edge.fieldPath, from: target, to: replacement }))).sort((a, b) => `${projectStableIdKey(a.source)}@${a.fieldPath}`
        .localeCompare(`${projectStableIdKey(b.source)}@${b.fieldPath}`))), blockers = Object.freeze((replacement === null
        ? incoming.map(edge => Object.freeze({ source: edge.source, fieldPath: edge.fieldPath, target,
            reason: "incoming-reference" as const })) : []).sort((a, b) => `${projectStableIdKey(a.source)}@${a.fieldPath}`
        .localeCompare(`${projectStableIdKey(b.source)}@${b.fieldPath}`))), plan = Object.freeze({ format: "AXREFREPAIR1" as const,
        action, target, replacement, closureDigest: closure.digest, domainRevisions: closure.domainRevisions, rewrites, blockers });
    return Object.freeze({ ...plan, planDigest: await sha256ProjectBytes(body(plan), adapter) });
}
/** AX-PRJ-187 */
export async function assertProjectReferenceRepairPlan(plan:
ProjectReferenceRepairPlan, closureValue: ProjectReferenceClosure, adapter: ProjectSha256Adapter): Promise<void> {
    if (!Object.isFrozen(plan) || plan.format !== "AXREFREPAIR1" || !Object.isFrozen(plan.rewrites)
        || !Object.isFrozen(plan.blockers))
        throw new TypeError("project reference repair plan is mutable or foreign");
    const expected = await createProjectReferenceRepairPlan(closureValue, plan.action, plan.target, plan.replacement, adapter);
    if (canonicalizeProjectValue(expected, LIMITS) !== canonicalizeProjectValue(plan, LIMITS))
        throw new Error("project reference repair plan is stale or altered");
}
/** AX-PRJ-188 */
export async function createProjectSceneDeleteRepairPlan(closure:
ProjectReferenceClosure, preview: WorldEntityDeletePreview, adapter: ProjectSha256Adapter): Promise<ProjectReferenceRepairPlan> {
    if (!Object.isFrozen(preview) || preview.deletedEntityIds.length < 1
        || !preview.deletedEntityIds.includes(preview.rootEntityId))
        throw new TypeError("Scene delete preview is invalid for project repair");
    return createProjectReferenceRepairPlan(closure, "delete", Object.freeze({ kind: "entity", value: preview.rootEntityId }), null, adapter);
}
/** AX-PRJ-189 */
export async function createProjectAssetRepairPlan(closure: ProjectReferenceClosure, action:
ProjectReferenceRepairAction, assetId: string, replacementAssetId: string | null, adapter: ProjectSha256Adapter): Promise<ProjectReferenceRepairPlan> {
    if (!/^[0-9a-f]{32}$/u.test(assetId) || replacementAssetId !== null && !/^[0-9a-f]{32}$/u.test(replacementAssetId))
        throw new RangeError("Asset repair identity is invalid");
    return createProjectReferenceRepairPlan(closure, action, Object.freeze({
        kind: "asset", value: assetId
    }), replacementAssetId === null ? null : Object.freeze({ kind: "asset", value: replacementAssetId }), adapter);
}
