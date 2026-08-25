import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import { sha256ProjectBytes, type ProjectSha256Adapter } from "../project/project-digest.ts";
import { validateProjectStableId, type ProjectStableId } from "../project/project-domain-identity.ts";
import type { ProjectReferenceEdge, ProjectReferenceResource } from "../project/project-reference-closure.ts";
import type { ComponentSchemaRegistry } from "./component-schema-registry.ts";
import { decodeWorldSceneDocument, encodeWorldSceneDocument, validateWorldSceneDocument, type WorldSceneDocument } from "./world-scene-document.ts";
export interface WorldComponentIdentityV2 {
    readonly id: ProjectStableId;
    readonly entityId: string;
    readonly kind: string;
}
export interface WorldSceneAuthorityV2 {
    readonly format: "AXIOM_WORLD_SCENE";
    readonly schemaVersion: 2;
    readonly document: WorldSceneDocument;
    readonly componentIdentities: readonly WorldComponentIdentityV2[];
}
export interface WorldSceneIdentityMigrationReceipt {
    readonly format: "AXIOM_WORLD_SCENE_IDENTITY_MIGRATION";
    readonly version: 1;
    readonly projectId: string;
    readonly sceneId: string;
    readonly sourceHash: string;
    readonly resultHash: string;
    readonly componentCount: number;
}
export interface WorldSceneIdentityMigration {
    readonly authority: WorldSceneAuthorityV2;
    readonly receipt: WorldSceneIdentityMigrationReceipt;
}
export interface WorldSceneReferenceResources {
    readonly resources: readonly ProjectReferenceResource[];
    readonly edges: readonly ProjectReferenceEdge[];
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const KIND = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/u;
const LIMITS = { maximumDepth: 128, maximumNodes: 4000000,
    maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
function exact(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)
        || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null))
        throw new TypeError(`${label} is invalid`);
    const record = value as Record<string, unknown>, actual = Object.keys(record).sort(), expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]))
        throw new TypeError(`${label} fields are invalid`);
    return record;
}
function durable(authority: WorldSceneAuthorityV2): unknown {
    return { format: authority.format, schemaVersion: authority.schemaVersion,
        document: decodeCanonicalProjectValue(encodeWorldSceneDocument(authority.document), LIMITS),
        componentIdentities: authority.componentIdentities };
}
function uuidV8(bytes: Uint8Array): string {
    if (bytes.byteLength !== 32)
        throw new RangeError("component identity digest must be SHA-256");
    const value = bytes.slice(0, 16);
    value[6] = value[6]! & 0x0f | 0x80;
    value[8] = value[8]! & 0x3f | 0x80;
    const hex = [...value].map(byte => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
/** AX-WLD-062 */
export function validateWorldSceneAuthorityV2(registry: ComponentSchemaRegistry, input: unknown): WorldSceneAuthorityV2 {
    const source = exact(input, ["format", "schemaVersion", "document", "componentIdentities"], "World scene authority v2");
    if (source["format"] !== "AXIOM_WORLD_SCENE" || source["schemaVersion"] !== 2
        || !Array.isArray(source["componentIdentities"]) || source["componentIdentities"].length > 256000
        || Object.keys(source["componentIdentities"]).length !== source["componentIdentities"].length)
        throw new RangeError("World scene authority v2 values are invalid");
    const document = decodeWorldSceneDocument(registry, encodeWorldSceneDocument(source["document"] as WorldSceneDocument)), expected = new Set<string>();
    for (const entity of document.entities)
        for (const component of entity.components)
            expected.add(`${entity.id}\0${component.kind}`);
    const identities: WorldComponentIdentityV2[] = [], ids = new Set<string>([document.sceneId,
        ...document.entities.map(entity => entity.id)]), locators = new Set<string>();
    for (const candidate of source["componentIdentities"]) {
        const row = exact(candidate,
        ["id", "entityId", "kind"], "component identity"), id = validateProjectStableId(row["id"]), entityId = row["entityId"], kind = row["kind"];
        if (id.kind !== "component" || ids.has(id.value) || typeof entityId !== "string" || !UUID.test(entityId)
            || typeof kind !== "string" || !KIND.test(kind))
            throw new RangeError("component identity is invalid or duplicated");
        const locator = `${entityId}\0${kind}`;
        if (!expected.has(locator) || locators.has(locator))
            throw new RangeError("component identity locator is missing or duplicated");
        ids.add(id.value);
        locators.add(locator);
        identities.push(Object.freeze({ id, entityId, kind }));
    }
    if (locators.size !== expected.size)
        throw new RangeError("component identity ledger is incomplete");
    identities.sort((a, b) => a.entityId.localeCompare(b.entityId) || a.kind.localeCompare(b.kind));
    return Object.freeze({ format: "AXIOM_WORLD_SCENE", schemaVersion: 2, document,
        componentIdentities: Object.freeze(identities) });
}
/** AX-WLD-063 */
export function encodeWorldSceneAuthorityV2(registry: ComponentSchemaRegistry, authority: WorldSceneAuthorityV2): Uint8Array {
    return new TextEncoder().encode(canonicalizeProjectValue(durable(validateWorldSceneAuthorityV2(registry, authority)), LIMITS));
}
/** AX-WLD-064 */
export function decodeWorldSceneAuthorityV2(registry: ComponentSchemaRegistry, bytes: Uint8Array): WorldSceneAuthorityV2 {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > LIMITS.maximumOutputBytes)
        throw new RangeError("World scene authority v2 bytes are invalid");
    return validateWorldSceneAuthorityV2(registry, decodeCanonicalProjectValue(bytes.slice(), LIMITS));
}
/** AX-WLD-065 */
export async function migrateWorldSceneDocumentV1(projectId:
string, registry: ComponentSchemaRegistry, documentValue: WorldSceneDocument, adapter: ProjectSha256Adapter): Promise<WorldSceneIdentityMigration> {
    validateProjectStableId({ kind: "project", value: projectId });
    if (typeof adapter !== "function")
        throw new TypeError("component identity digest adapter is invalid");
    const document = decodeWorldSceneDocument(registry, encodeWorldSceneDocument(documentValue)), identities: WorldComponentIdentityV2[] = [];
    for (const entity of document.entities)
        for (const component of entity.components) {
            const seed = new TextEncoder().encode(`axiom.component-id.v1\0${projectId}\0${document.sceneId}\0${entity.id}\0${component.kind}`), digest = await adapter(seed.slice()), bytes = digest instanceof Uint8Array ? digest : new Uint8Array(digest);
            identities.push(Object.freeze({ id: validateProjectStableId({ kind: "component", value: uuidV8(bytes) }),
                entityId: entity.id, kind: component.kind }));
        }
    const authority = validateWorldSceneAuthorityV2(registry, { format: "AXIOM_WORLD_SCENE", schemaVersion: 2,
        document, componentIdentities: identities }), sourceHash = await sha256ProjectBytes(encodeWorldSceneDocument(document),
        adapter), resultHash = await sha256ProjectBytes(encodeWorldSceneAuthorityV2(registry, authority), adapter), receipt = Object.freeze({
        format: "AXIOM_WORLD_SCENE_IDENTITY_MIGRATION" as const, version: 1 as const, projectId, sceneId: document.sceneId,
        sourceHash, resultHash, componentCount: identities.length
    });
    return Object.freeze({ authority, receipt });
}
/** AX-WLD-066 */
export function queryWorldComponentIdentity(authority: WorldSceneAuthorityV2, entityId: string, kind: string): ProjectStableId | null {
    if (!UUID.test(entityId) || !KIND.test(kind))
        throw new RangeError("component identity query is invalid");
    const row = authority.componentIdentities.find(candidate => candidate.entityId === entityId && candidate.kind === kind);
    return row === undefined ? null : validateProjectStableId(row.id);
}
/** AX-WLD-067 */
export function createWorldSceneReferenceResources(authority: WorldSceneAuthorityV2): WorldSceneReferenceResources {
    const scene = validateProjectStableId({ kind: "scene", value: authority.document.sceneId }), resources: ProjectReferenceResource[] = [
        Object.freeze({ id: scene, revision: authority.document.revision })
    ], edges: ProjectReferenceEdge[] = [];
    for (const entity of authority.document.entities) {
        const entityId = validateProjectStableId({ kind: "entity", value: entity.id });
        resources.push(Object.freeze({ id: entityId, revision: authority.document.revision }));
        edges.push(Object.freeze({ source: scene, target: entityId, fieldPath: `/entities/${entity.id}` }));
        for (const component of entity.components) {
            const componentId = queryWorldComponentIdentity(authority, entity.id, component.kind);
            if (componentId === null)
                throw new Error("component identity ledger changed after validation");
            resources.push(Object.freeze({ id: componentId, revision: authority.document.revision }));
            edges.push(Object.freeze({ source: entityId, target: componentId, fieldPath: `/components/${componentId.value}` }));
        }
    }
    return Object.freeze({ resources: Object.freeze(resources), edges: Object.freeze(edges) });
}
