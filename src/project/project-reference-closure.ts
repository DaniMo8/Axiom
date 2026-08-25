import { sha256ProjectBytes, type ProjectSha256Adapter } from "./project-digest.ts";
import { projectStableIdKey, validateProjectStableId, type ProjectStableId, type ProjectStableIdKind } from "./project-domain-identity.ts";
export type ProjectReferenceDomain = "game" | "scene" | "asset" | "data";
export interface ProjectReferenceResource {
    readonly id: ProjectStableId;
    readonly revision: number;
}
export interface ProjectReferenceEdge {
    readonly source: ProjectStableId;
    readonly target: ProjectStableId;
    readonly fieldPath: string;
}
export interface ProjectDomainRevisions {
    readonly game: number;
    readonly scene: number;
    readonly asset: number;
    readonly data: number;
}
export interface ProjectReferenceFinding {
    readonly source: ProjectStableId;
    readonly target: ProjectStableId;
    readonly fieldPath: string;
    readonly reason: "missing-target" | "illegal-direction";
}
export interface ProjectReferenceClosure {
    readonly format: "AXREFCLOSURE1";
    readonly domainRevisions: ProjectDomainRevisions;
    readonly resources: readonly ProjectReferenceResource[];
    readonly edges: readonly ProjectReferenceEdge[];
    readonly findings: readonly ProjectReferenceFinding[];
    readonly digest: string;
}
const PATH = /^\/(?:[A-Za-z0-9_.:-]+)(?:\/(?:[A-Za-z0-9_.:-]+))*$/u;
const SOURCE_KINDS = new Set<ProjectStableIdKind>(["game-document", "scene", "entity", "asset", "data-schema",
    "data-record", "component"]);
function domainOf(kind: ProjectStableIdKind): ProjectReferenceDomain | null {
    if (kind === "game-document")
        return "game";
    if (kind === "scene" || kind === "entity" || kind === "component")
        return "scene";
    if (kind === "asset")
        return "asset";
    if (kind === "data-schema" || kind === "data-record")
        return "data";
    return null;
}
function allowed(source: ProjectReferenceDomain, target: ProjectReferenceDomain): boolean {
    return source === "game" || source === "scene" && target !== "game"
        || source === "asset" && target === "asset" || source === "data" && target === "data";
}
function revisions(value: ProjectDomainRevisions): ProjectDomainRevisions {
    if (!Object.isFrozen(value) || Object.keys(value).sort().join(",") !== "asset,data,game,scene"
        || Object.values(value).some(item => !Number.isSafeInteger(item) || item < 0))
        throw new RangeError("project domain revisions are invalid");
    return Object.freeze({ game: value.game, scene: value.scene, asset: value.asset, data: value.data });
}
function ownEdge(edge: ProjectReferenceEdge): ProjectReferenceEdge {
    if (!Object.isFrozen(edge) || Object.keys(edge).sort().join(",") !== "fieldPath,source,target"
        || typeof edge.fieldPath !== "string" || edge.fieldPath.length > 512 || !PATH.test(edge.fieldPath))
        throw new TypeError("project reference edge is invalid");
    return Object.freeze({ source: validateProjectStableId(edge.source), target: validateProjectStableId(edge.target),
        fieldPath: edge.fieldPath });
}
function bodyBytes(domainRevisions: ProjectDomainRevisions,
resources: readonly ProjectReferenceResource[], edges: readonly ProjectReferenceEdge[], findings: readonly ProjectReferenceFinding[]): Uint8Array {
    return new TextEncoder().encode(JSON.stringify({ format: "AXREFCLOSURE1", domainRevisions, resources, edges, findings }));
}
/** AX-PRJ-140 */
export async function createProjectReferenceClosure(domainRevisions: ProjectDomainRevisions, resources:
readonly ProjectReferenceResource[], edges: readonly ProjectReferenceEdge[], adapter: ProjectSha256Adapter): Promise<ProjectReferenceClosure> {
    const ownedRevisions = revisions(domainRevisions);
    if (!Object.isFrozen(resources) || resources.length > 300000 || !Object.isFrozen(edges) || edges.length > 1000000
        || typeof adapter !== "function")
        throw new RangeError("project reference closure input is invalid");
    const byKey = new Map<string, ProjectReferenceResource>(), rawValues = new Set<string>();
    for (const resource of resources) {
        if (!Object.isFrozen(resource) || Object.keys(resource).join(",") !== "id,revision"
            || !Number.isSafeInteger(resource.revision) || resource.revision < 0)
            throw new TypeError("project reference resource is invalid");
        const id = validateProjectStableId(resource.id), key = projectStableIdKey(id);
        if (!SOURCE_KINDS.has(id.kind) || byKey.has(key) || rawValues.has(id.value))
            throw new RangeError("project reference resource identity is invalid or duplicated");
        const owned = Object.freeze({ id, revision: resource.revision });
        byKey.set(key, owned);
        rawValues.add(id.value);
    }
    const ownedResources = Object.freeze([...byKey.values()].sort((a, b) => projectStableIdKey(a.id)
        .localeCompare(projectStableIdKey(b.id)))), uniqueEdges = new Set<string>(), ownedEdges: ProjectReferenceEdge[] = [];
    for (const candidate of edges) {
        const edge = ownEdge(candidate), key = `${projectStableIdKey(edge.source)}>${projectStableIdKey(edge.target)}@${edge.fieldPath}`;
        if (uniqueEdges.has(key) || !byKey.has(projectStableIdKey(edge.source)))
            throw new RangeError("project reference edge is duplicated or has a missing source");
        uniqueEdges.add(key);
        ownedEdges.push(edge);
    }
    ownedEdges.sort((a, b) => `${projectStableIdKey(a.source)}>${projectStableIdKey(a.target)}@${a.fieldPath}`
        .localeCompare(`${projectStableIdKey(b.source)}>${projectStableIdKey(b.target)}@${b.fieldPath}`));
    const findings: ProjectReferenceFinding[] = [];
    for (const edge of ownedEdges) {
        const targetExists = byKey.has(projectStableIdKey(edge
            .target)), sourceDomain = domainOf(edge.source.kind), targetDomain = domainOf(edge.target.kind), reason = !targetExists ? "missing-target"
            : sourceDomain === null || targetDomain === null || !allowed(sourceDomain, targetDomain) ? "illegal-direction" : null;
        if (reason !== null)
            findings.push(Object.freeze({ ...edge, reason }));
    }
    const frozenEdges = Object.freeze(ownedEdges), frozenFindings
    = Object.freeze(findings), digest = await sha256ProjectBytes(bodyBytes(ownedRevisions, ownedResources, frozenEdges, frozenFindings), adapter);
    return Object.freeze({ format: "AXREFCLOSURE1", domainRevisions: ownedRevisions, resources: ownedResources,
        edges: frozenEdges, findings: frozenFindings, digest });
}
/** AX-PRJ-141 */
export function assertProjectReferenceClosure(value: ProjectReferenceClosure, expected: ProjectDomainRevisions): void {
    if (!Object.isFrozen(value) || value.format !== "AXREFCLOSURE1" || !/^[0-9a-f]{64}$/u.test(value.digest)
        || value.findings.length !== 0)
        throw new Error("project reference closure is unresolved or illegal");
    const fence = revisions(expected);
    if (Object.keys(fence).some(key => fence[key as keyof ProjectDomainRevisions]
        !== value.domainRevisions[key as keyof ProjectDomainRevisions]))
        throw new Error("project reference closure is stale");
}
