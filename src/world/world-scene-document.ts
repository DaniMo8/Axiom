import { canonicalizeProjectValue, decodeCanonicalProjectValue } from "../project/project-canonical.ts";
import { validateSceneComponentRecord, type ComponentSchemaRegistry, type ValidatedSceneComponentRecord } from "./component-schema-registry.ts";
export interface WorldSceneEntity {
    readonly id: string;
    readonly name: string;
    readonly parentId: string | null;
    readonly siblingOrder: number;
    readonly enabled: boolean;
    readonly visible: boolean;
    readonly locked: boolean;
    readonly components: readonly ValidatedSceneComponentRecord[];
}
export interface WorldSceneDocument {
    readonly sceneId: string;
    readonly revision: number;
    readonly entities: readonly WorldSceneEntity[];
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = { maximumDepth: 128, maximumNodes: 4000000, maximumStringCodeUnits: 1048576, maximumOutputBytes: 67108864 } as const;
function plain(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype
        || !Object.isFrozen(value) || Object.getOwnPropertySymbols(value).length > 0)
        throw new TypeError(`${label} is invalid`);
    const descriptors = Object.getOwnPropertyDescriptors(value), actual = Object.keys(descriptors).sort(), expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])
        || Object.values(descriptors).some(descriptor => !("value" in descriptor) || !descriptor.enumerable))
        throw new TypeError(`${label} fields are invalid`);
    return value as Record<string, unknown>;
}
function freeze(value: unknown): unknown {
    if (typeof value !== "object" || value === null || Object.isFrozen(value))
        return value;
    for (const child of Object.values(value))
        freeze(child);
    return Object.freeze(value);
}
function validName(value: unknown): value is string {
    if (typeof value !== "string" || value.length < 1 || value.length > 256)
        return false;
    for (let index = 0; index < value.length; index += 1) {
        const unit = value.charCodeAt(index);
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const low = value.charCodeAt(++index);
            if (low < 0xdc00 || low > 0xdfff)
                return false;
        }
        else if (unit >= 0xdc00 && unit <= 0xdfff)
            return false;
    }
    return true;
}
/** AX-WLD-005 */
export function validateWorldSceneDocument(registry: ComponentSchemaRegistry, input: unknown): WorldSceneDocument {
    const documentValue = plain(input, ["sceneId", "revision",
        "entities"], "World scene document"), sceneId = documentValue["sceneId"], revision = documentValue["revision"], source = documentValue["entities"];
    if (typeof sceneId !== "string" || !uuid.test(sceneId) || !Number.isSafeInteger(revision) || typeof revision !== "number" || revision < 0
        || !Array.isArray(source) || !Object.isFrozen(source) || source.length > 100000 || Object.keys(source).length !== source.length)
        throw new RangeError("World scene document values are invalid");
    const entities: WorldSceneEntity[] = [], ids = new Set<string>();
    for (const entry of source) {
        const entity = plain(entry, ["id", "name", "parentId", "siblingOrder", "enabled",
            "visible", "locked", "components"], "World entity"), id = entity["id"], parentId = entity["parentId"], components = entity["components"];
        if (typeof id !== "string" || !uuid.test(id) || ids.has(id) || !validName(entity["name"])
            || parentId !== null && (typeof parentId !== "string" || !uuid.test(parentId) || parentId === id)
            || !Number.isSafeInteger(entity["siblingOrder"]) || (entity["siblingOrder"] as number) < 0
            || typeof entity["enabled"] !== "boolean" || typeof entity["visible"] !== "boolean" || typeof entity["locked"] !== "boolean"
            || !Array.isArray(components) || !Object.isFrozen(components) || components.length < 1 || components.length > 256
            || Object.keys(components).length !== components.length)
            throw new RangeError("World entity values are invalid");
        ids.add(id);
        const validated = components.map(component => validateSceneComponentRecord(registry, component)), kinds = new Set<string>();
        for (const component of validated) {
            if (kinds.has(component.kind))
                throw new RangeError("World entity component is duplicated");
            kinds.add(component.kind);
        }
        if (!kinds.has("world.identity") || !kinds.has("world.transform"))
            throw new RangeError("World entity foundation components are missing");
        validated.sort((a, b) => a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.version - b.version);
        entities.push(Object.freeze({ id, name: entity["name"], parentId, siblingOrder: entity["siblingOrder"], enabled: entity["enabled"],
            visible: entity["visible"], locked: entity["locked"], components: Object.freeze(validated) }) as WorldSceneEntity);
    }
    entities.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const byId = new Map(entities.map(entity => [entity.id, entity]));
    const order = new Set<string>();
    for (const entity of entities) {
        if (entity.parentId !== null && !byId.has(entity.parentId))
            throw new RangeError("World entity parent is missing");
        const key = `${entity.parentId ?? "root"}\0${entity.siblingOrder}`;
        if (order.has(key))
            throw new RangeError("World sibling order is duplicated");
        order.add(key);
        let cursor: WorldSceneEntity | undefined = entity, depth = 0;
        const path = new Set<string>();
        while (cursor !== undefined) {
            if (path.has(cursor.id) || depth++ > 4096)
                throw new RangeError("World hierarchy is cyclic or too deep");
            path.add(cursor.id);
            cursor = cursor.parentId === null ? undefined : byId.get(cursor.parentId);
        }
    }
    return Object.freeze({ sceneId, revision, entities: Object.freeze(entities) });
}
/** AX-WLD-006 */
export function encodeWorldSceneDocument(documentValue: WorldSceneDocument): Uint8Array {
    const durable = { sceneId: documentValue.sceneId, revision: documentValue.revision, entities: documentValue.entities.map(entity => ({
            id: entity.id, name: entity.name, parentId: entity.parentId, siblingOrder: entity.siblingOrder, enabled: entity.enabled,
            visible: entity.visible, locked: entity.locked, components: entity.components.map(component => ({ kind: component.kind,
                version: component.version, payload: component.payload }))
        })) };
    const text = canonicalizeProjectValue(durable, limits);
    return new TextEncoder().encode(text);
}
/** AX-WLD-007 */
export function decodeWorldSceneDocument(registry: ComponentSchemaRegistry, bytes: Uint8Array): WorldSceneDocument {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength < 2 || bytes.byteLength > 67108864)
        throw new RangeError("World scene bytes are invalid");
    return validateWorldSceneDocument(registry, freeze(decodeCanonicalProjectValue(bytes, limits)));
}
