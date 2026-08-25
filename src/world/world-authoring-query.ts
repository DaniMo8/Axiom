import { canonicalizeProjectValue } from "../project/project-canonical.ts";
import { resolveComponentSchema, type ComponentSchemaRegistry } from "./component-schema-registry.ts";
import type { WorldSceneDocument, WorldSceneEntity } from "./world-scene-document.ts";
export interface WorldHierarchyQuery {
    readonly filter: string;
    readonly layer?: string;
    readonly collection?: string;
    readonly isolatedEntityIds?: readonly string[];
    readonly expandedEntityIds: readonly string[];
    readonly start: number;
    readonly count: number;
}
export interface WorldHierarchyRow {
    readonly entityId: string;
    readonly name: string;
    readonly depth: number;
    readonly hasChildren: boolean;
    readonly expanded: boolean;
    readonly enabled: boolean;
    readonly visible: boolean;
    readonly locked: boolean;
}
export interface WorldHierarchyWindow {
    readonly total: number;
    readonly rowStart: number;
    readonly rows: readonly WorldHierarchyRow[];
}
export interface WorldSelectionFieldSummary {
    readonly name: string;
    readonly type: string;
    readonly unit: string | null;
    readonly editable: boolean;
    readonly mixed: boolean;
    readonly value: unknown;
}
export interface WorldSelectionComponentSummary {
    readonly kind: string;
    readonly displayName: string;
    readonly known: boolean;
    readonly fields: readonly WorldSelectionFieldSummary[];
}
export interface WorldSelectionSummary {
    readonly entityIds: readonly string[];
    readonly entityCount: number;
    readonly lockedCount: number;
    readonly components: readonly WorldSelectionComponentSummary[];
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const limits = { maximumDepth: 32, maximumNodes: 65536, maximumStringCodeUnits: 1048576, maximumOutputBytes: 8388608 } as const;
/** AX-WLD-019 */
export function queryWorldHierarchyWindow(documentValue: WorldSceneDocument, request: WorldHierarchyQuery): WorldHierarchyWindow {
    if (!Object.isFrozen(documentValue) || typeof request !== "object" || request === null || !Object.isFrozen(request)
        || typeof request.filter !== "string" || request.filter.length > 256 || !Array.isArray(request.expandedEntityIds)
        || !Object.isFrozen(request.expandedEntityIds) || request.expandedEntityIds.length > 100000
        || request.layer !== undefined && (typeof request.layer !== "string" || request.layer.length > 256)
        || request.collection !== undefined && (typeof request.collection !== "string" || request.collection.length > 256)
        || request.isolatedEntityIds !== undefined && (!Array.isArray(request.isolatedEntityIds)
            || !Object.isFrozen(request.isolatedEntityIds) || request.isolatedEntityIds.length > 512)
        || !Number.isSafeInteger(request.start) || request.start < 0 || request.start > 100000
        || !Number.isSafeInteger(request.count) || request.count < 1 || request.count > 512)
        throw new RangeError("World hierarchy query is invalid");
    const expanded = new Set<string>();
    for (const id of request.expandedEntityIds) {
        if (typeof id !== "string" || !uuid.test(id) || expanded.has(id))
            throw new RangeError("World hierarchy expansion is invalid");
        expanded.add(id);
    }
    const byParent = new Map<string | null, WorldSceneEntity[]>(), byId = new Map(documentValue.entities.map(entity => [entity.id, entity]));
    for (const entity of documentValue.entities) {
        const list = byParent.get(entity.parentId) ?? [];
        list.push(entity);
        byParent.set(entity.parentId, list);
    }
    for (const list of byParent.values())
        list.sort((a, b) => a.siblingOrder - b.siblingOrder || (a.id < b.id ? -1 : 1));
    const needle = request.filter.toLocaleLowerCase(), layer
    = request.layer?.trim().toLocaleLowerCase() ?? "", collection = request.collection?.trim().toLocaleLowerCase() ?? "", retained = new Set<string>();
    const isolated = new Set(request.isolatedEntityIds ?? []);
    if ([...isolated].some(id => typeof id !== "string" || !uuid.test(id) || !byId.has(id)))
        throw new RangeError("World hierarchy isolation is invalid");
    const filtered = needle.length > 0 || layer.length > 0 || collection.length > 0 || isolated.size > 0;
    if (filtered)
        for (const entity of documentValue.entities)
            if ((isolated.size === 0 || isolated.has(entity.id)) && entity.name.toLocaleLowerCase().includes(needle) && (() => {
                const organization = entity.components.find(component => component.kind === "world.organization")?.payload;
                const values = typeof organization === "object" && organization !== null
                    ? organization as Record<string, unknown> : {};
                return (layer.length === 0 || String(values["layer"] ?? "").toLocaleLowerCase() === layer)
                    && (collection.length === 0 || String(values["collection"] ?? "").toLocaleLowerCase() === collection);
            })()) {
                let cursor: WorldSceneEntity | undefined = entity;
                while (cursor !== undefined && !retained.has(cursor.id)) {
                    retained.add(cursor.id);
                    cursor = cursor.parentId === null ? undefined : byId.get(cursor.parentId);
                }
            }
    const rows: WorldHierarchyRow[] = [], stack: Array<readonly [
        WorldSceneEntity,
        number
    ]> = [];
    const roots = byParent.get(null) ?? [];
    for (let index = roots.length - 1; index >= 0; index -= 1)
        stack.push(Object.freeze([roots[index]!, 0]));
    let total = 0;
    while (stack.length > 0) {
        const [entity, depth] = stack.pop()!;
        if (filtered && !retained.has(entity.id))
            continue;
        const children = byParent.get(entity.id) ?? [], isExpanded = filtered || expanded.has(entity.id);
        if (total >= request.start && rows.length < request.count)
            rows.push(Object.freeze({ entityId: entity.id, name: entity.name, depth, hasChildren: children.length > 0,
                expanded: isExpanded, enabled: entity.enabled, visible: entity.visible, locked: entity.locked }));
        total += 1;
        if (isExpanded)
            for (let index = children.length - 1; index >= 0; index -= 1)
                stack.push(Object.freeze([children[index]!, depth + 1]));
    }
    return Object.freeze({ total, rowStart: Math.min(request.start, total), rows: Object.freeze(rows) });
}
function sameValue(left: unknown, right: unknown): boolean {
    return Object.is(left, right) || typeof left === "object" && left !== null && typeof right === "object" && right !== null
        && canonicalizeProjectValue(left, limits) === canonicalizeProjectValue(right, limits);
}
/** AX-WLD-020 */
export function summarizeWorldSelection(registry:
ComponentSchemaRegistry, documentValue: WorldSceneDocument, entityIds: readonly string[]): WorldSelectionSummary {
    if (!Object.isFrozen(documentValue) || !Array.isArray(entityIds) || !Object.isFrozen(entityIds)
        || entityIds.length < 1 || entityIds.length > 512)
        throw new RangeError("World selection query is invalid");
    const byId = new Map(documentValue.entities.map(entity => [entity.id, entity])), selected: WorldSceneEntity[] = [], seen = new Set<string>();
    for (const id of entityIds) {
        const entity = byId.get(id);
        if (typeof id !== "string" || !uuid.test(id) || seen.has(id) || entity === undefined)
            throw new RangeError("World selection identity is invalid");
        seen.add(id);
        selected.push(entity);
    }
    const commonKinds = selected[0]!.components.map(component => component.kind)
        .filter(kind => selected.every(entity => entity.components.some(component => component.kind === kind))).sort();
    const components = commonKinds.map(kind => {
        const records = selected.map(entity => entity.components.find(component => component.kind === kind)!);
        const schema = resolveComponentSchema(registry, kind, records[0]!.version);
        if (schema === null)
            return Object.freeze({ kind, displayName: kind, known: false, fields: Object.freeze([]) });
        const fields = schema.fields.map(field => {
            const values = records.map(record => (record.payload as Record<string, unknown>)[field.name] ?? field.defaultValue), first = values[0];
            const mixed = values.some(value => !sameValue(value, first));
            return Object.freeze({ name: field.name, type: field.type, unit: field.unit ?? null,
                editable: !selected.some(entity => entity.locked), mixed, value: mixed ? null : first });
        });
        return Object.freeze({ kind, displayName: schema.displayName, known: true, fields: Object.freeze(fields) });
    });
    return Object.freeze({ entityIds: Object.freeze([...entityIds]), entityCount: selected.length,
        lockedCount: selected.filter(entity => entity.locked).length, components: Object.freeze(components) });
}
