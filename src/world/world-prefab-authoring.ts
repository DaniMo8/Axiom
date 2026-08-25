import { createPrefabTemplate, type PrefabTemplate } from "../entity/prefab-template.ts";
import type { WorldSceneDocument } from "./world-scene-document.ts";
export interface WorldPrefabOverrideSummary {
    readonly entityId: string;
    readonly assetId: string;
    readonly overriddenFields: readonly string[];
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const prefab = /^[0-9a-f]{32}$/u;
/** AX-WLD-050 */
export function createWorldSelectionPrefabTemplate(documentValue: WorldSceneDocument, entityIds: readonly string[], prefabId: string): PrefabTemplate {
    if (!Object.isFrozen(documentValue) || !Array.isArray(entityIds) || !Object.isFrozen(entityIds)
        || entityIds.length < 1 || entityIds.length > 10000 || new Set(entityIds).size !== entityIds.length
        || entityIds.some(id => typeof id !== "string" || !uuid.test(id)) || !prefab.test(prefabId))
        throw new RangeError("World prefab selection is invalid");
    const byId = new Map(documentValue.entities.map(entity => [entity.id, entity]));
    const selected = entityIds.map(id => {
        const entity = byId.get(id);
        if (entity === undefined || entity.locked)
            throw new RangeError("World prefab entity is unavailable");
        return entity;
    });
    const selectedIds = new Set(entityIds), kinds = [...new Set(selected.flatMap(entity => entity.components
            .filter(component => component.known).map(component => component.kind)))].sort();
    if (kinds.length > 24)
        throw new RangeError("World prefab component mask capacity is exceeded");
    const bits = new Map(kinds.map((kind, index) => [kind, 1 << index]));
    const descriptors = Object.freeze(selected.map(entity => {
        const payload = entity.components.find(component => component.kind === "world.transform")?.payload;
        if (typeof payload !== "object" || payload === null || Array.isArray(payload))
            throw new RangeError("World prefab transform is unavailable");
        const values = payload as Record<string, unknown>, translation = [values["positionX"], values["positionY"], values["positionZ"]];
        if (translation.some(value => typeof value !== "number" || !Number.isFinite(value)))
            throw new RangeError("World prefab translation is invalid");
        const componentMask = entity.components.filter(component => component.known)
            .reduce((mask, component) => mask | bits.get(component.kind)!, 0);
        return Object.freeze({ localId: entity.id.replaceAll("-", ""),
            parentLocalId: entity.parentId !== null && selectedIds.has(entity.parentId) ? entity.parentId.replaceAll("-", "") : null,
            componentMask, translation: Object.freeze(translation) as readonly [
                number,
                number,
                number
            ] });
    }));
    return createPrefabTemplate(prefabId, descriptors);
}
/** AX-WLD-051 */
export function summarizeWorldPrefabOverrides(documentValue: WorldSceneDocument, entityIds: readonly string[]): readonly WorldPrefabOverrideSummary[] {
    if (!Object.isFrozen(documentValue) || !Array.isArray(entityIds) || !Object.isFrozen(entityIds)
        || entityIds.length > 512 || new Set(entityIds).size !== entityIds.length
        || entityIds.some(id => typeof id !== "string" || !uuid.test(id)))
        throw new RangeError("World prefab override selection is invalid");
    const byId = new Map(documentValue.entities.map(entity => [entity.id, entity]));
    return Object.freeze(entityIds.flatMap(entityId => {
        const entity = byId.get(entityId);
        if (entity === undefined)
            throw new RangeError("World prefab override entity is unavailable");
        const component = entity.components.find(value => value.kind === "world.prefab-instance");
        if (component === undefined)
            return [];
        if (typeof component.payload !== "object" || component.payload === null || Array.isArray(component.payload))
            throw new RangeError("World prefab instance payload is invalid");
        const payload = component.payload as Record<string, unknown>, assetId = payload["assetId"];
        if (typeof assetId !== "string")
            throw new RangeError("World prefab asset identity is invalid");
        const overriddenFields = ["X", "Y", "Z"].filter(axis => payload[`hasPosition${axis}Override`] === true)
            .map(axis => `translation.${axis.toLowerCase()}`);
        return [Object.freeze({ entityId, assetId, overriddenFields: Object.freeze(overriddenFields) })];
    }));
}
