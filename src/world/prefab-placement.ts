import type { NewWorldSceneEntity } from "./world-scene-session.ts";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const assetKey = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/u;
/** AX-WLD-031 */
export function composeWorldPrefabPlacement(id:
string, assetId: string, name: string, parentId: string | null, siblingOrder: number, x: number, y: number, z: number): NewWorldSceneEntity {
    if (!uuid.test(id) || !assetKey.test(assetId) || parentId !== null && !uuid.test(parentId) || parentId === id
        || typeof name !== "string" || name.trim().length < 1 || name.length > 256 || !Number.isSafeInteger(siblingOrder) || siblingOrder < 0
        || ![x, y, z].every(value => Number.isFinite(value) && Math.abs(value) <= 100000))
        throw new RangeError("prefab placement is invalid");
    return Object.freeze({ id, name: name.trim(), parentId, siblingOrder, enabled: true, visible: true, locked: false,
        components: Object.freeze([
            Object.freeze({ kind: "world.identity", version: 1, payload: Object.freeze({ enabled: true }) }),
            Object.freeze({ kind: "world.prefab-instance", version: 1, payload: Object.freeze({ assetId,
                    basePositionX: x, basePositionY: y, basePositionZ: z, hasPositionXOverride: false,
                    hasPositionYOverride: false, hasPositionZOverride: false }) }),
            Object.freeze({ kind: "world.transform", version: 1, payload: Object.freeze({ positionX: x, positionY: y, positionZ: z,
                    rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 }) })
        ]) });
}
/** AX-WLD-036 */
export function composeWorldPrefabPlacementArray(ids: readonly string[], assetId: string, name: string, firstSiblingOrder:
number, originX: number, originY: number, originZ: number, stepX: number, stepY: number, stepZ: number): readonly NewWorldSceneEntity[] {
    if (!Array.isArray(ids) || !Object.isFrozen(ids) || ids.length < 1 || ids.length > 4096 || new Set(ids).size !== ids.length
        || !Number.isSafeInteger(firstSiblingOrder) || firstSiblingOrder < 0
        || ![originX, originY, originZ, stepX, stepY, stepZ].every(value => Number.isFinite(value) && Math.abs(value) <= 100000))
        throw new RangeError("prefab placement array is invalid");
    return Object.freeze(ids.map((id, index) => composeWorldPrefabPlacement(id,
    assetId, `${name} ${index + 1}`, null, firstSiblingOrder + index, originX + stepX * index, originY + stepY * index, originZ + stepZ * index)));
}
